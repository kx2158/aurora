using System;
using System.Diagnostics;
using System.IO;
using System.IO.Pipes;
using System.Linq;
using System.Management;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.Json;
using System.Threading;

#if !LINUX
using System.Windows.Forms;
using CefSharp.Internals;
#endif

namespace Neon
{
    internal class StartupArgs
    {
        private const string SubProcessTypeArgument = "--type";
        public static NeonLaunchArguments LaunchArguments = new();
        public static string[] Args;

        public static void ArgsCheck(string[] args)
        {
            Args = args;
            Debug.Assert(Program.LaunchDebug = true);

            LaunchArguments = ParseArgs(args);

            if (LaunchArguments.IsDebug)
                Program.LaunchDebug = true;

            if (LaunchArguments.ConfigDirectory != null)
            {
                if (File.Exists(LaunchArguments.ConfigDirectory))
                {
                    var message =
                        "Move your \"Neon.sqlite3\" into a folder then specify the folder in the launch parameter e.g.\n--config=\"C:\\Neon\\\"";
#if !LINUX
                    MessageBox.Show(message, "--config is now a directory", MessageBoxButtons.OK, MessageBoxIcon.Error);
#endif
                    Console.WriteLine(message);
                    Environment.Exit(0);
                }

                Program.AppDataDirectory = LaunchArguments.ConfigDirectory;
            }

#if !LINUX
            var disableClosing = LaunchArguments.IsUpgrade || // we're upgrading, allow it
                                        !string.IsNullOrEmpty(CommandLineArgsParser.GetArgumentValue(args, CefSharpArguments.SubProcessTypeArgument)); // we're launching a subprocess, allow it

            // a restart: the old Neon is still closing, starting next to it would fail on its locked browser data
            for (var i = 0; LaunchArguments.IsUpgrade && i < 50 && IsDuplicateProcessRunning(LaunchArguments); i++)
                Thread.Sleep(200);

            // if we're launching a second instance with same config directory, focus the first instance then exit
            if (!disableClosing && IsDuplicateProcessRunning(LaunchArguments))
            {
                IPCToMain();
                Thread.Sleep(10);
                Environment.Exit(0);
            }
#endif
        }

        private static NeonLaunchArguments ParseArgs(string[] args)
        {
            var arguments = new NeonLaunchArguments();
            foreach (var arg in args)
            {
                if (arg == NeonLaunchArguments.IsStartupPrefix)
                    arguments.IsStartup = true;

                if (arg == NeonLaunchArguments.IsUpgradePrefix)
                    arguments.IsUpgrade = true;

                if (arg.StartsWith(NeonLaunchArguments.IsDebugPrefix))
                    arguments.IsDebug = true;

                if (arg == NeonLaunchArguments.Overlay)
                    arguments.IsOverlay = true;

                if (arg.StartsWith(NeonLaunchArguments.LaunchCommandPrefix) && arg.Length > NeonLaunchArguments.LaunchCommandPrefix.Length)
                    arguments.LaunchCommand = arg.Substring(NeonLaunchArguments.LaunchCommandPrefix.Length);

                if (arg.StartsWith(NeonLaunchArguments.LinuxLaunchCommandPrefix) && arg.Length > NeonLaunchArguments.LinuxLaunchCommandPrefix.Length)
                    arguments.LaunchCommand = arg.Substring(NeonLaunchArguments.LinuxLaunchCommandPrefix.Length);

                if (arg.StartsWith(NeonLaunchArguments.ConfigDirectoryPrefix) && arg.Length > NeonLaunchArguments.ConfigDirectoryPrefix.Length)
                    arguments.ConfigDirectory = arg.Substring(NeonLaunchArguments.ConfigDirectoryPrefix.Length + 1);

                if (arg.StartsWith(NeonLaunchArguments.ProxyUrlPrefix) && arg.Length > NeonLaunchArguments.ProxyUrlPrefix.Length)
                    arguments.ProxyUrl = arg.Substring(NeonLaunchArguments.ProxyUrlPrefix.Length + 1).Replace("'", string.Empty).Replace("\"", string.Empty);
            }
            return arguments;
        }

