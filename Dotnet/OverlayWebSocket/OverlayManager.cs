using System;
using System.Diagnostics;
using System.Threading.Tasks;
using NLog;

namespace Neon;

public class OverlayManager
{
    private static readonly Logger logger = LogManager.GetCurrentClassLogger();

    private static readonly object StartLock = new();
    private static Process _process;
    private static int _quickExits; // how often in a row the overlay ended within a minute

    public static void StartOverlay()
    {
        lock (StartLock)
        {
            if (OverlayServer.IsConnected() ||
                _process != null && !_process.HasExited)
            {
                logger.Debug("Overlay process already started");
                return;
            }

            StartOverlayProcess();
        }
    }

    /// <summary>
    /// The overlay ended although VR still wants it (it crashed, or it was just closing when VR came back): start it
    /// again, waiting longer each time, and give up when it keeps ending right away.
    /// </summary>
    private static async Task OnOverlayExited(DateTime startedAt)
    {
        try
        {
            if (!OverlayServer.WantsOverlay)
                return;

            _quickExits = (DateTime.UtcNow - startedAt).TotalSeconds < 60 ? _quickExits + 1 : 0;
            if (_quickExits > 5)
            {
                logger.Error("Overlay process keeps ending, not starting it again");
                return;
            }

            await Task.Delay(TimeSpan.FromSeconds(2 << _quickExits));
            if (OverlayServer.WantsOverlay)
                StartOverlay();
        }
        catch (Exception e)
        {
            logger.Error(e, "Could not start the overlay again");
        }
    }

    private static void StartOverlayProcess()
    {
        if (Environment.ProcessPath == null)
        {
            logger.Error("Cannot start Overlay process without a process path");
            return;
        }

        var startInfo = new ProcessStartInfo
        {
            FileName = Environment.ProcessPath,
            UseShellExecute = false,
            CreateNoWindow = true,
            WorkingDirectory = Program.BaseDirectory
        };
        // one by one, so a data folder with a space in its path arrives in one piece
        startInfo.ArgumentList.Add(StartupArgs.NeonLaunchArguments.Overlay);
        if (Program.LaunchDebug)
            startInfo.ArgumentList.Add(StartupArgs.NeonLaunchArguments.IsDebugPrefix);
        if (StartupArgs.LaunchArguments.ConfigDirectory != null)
            startInfo.ArgumentList.Add($"{StartupArgs.NeonLaunchArguments.ConfigDirectoryPrefix}={StartupArgs.LaunchArguments.ConfigDirectory}");

        var startedAt = DateTime.UtcNow;
        _process?.Dispose();
        _process = null;
        _process = Process.Start(startInfo);
        if (_process == null)
            return;

        _process.Exited += (_, _) => _ = OnOverlayExited(startedAt);
        _process.EnableRaisingEvents = true;
        logger.Info("Overlay process started");
    }
}
