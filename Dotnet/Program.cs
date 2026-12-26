using System;
using System.Data.SQLite;
using System.Diagnostics;
using System.Diagnostics.CodeAnalysis;
using System.IO;
using System.Text.Json;
using System.Threading;
using NLog;
using NLog.Targets;
#if !LINUX
using System.Windows.Forms;
using Neon.Overlay;
#endif

namespace Neon
{
    public static class Program
    {
        public const string ProjectUrl = "https://github.com/kx2158/aurora";
        public static string BaseDirectory { get; private set; }
        public static string AppDataDirectory;
        public static string ConfigLocation { get; private set; }
        public static string Version { get; private set; }
        public static bool LaunchDebug;
        private static readonly Logger logger = LogManager.GetCurrentClassLogger();
        public static AppApi AppApiInstance { get; private set; }

        private static void CopyMissing(string from, string to)
        {
            Directory.CreateDirectory(to);
            foreach (var file in Directory.GetFiles(from))
            {
                var target = Path.Join(to, Path.GetFileName(file));
                if (!File.Exists(target))
                    File.Copy(file, target);
            }
            foreach (var dir in Directory.GetDirectories(from))
                CopyMissing(dir, Path.Join(to, Path.GetFileName(dir)));
        }

        private static void SetProgramDirectories()
        {
            if (string.IsNullOrEmpty(AppDataDirectory))
            {
                var roaming = Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData);
                var neonDirectory = Path.Join(roaming, "Neon");
                var legacyDirectory = Path.Join(roaming, "VRCX");

                // data from before the rename: move the whole folder over so nothing is lost
                if (!Directory.Exists(neonDirectory) && Directory.Exists(legacyDirectory))
                {
                    try
                    {
                        Directory.Move(legacyDirectory, neonDirectory);
                    }
                    catch
                    {
                        neonDirectory = legacyDirectory;
                    }
                }

                // Neon folder already exists (an earlier run made it) but holds no history: pull the old data in
                else if (Directory.Exists(neonDirectory) && Directory.Exists(legacyDirectory)
                         && !File.Exists(Path.Join(neonDirectory, "Neon.sqlite3"))
                         && !File.Exists(Path.Join(neonDirectory, "VRCX.sqlite3"))
                         && (File.Exists(Path.Join(legacyDirectory, "VRCX.sqlite3"))
                             || File.Exists(Path.Join(legacyDirectory, "Neon.sqlite3"))))
                {
                    try
                    {
                        CopyMissing(legacyDirectory, neonDirectory);
                    }
                    catch
                    {
                        neonDirectory = legacyDirectory;
                    }
                }

                AppDataDirectory = neonDirectory;
            }

            BaseDirectory = AppDomain.CurrentDomain.BaseDirectory;
            RenameLegacyFiles();
            ConfigLocation = Path.Join(AppDataDirectory, "Neon.sqlite3");

            Directory.CreateDirectory(AppDataDirectory);

            // Migrate cache to userdata for Cef 115 update
            var oldCachePath = Path.Join(AppDataDirectory, "cache");
            var newCachePath = Path.Join(AppDataDirectory, "userdata", "cache");
            if (Directory.Exists(oldCachePath) && !Directory.Exists(newCachePath))
            {
                Directory.CreateDirectory(Path.Join(AppDataDirectory, "userdata"));
                Directory.Move(oldCachePath, newCachePath);
            }
        }

        /// <summary>Opens a page without going through AppApi, which may not exist yet when startup fails.</summary>
        private static void OpenPage(string url)
        {
            try
            {
                Process.Start(new ProcessStartInfo(url) { UseShellExecute = true })?.Dispose();
            }
            catch (Exception ex)
            {
                logger.Warn(ex, "Could not open {0}", url);
            }
        }

        /// <summary>Gives the data files their new names (history, settings and their backups).</summary>
        private static void RenameLegacyFiles()
        {
            try
            {
                if (!Directory.Exists(AppDataDirectory))
                    return;

                foreach (var file in Directory.GetFiles(AppDataDirectory, "VRCX*"))
                {
                    var name = Path.GetFileName(file);
                    var target = Path.Join(AppDataDirectory, "Neon" + name.Substring(4));
                    if (!File.Exists(target))
                        File.Move(file, target);
                }
            }
            catch (Exception ex)
            {
                logger.Warn(ex, "Could not rename old data files");
            }
        }

