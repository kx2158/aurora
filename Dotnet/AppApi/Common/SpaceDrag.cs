using System;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Text.Json.Nodes;
using System.Threading;

namespace Neon;

/// <summary>
/// Controls Neon's space drag helper (SpaceDrag\Neon.SpaceDrag.exe, built from the SpaceDrag folder of the source).
/// The helper does the work inside SteamVR; Neon only starts and stops it, writes spacedrag.json for it to read and
/// reads spacedrag-status.json it writes back. Both files live in Neon's data folder.
/// </summary>
public partial class AppApi
{
    private const string SpaceDragProcess = "Neon.SpaceDrag";

    private static string SpaceDragExe() => Path.Join(Program.BaseDirectory, "SpaceDrag", "Neon.SpaceDrag.exe");
    private static string SpaceDragSettingsFile() => Path.Join(Program.AppDataDirectory, "spacedrag.json");
    private static string SpaceDragStatusFile() => Path.Join(Program.AppDataDirectory, "spacedrag-status.json");

    private static bool SpaceDragRunning()
    {
        var found = Process.GetProcessesByName(SpaceDragProcess);
        foreach (var p in found) p.Dispose();
        return found.Length > 0;
    }

    private static JsonObject ReadSpaceDragSettings()
    {
        try
        {
            if (File.Exists(SpaceDragSettingsFile()) && JsonNode.Parse(File.ReadAllText(SpaceDragSettingsFile())) is JsonObject o)
                return o;
        }
        catch
        {
            // fall through to a fresh object
        }

        return new JsonObject();
    }

    private static void WriteSpaceDragSettings(JsonObject settings)
    {
        Directory.CreateDirectory(Program.AppDataDirectory);
        var tmp = SpaceDragSettingsFile() + ".tmp";
        File.WriteAllText(tmp, settings.ToJsonString());
        File.Move(tmp, SpaceDragSettingsFile(), true);
    }

    /// <summary>
    /// JSON: { installed, running, settings, steamVr, bound, dragging, hand, offset, error }.
    /// installed: this Neon build contains the helper. steamVr and bound come from the helper's own status file,
    /// and only count when the helper is running and wrote it in the last few seconds.
    /// </summary>
    public string GetSpaceDragStatus()
    {
        var result = new JsonObject
        {
            ["installed"] = File.Exists(SpaceDragExe()),
            ["running"] = false,
            ["steamVr"] = false,
            ["bound"] = false,
            ["dragging"] = false,
            ["settings"] = ReadSpaceDragSettings()
        };
        try
        {
            result["running"] = SpaceDragRunning();
            if ((bool)result["running"] && File.Exists(SpaceDragStatusFile()) &&
                JsonNode.Parse(File.ReadAllText(SpaceDragStatusFile())) is JsonObject s)
            {
                var updated = s["updated"]?.GetValue<long>() ?? 0;
                var fresh = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds() - updated < 5000;
                if (fresh)
                {
                    foreach (var key in new[] { "steamVr", "bound", "dragging", "hand", "offset", "error", "hasBase", "baseSets", "input", "presses" })
                        if (s[key] != null) result[key] = s[key].DeepClone();
                }
            }
        }
        catch (Exception ex)
        {
            result["error"] = ex.Message;
        }

        return result.ToJsonString();
    }

    /// <summary>
    /// Saves the settings the card sends ({ enabled, hand, multiplier, allowVertical, comfort }). Unknown keys are dropped and the
    /// reset counter is kept, so a settings change can never reset the play space by accident. Returns what was saved.
    /// </summary>
    public string SetSpaceDragSettings(string json)
    {
        var saved = ReadSpaceDragSettings();
        try
        {
            if (JsonNode.Parse(json) is JsonObject incoming)
            {
                foreach (var key in new[] { "enabled", "hand", "multiplier", "allowVertical", "comfort", "keepBase", "doubleGrab" })
                    if (incoming[key] != null) saved[key] = incoming[key].DeepClone();
                WriteSpaceDragSettings(saved);
            }
        }
        catch (Exception ex)
        {
            saved["error"] = ex.Message;
        }

        return saved.ToJsonString();
    }

    /// <summary>Starts the helper if it is not running. Returns true when it is running afterwards.</summary>
    public bool StartSpaceDrag()
    {
        try
        {
            if (SpaceDragRunning()) return true;
            var exe = SpaceDragExe();
            if (!File.Exists(exe)) return false;
            Process.Start(new ProcessStartInfo
            {
                FileName = exe,
                Arguments = $"--settings \"{SpaceDragSettingsFile()}\" --status \"{SpaceDragStatusFile()}\"",
                WorkingDirectory = Path.GetDirectoryName(exe)!,
                UseShellExecute = false,
                CreateNoWindow = true
            });
            return true;
        }
        catch
        {
            return false;
        }
    }

    /// <summary>Stops the helper. The play space goes back to where SteamVR has it.</summary>
    public bool StopSpaceDrag() => EndSpaceDragHelper();

    /// <summary>
    /// Asks the helper to let go of SteamVR and end, and only kills it when it does not answer. Also runs when Neon closes, so
    /// the helper never outlives it (if Neon is killed instead, the helper notices by itself within 15 seconds).
    /// </summary>
    internal static bool EndSpaceDragHelper()
    {
        var helpers = Array.Empty<Process>();
        try
        {
            helpers = Process.GetProcessesByName(SpaceDragProcess);
            if (helpers.Length == 0) return true;
#if !LINUX
            if (EventWaitHandle.TryOpenExisting(@"Local\Neon.SpaceDrag.Quit", out var quit))
            {
                using (quit) quit.Set();
            }
#endif
            var gone = true;
            foreach (var p in helpers)
            {
                if (p.WaitForExit(2000)) continue;
                p.Kill();
                gone &= p.WaitForExit(2000);
            }

            return gone;
        }
        catch (Exception ex)
        {
            logger.Warn(ex, "Could not stop the space drag helper");
            return false;
        }
        finally
        {
            foreach (var p in helpers) p.Dispose();
        }
    }

    /// <summary>Asks the helper to put the play space back where SteamVR has it (the helper must be running).</summary>
    public bool ResetSpaceDrag()
    {
        try
        {
            var s = ReadSpaceDragSettings();
            var counter = s["resetCounter"]?.GetValue<int>() ?? 0;
            s["resetCounter"] = counter + 1;
            WriteSpaceDragSettings(s);
            return true;
        }
        catch
        {
            return false;
        }
    }

    private static bool BumpSpaceDragCounter(string key)
    {
        try
        {
            var s = ReadSpaceDragSettings();
            s[key] = (s[key]?.GetValue<int>() ?? 0) + 1;
            WriteSpaceDragSettings(s);
            return true;
        }
        catch
        {
            return false;
        }
    }

    /// <summary>Saves where the play space is right now as the base position (the helper must be running).</summary>
    public bool SetSpaceDragBase() => BumpSpaceDragCounter("setBaseCounter");

    /// <summary>Forgets the saved base position, so a reset goes back to where SteamVR has the play space.</summary>
    public bool ClearSpaceDragBase() => BumpSpaceDragCounter("clearBaseCounter");

    /// <summary>Opens SteamVR's controller binding page in the browser (it only works while SteamVR is running).</summary>
    public bool OpenSteamVrBindings()
    {
        try
        {
            Process.Start(new ProcessStartInfo("http://localhost:27062/dashboard/controllerbinding.html") { UseShellExecute = true });
            return true;
        }
        catch
        {
            return false;
        }
    }
}