        internal class NeonLaunchArguments
        {
            public const string IsStartupPrefix = "--startup";
            public bool IsStartup { get; set; } = false;

            public const string IsUpgradePrefix = "/Upgrade";
            public bool IsUpgrade { get; set; } = false;

            public const string IsDebugPrefix = "--debug";
            public bool IsDebug { get; set; } = false;

            public const string Overlay = "--overlay";
            public bool IsOverlay { get; set; } = false;

            public const string LaunchCommandPrefix = "/uri=vrcx://";
            public const string LinuxLaunchCommandPrefix = "vrcx://";
            public string LaunchCommand { get; set; } = null;

            public const string ConfigDirectoryPrefix = "--config";
            public string ConfigDirectory { get; set; } = null;

            public const string ProxyUrlPrefix = "--proxy-server";
            public string ProxyUrl { get; set; } = null;
        }

        private static bool IsDuplicateProcessRunning(NeonLaunchArguments launchArguments)
        {
            var processes = Process.GetProcessesByName("Neon");
            var isDuplicateProcessRunning = false;
            foreach (var process in processes)
            {
                if (process.Id == Environment.ProcessId)
                    continue;

                var commandLine = string.Empty;
                try
                {
                    using var searcher = new ManagementObjectSearcher("SELECT CommandLine FROM Win32_Process WHERE ProcessId = " + process.Id);
                    using var objects = searcher.Get();
                    commandLine =
                        objects.Cast<ManagementBaseObject>().SingleOrDefault()?["CommandLine"]?.ToString() ??
                        string.Empty;
                }
                catch
                {
                    // ignored
                }

                if (commandLine.Contains(SubProcessTypeArgument)) // ignore subprocesses
                    continue;

                if (launchArguments.IsOverlay)
                {
                    if (commandLine.Contains(NeonLaunchArguments.Overlay))
                    {
                        Console.WriteLine(@"Another overlay instance is already running. Exiting this instance.");
                        Environment.Exit(0);
                    }
                    continue; // we are an overlay, ignore non-overlay instances
                }

                if (commandLine.Contains(NeonLaunchArguments.Overlay))
                    continue; // we aren't an overlay, ignore overlay instances

                var processArguments = ParseArgs(SplitCommandLine(commandLine));
                if (string.Equals(processArguments.ConfigDirectory?.TrimEnd('\\'), launchArguments.ConfigDirectory?.TrimEnd('\\'), StringComparison.OrdinalIgnoreCase))
                {
                    isDuplicateProcessRunning = true;
                    break;
                }
            }
            foreach (var process in processes)
                process.Dispose();

            return isDuplicateProcessRunning;
        }

        [DllImport("shell32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
        private static extern IntPtr CommandLineToArgvW(string lpCmdLine, out int pNumArgs);

        /// <summary>Splits a command line the way Windows does, so quoted paths with spaces stay whole.</summary>
        private static string[] SplitCommandLine(string commandLine)
        {
            if (string.IsNullOrWhiteSpace(commandLine))
                return [];

            var argv = CommandLineToArgvW(commandLine, out var count);
            if (argv == IntPtr.Zero)
                return commandLine.Split(' ');

            try
            {
                var args = new string[count];
                for (var i = 0; i < count; i++)
                    args[i] = Marshal.PtrToStringUni(Marshal.ReadIntPtr(argv, i * IntPtr.Size)) ?? string.Empty;
                return args;
            }
            finally
            {
                Marshal.FreeHGlobal(argv);
            }
        }

        private static void IPCToMain()
        {
            try
            {
                using var ipcClient = new NamedPipeClientStream(".", IPCServer.GetIpcName(), PipeDirection.InOut);
                ipcClient.Connect(5000); // the first instance may still be starting
                var message = JsonSerializer.Serialize(new { type = "LaunchCommand", command = LaunchArguments.LaunchCommand ?? string.Empty });
                var buffer = Encoding.UTF8.GetBytes(message + (char)0x00);
                ipcClient.Write(buffer, 0, buffer.Length);
                ipcClient.Flush();
            }
            catch (Exception e)
            {
                Console.WriteLine(e);
            }
        }
    }
}