        private static void GetVersion()
        {
            try
            {
                var versionFile = File.ReadAllText(Path.Join(BaseDirectory, "Version")).Trim();

                // look for trailing git hash "-22bcd96" to indicate nightly build
                var version = versionFile.Split('-');
                if (version.Length > 0 && version[^1].Length == 7)
                    Version = $"Neon Nightly {versionFile}";
                else
                    Version = $"Neon {versionFile}";
            }
            catch (Exception ex)
            {
                logger.Error(ex, "Failed to read version file");
                Version = "Neon Nightly Build";
            }
        }

        private static void ConfigureLogger()
        {
            var fileName = Path.Join(AppDataDirectory, "logs", "Neon.log");
            if (StartupArgs.LaunchArguments.IsOverlay)
                fileName = Path.Join(AppDataDirectory, "logs", "Neon.Overlay.log");

            LogManager.Setup().LoadConfiguration(builder =>
            {
                var fileTarget = new FileTarget("fileTarget")
                {
                    FileName = fileName,
                    //Layout = "${longdate} [${level:uppercase=true}] ${logger} - ${message} ${exception:format=tostring}",
                    // Layout with padding between the level/logger and message so that the message always starts at the same column
                    Layout =
                        "${longdate} [${level:uppercase=true:padding=-5}] ${logger:padding=-20} - ${message} ${exception:format=tostring}",
                    ArchiveSuffixFormat = "{0:000}",
                    ArchiveEvery = FileArchivePeriod.Day,
                    MaxArchiveFiles = 4,
                    MaxArchiveDays = 7,
                    ArchiveAboveSize = 10000000,
                    ArchiveOldFileOnStartup = true,
                    KeepFileOpen = true,
                    AutoFlush = true,
                    Encoding = System.Text.Encoding.UTF8
                };
                builder.ForLogger().FilterMinLevel(LogLevel.Debug).WriteTo(fileTarget);

                var consoleTarget = new ConsoleTarget("consoleTarget")
                {
                    Layout = "${longdate} [${level:uppercase=true:padding=-5}] ${logger:padding=-20} - ${message} ${exception:format=tostring}",
                    DetectConsoleAvailable = true
                };
                builder.ForLogger().FilterMinLevel(LogLevel.Debug).WriteTo(consoleTarget);
            });
        }

#if !LINUX
        [STAThread]
        [SuppressMessage("Interoperability", "CA1416:Validate platform compatibility")]
        private static void Main()
        {
            BrowserSubprocess.Start();
            if (Wine.GetIfWine())
            {
                MessageBox.Show(
                    "Neon has detected Wine.\nNeon needs Windows.",
                    "Wine Detected", MessageBoxButtons.OK, MessageBoxIcon.Warning);
            }
            try
            {
                Run();
            }

            #region Handle CEF Explosion

            catch (FileNotFoundException e)
            {
                logger.Error(e, "Handled Exception, Missing file found in Handle Cef Explosion.");

                var result = MessageBox.Show(
                    "Neon has encountered an error with the CefSharp backend,\nthis is typically caused by missing files or dependencies.\nWould you like to try autofix by automatically installing vc_redist?.",
                    "Neon CefSharp not found.", MessageBoxButtons.YesNo, MessageBoxIcon.Error);
                switch (result)
                {
                    case DialogResult.Yes:
                        logger.Fatal("Handled Exception, user selected auto install of vc_redist.");
                        Update.DownloadInstallRedist().GetAwaiter().GetResult();
                        MessageBox.Show(
                            "vc_redist has finished installing, if the issue persists upon next restart, please reinstall Neon from the latest release,\nNeon will now restart.",
                            "vc_redist installation complete", MessageBoxButtons.OK);
                        Thread.Sleep(5000);
                        AppApiInstance?.RestartApplication(false);
                        // it failed before the app was set up: start it again by hand
                        Process.Start(new ProcessStartInfo(Environment.ProcessPath!, StartupArgs.NeonLaunchArguments.IsUpgradePrefix) { UseShellExecute = true })?.Dispose();
                        Environment.Exit(0);
                        break;

                    case DialogResult.No:
                        logger.Fatal("Handled Exception, user chose manual.");
                        MessageBox.Show(
                            "Neon will now close, try reinstalling Neon using the latest setup as a potential fix.",
                            "Neon CefSharp not found", MessageBoxButtons.OK, MessageBoxIcon.Error);
                        Thread.Sleep(5000);
                        Environment.Exit(0);
                        break;
                }
            }

            #endregion

            #region Handle Database Error

            catch (SQLiteException e)
            {
                logger.Fatal(e, "Unhandled SQLite Exception, closing.");
                var messageBoxResult = MessageBox.Show(
                    "A fatal database error has occured.\n" +
                    "Neon keeps a daily copy of your database in \"Documents\\Neon-backups\\auto\": copy the newest one over \"%AppData%\\Neon\\Neon.sqlite3\" (and delete Neon.sqlite3-wal and Neon.sqlite3-shm next to it) to get your history back, " +
                    "or rename your \"%AppData%\\Neon\" folder to start fresh. " +
                    "Would you like to open Neon's page for help?\n" +
                    e, "Database error", MessageBoxButtons.YesNo, MessageBoxIcon.Error);
                if (messageBoxResult == DialogResult.Yes)
                {
                    OpenPage(ProjectUrl);
                }
            }

            #endregion

            catch (Exception e)
            {
                var cpuError = WinApi.GetCpuErrorMessage();
                if (cpuError != null)
                {
                    var messageBoxResult = MessageBox.Show(cpuError.Value.Item1, "Potentially Faulty CPU Detected",
                        MessageBoxButtons.YesNo, MessageBoxIcon.Error);
                    if (messageBoxResult == DialogResult.Yes)
                    {
                        OpenPage(cpuError.Value.Item2);
                    }
                }

                logger.Fatal(e, "Unhandled Exception, program dying");
                var result = MessageBox.Show(e.ToString(), $"{Version} crashed, open Neon's page to report it?", MessageBoxButtons.YesNo, MessageBoxIcon.Error);
                if (result == DialogResult.Yes)
                {
                    OpenPage(ProjectUrl + "/issues");
                }
                Environment.Exit(0);
            }
        }

