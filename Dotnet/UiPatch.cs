using System;
using System.IO;
using System.IO.Compression;
using System.Net;
using System.Net.Http;
using System.Threading.Tasks;
using Newtonsoft.Json.Linq;
using NLog;

namespace Neon
{
    /// <summary>
    /// Quick UI-only updates. The "Neon UI patch" GitHub workflow publishes the built UI as a small zip on the
    /// "ui-latest" release. At startup the app downloads it in the background and, on the next launch, serves the UI
    /// from that folder instead of the installed one. A patch only applies to the exact installer version it was
    /// built on top of, so a newer installer always wins. Anything that goes wrong falls back to the installed UI.
    /// </summary>
    internal static class UiPatch
    {
        private static readonly Logger logger = LogManager.GetCurrentClassLogger();
        private const string ReleaseApi = "https://api.github.com/repos/kx2158/aurora/releases/tags/ui-latest";

        private static string PatchRoot => Path.Join(Program.AppDataDirectory, "ui-patch");
        private static string ActiveDir => Path.Join(PatchRoot, "html");
        private static string InfoFile => Path.Join(PatchRoot, "ui-patch.json");
        // a finished download waits here until the next start
        private static string PendingDir => Path.Join(PatchRoot, "html.new");
        private static string PendingInfoFile => Path.Join(PatchRoot, "ui-patch.new.json");

        private static string InstalledVersion()
        {
            try { return File.ReadAllText(Path.Join(Program.BaseDirectory, "Version")).Trim(); }
            catch { return ""; }
        }

        /// <summary>Returns the folder the UI should be served from.</summary>
        public static string ResolveHtmlRoot(string installedHtml)
        {
            // the overlay process starts while the app is already reading these files
            if (!StartupArgs.LaunchArguments.IsOverlay)
                ApplyPending();

            try
            {
                if (!File.Exists(InfoFile) || !File.Exists(Path.Join(ActiveDir, "index.html")))
                    return installedHtml;

                var info = JObject.Parse(File.ReadAllText(InfoFile));
                var baseVersion = info.Value<string>("baseVersion") ?? "";
                var installed = InstalledVersion();
                if (installed.Length == 0 || !string.Equals(installed, baseVersion, StringComparison.Ordinal))
                    return installedHtml;

                logger.Info("Using UI patch {0} on top of {1}", info.Value<string>("id"), installed);
                return ActiveDir;
            }
            catch (Exception ex)
            {
                logger.Warn(ex, "UI patch check failed, using the installed UI");
                return installedHtml;
            }
        }

        /// <summary>Swaps in the patch that an earlier run downloaded, before anything reads the UI files.</summary>
        private static void ApplyPending()
        {
            try
            {
                if (!File.Exists(PendingInfoFile) || !File.Exists(Path.Join(PendingDir, "index.html")))
                    return;

                // without the info file the installed UI is used, so a failure halfway is harmless
                File.Delete(InfoFile);
                if (Directory.Exists(ActiveDir))
                    Directory.Delete(ActiveDir, true);
                Directory.Move(PendingDir, ActiveDir);
                File.Move(PendingInfoFile, InfoFile, true);
            }
            catch (Exception ex)
            {
                logger.Warn(ex, "Could not apply the downloaded UI patch");
            }
        }

        private static bool Have(string infoFile, string dir, string id)
        {
            return File.Exists(infoFile) && File.Exists(Path.Join(dir, "index.html"))
                && JObject.Parse(File.ReadAllText(infoFile)).Value<string>("id") == id;
        }

        public static void CheckInBackground()
        {
            Task.Run(async () =>
            {
                try { await CheckAsync(); }
                catch (Exception ex) { logger.Warn(ex, "UI patch download failed"); }
            });
        }

        private static async Task CheckAsync()
        {
            var installed = InstalledVersion();
            if (installed.Length == 0) return;

            using var http = new HttpClient { Timeout = TimeSpan.FromSeconds(60) };
            http.DefaultRequestHeaders.UserAgent.ParseAdd(Program.Version.Replace(' ', '-') + " (ui-patch)");

            JObject release;
            using (var answer = await http.GetAsync(ReleaseApi))
            {
                // most versions never get a patch: then there is no such release and the installed UI is simply the newest
                if (answer.StatusCode == HttpStatusCode.NotFound)
                {
                    logger.Info("No UI patch published, using the installed UI");
                    return;
                }

                answer.EnsureSuccessStatusCode();
                release = JObject.Parse(await answer.Content.ReadAsStringAsync());
            }


            string infoUrl = null, zipUrl = null;
            foreach (var asset in release["assets"] ?? new JArray())
            {
                var name = asset.Value<string>("name");
                if (name == "ui-patch.json") infoUrl = asset.Value<string>("browser_download_url");
                else if (name == "ui-patch.zip") zipUrl = asset.Value<string>("browser_download_url");
            }
            if (infoUrl == null || zipUrl == null) return;

            var remote = JObject.Parse(await http.GetStringAsync(infoUrl));
            var remoteId = remote.Value<string>("id") ?? "";
            var remoteBase = remote.Value<string>("baseVersion") ?? "";
            if (remoteId.Length == 0 || remoteBase != installed)
            {
                logger.Info("The published UI patch is for {0}, not for {1}", remoteBase, installed);
                return;
            }

            if (Have(InfoFile, ActiveDir, remoteId) || Have(PendingInfoFile, PendingDir, remoteId))
                return; // already have it

            Directory.CreateDirectory(PatchRoot);
            var zipPath = Path.Join(PatchRoot, "download.zip");

            using (var response = await http.GetAsync(zipUrl))
            {
                response.EnsureSuccessStatusCode();
                await using var file = File.Create(zipPath);
                await response.Content.CopyToAsync(file);
            }

            File.Delete(PendingInfoFile);
            if (Directory.Exists(PendingDir)) Directory.Delete(PendingDir, true);
            ZipFile.ExtractToDirectory(zipPath, PendingDir);
            File.Delete(zipPath);
            if (!File.Exists(Path.Join(PendingDir, "index.html")))
            {
                Directory.Delete(PendingDir, true);
                throw new InvalidDataException("UI patch has no index.html");
            }

            // the running app loads pages from ActiveDir while you use it, so the swap waits for the next start
            File.WriteAllText(PendingInfoFile, remote.ToString());
            logger.Info("UI patch {0} downloaded, it applies the next time the app starts", remoteId);
        }
    }
}