        [SuppressMessage("Interoperability", "CA1416:Validate platform compatibility")]
        private static void Run()
        {
            var args = Environment.GetCommandLineArgs();
            StartupArgs.ArgsCheck(args);
            SetProgramDirectories();
            NeonStorage.Instance.Load();
            ConfigureLogger();
            GetVersion();
            if (StartupArgs.LaunchArguments.IsOverlay)
                OverlayProgram.OverlayMain();

            Update.Check();

            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);

            logger.Info("{0} Starting...", Version);
            logger.Info("Args: {0}", JsonSerializer.Serialize(StartupArgs.Args));
            if (!string.IsNullOrEmpty(StartupArgs.LaunchArguments.LaunchCommand))
                logger.Info("Launch Command: {0}", StartupArgs.LaunchArguments.LaunchCommand);
            logger.Debug("Wine detection: {0}", Wine.GetIfWine());

            IPCServer.Instance.Init();
            SQLite.Instance.Init();
            AppApiInstance = new AppApiCef();
            AppApi.RemoveOldCimaBoxCopy();

            ProcessMonitor.Instance.Init();
            Discord.Instance.Init();
            WebApi.Instance.Init();
            UiPatch.CheckInBackground(); // after WebApi, which sets up the proxy
            LogWatcher.Instance.Init();
            AutoAppLaunchManager.Instance.Init();
            CefService.Instance.Init();
            OverlayServer.Instance.Init();

            Application.Run(new MainForm());

            logger.Info("{0} Exiting...", Version);
            WebApi.Instance.SaveCookies();
            AppApi.EndSpaceDragHelper();
            OverlayServer.Instance.Exit();
            CefService.Instance.Exit();
            AutoAppLaunchManager.Instance.Exit();
            LogWatcher.Instance.Exit();
            WebApi.Instance.Exit();
            Discord.Instance.Exit();
            NeonStorage.Instance.Save();
            SQLite.Instance.Exit();
            ProcessMonitor.Instance.Exit();
        }
#else
        public static NeonVRInterface NeonVRInstance;

        public static void PreInit(string version, string[] args)
        {
            Version = version;
            StartupArgs.ArgsCheck(args);
            SetProgramDirectories();
        }

        public static void Init()
        {
            ConfigureLogger();
            Update.Check();

            logger.Info("{0} Starting...", Version);
            logger.Info("Args: {0}", JsonSerializer.Serialize(StartupArgs.Args));
            if (!string.IsNullOrEmpty(StartupArgs.LaunchArguments.LaunchCommand))
                logger.Info("Launch Command: {0}", StartupArgs.LaunchArguments.LaunchCommand);

            AppApiInstance = new AppApiElectron();

            NeonVRInstance = new NeonVRElectron();
            NeonVRInstance.Init();
        }
#endif
    }

#if LINUX
    public class ProgramElectron
    {
        public void PreInit(string version, string[] args)
        {
            Program.PreInit(version, args);
        }

        public void Init()
        {
            Program.Init();
        }
    }
#endif
}
