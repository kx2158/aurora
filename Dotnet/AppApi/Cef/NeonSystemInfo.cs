using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.Json;
using Windows.Media.Control;

namespace Neon
{
    public partial class AppApi
    {
        private static GlobalSystemMediaTransportControlsSessionManager _neonMedia;
        private static ulong _neonLastIdle, _neonLastKernel, _neonLastUser;
        private static double _neonCpu;

        /// <summary>
        /// One snapshot of the things the Neon chatbox can show: active window, music, CPU, RAM, battery, idle time.
        /// Everything stays on this PC. Returns JSON.
        /// </summary>
        public string GetNeonSystemInfo()
        {
            var result = new Dictionary<string, object>();
            try { AddWindow(result); } catch { }
            try { AddSystem(result); } catch { }
            try { AddMedia(result); } catch { }
            try { AddNetwork(result); } catch { }
            try { AddGpu(result); } catch { }
            return JsonSerializer.Serialize(result);
        }

        /// <summary>
        /// Play/pause, next or previous on whatever is playing music (Spotify, Apple Music, a browser, anything
        /// that shows up in the Windows media controls). action: mPlay, mNext or mPrev.
        /// </summary>
        public void NeonMediaControl(string action)
        {
            try
            {
                _neonMedia ??= GlobalSystemMediaTransportControlsSessionManager.RequestAsync().GetAwaiter().GetResult();
                GlobalSystemMediaTransportControlsSession target = null;
                foreach (var s in _neonMedia.GetSessions())
                {
                    if (s.GetPlaybackInfo().PlaybackStatus == GlobalSystemMediaTransportControlsSessionPlaybackStatus.Playing)
                    {
                        target = s;
                        break;
                    }
                }
                target ??= _neonMedia.GetCurrentSession();
                if (target == null)
                    return;
                switch (action)
                {
                    case "mPlay":
                        target.TryTogglePlayPauseAsync().GetAwaiter().GetResult();
                        break;
                    case "mNext":
                        target.TrySkipNextAsync().GetAwaiter().GetResult();
                        break;
                    case "mPrev":
                        target.TrySkipPreviousAsync().GetAwaiter().GetResult();
                        break;
                    case "mRepeat":
                    {
                        // off -> repeat the list -> repeat the song -> off (only works where the player allows it)
                        var current = target.GetPlaybackInfo().AutoRepeatMode;
                        if (current == null)
                            break;
                        var following = current == Windows.Media.MediaPlaybackAutoRepeatMode.None
                            ? Windows.Media.MediaPlaybackAutoRepeatMode.List
                            : current == Windows.Media.MediaPlaybackAutoRepeatMode.List
                                ? Windows.Media.MediaPlaybackAutoRepeatMode.Track
                                : Windows.Media.MediaPlaybackAutoRepeatMode.None;
                        target.TryChangeAutoRepeatModeAsync(following).GetAwaiter().GetResult();
                        break;
                    }
                }
            }
            catch
            {
            }
        }

        private static void AddWindow(Dictionary<string, object> result)
        {
            var hwnd = GetForegroundWindow();
            if (hwnd == IntPtr.Zero)
                return;
            var sb = new StringBuilder(256);
            GetWindowText(hwnd, sb, sb.Capacity);
            result["window"] = sb.ToString();
            GetWindowThreadProcessId(hwnd, out var pid);
            try { result["app"] = Process.GetProcessById((int)pid).ProcessName; } catch { }
        }

        private static void AddSystem(Dictionary<string, object> result)
        {
            var mem = new MEMORYSTATUSEX { dwLength = (uint)Marshal.SizeOf<MEMORYSTATUSEX>() };
            if (GlobalMemoryStatusEx(ref mem))
                result["ram"] = (int)mem.dwMemoryLoad;

            if (GetSystemTimes(out var idle, out var kernel, out var user))
            {
                var i = ToU64(idle); var k = ToU64(kernel); var u = ToU64(user);
                var total = (k - _neonLastKernel) + (u - _neonLastUser);
                var idleDelta = i - _neonLastIdle;
                if (_neonLastKernel != 0 && total > 0)
                    _neonCpu = Math.Max(0, Math.Min(100, 100.0 * (total - idleDelta) / total));
                _neonLastIdle = i; _neonLastKernel = k; _neonLastUser = u;
                result["cpu"] = (int)Math.Round(_neonCpu);
            }

            if (GetSystemPowerStatus(out var power) && power.BatteryLifePercent <= 100)
            {
                result["battery"] = (int)power.BatteryLifePercent;
                result["charging"] = power.ACLineStatus == 1;
            }

            var lii = new LASTINPUTINFO { cbSize = (uint)Marshal.SizeOf<LASTINPUTINFO>() };
            if (GetLastInputInfo(ref lii))
                result["idleSeconds"] = (int)(unchecked((uint)Environment.TickCount - lii.dwTime) / 1000); // both wrap after 49 days
        }

        private static void AddMedia(Dictionary<string, object> result)
        {
            _neonMedia ??= GlobalSystemMediaTransportControlsSessionManager.RequestAsync().GetAwaiter().GetResult();
            var session = _neonMedia.GetCurrentSession();
            if (session == null)
                return;
            var props = session.TryGetMediaPropertiesAsync().GetAwaiter().GetResult();
            var status = session.GetPlaybackInfo().PlaybackStatus;
            result["musicPlaying"] = status == GlobalSystemMediaTransportControlsSessionPlaybackStatus.Playing;
            result["song"] = props.Title ?? "";
            result["artist"] = props.Artist ?? "";
            result["musicApp"] = session.SourceAppUserModelId ?? "";
            try
            {
                result["repeat"] = (session.GetPlaybackInfo().AutoRepeatMode ?? Windows.Media.MediaPlaybackAutoRepeatMode.None).ToString().ToLowerInvariant();
            }
            catch { }

            // every media session (Spotify, Chrome, Brave...) so the chatbox can pick between them
            result["sessions"] = MediaSessions();
        }

        /// <summary>
        /// { song, artist, playing, image } of what is playing now. image is a data URL of the cover the player gave Windows,
        /// "" when it gave none, and left out when withImage is false. Nothing is looked up online.
        /// </summary>
        public string GetNeonSong(bool withImage)
        {
            var result = new Dictionary<string, object>();
            try
            {
                _neonMedia ??= GlobalSystemMediaTransportControlsSessionManager.RequestAsync().GetAwaiter().GetResult();
                var session = _neonMedia.GetCurrentSession();
                var props = session?.TryGetMediaPropertiesAsync().GetAwaiter().GetResult();
                result["song"] = props?.Title ?? "";
                result["artist"] = props?.Artist ?? "";
                result["playing"] = session?.GetPlaybackInfo().PlaybackStatus == GlobalSystemMediaTransportControlsSessionPlaybackStatus.Playing;
                if (withImage)
                    result["image"] = CoverOf(props);
            }
            catch { }
            return JsonSerializer.Serialize(result);
        }

        private static string CoverOf(GlobalSystemMediaTransportControlsSessionMediaProperties props)
        {
            const uint tooBig = 8 * 1024 * 1024;
            try
            {
                if (props?.Thumbnail == null)
                    return "";
                using var stream = props.Thumbnail.OpenReadAsync().GetAwaiter().GetResult();
                if (stream.Size == 0 || stream.Size > tooBig)
                    return "";
                using var reader = new Windows.Storage.Streams.DataReader(stream.GetInputStreamAt(0));
                reader.LoadAsync((uint)stream.Size).GetAwaiter().GetResult();
                var bytes = new byte[reader.UnconsumedBufferLength];
                reader.ReadBytes(bytes);
                var type = string.IsNullOrEmpty(stream.ContentType) ? "image/png" : stream.ContentType;
                return "data:" + type + ";base64," + Convert.ToBase64String(bytes);
            }
            catch
            {
                return "";
            }
        }

        /// <summary>Only the media sessions, cheap enough to ask for every second (the chatbox song line).</summary>
        public string GetNeonMedia()
        {
            try
            {
                _neonMedia ??= GlobalSystemMediaTransportControlsSessionManager.RequestAsync().GetAwaiter().GetResult();
                return JsonSerializer.Serialize(new Dictionary<string, object> { ["sessions"] = MediaSessions() });
            }
            catch
            {
                return "{}";
            }
        }

        /// <summary>id, title, artist, state (playing, paused, stopped), position and length in seconds.</summary>
        private static List<Dictionary<string, object>> MediaSessions()
        {
            var list = new List<Dictionary<string, object>>();
            foreach (var s in _neonMedia.GetSessions())
            {
                try
                {
                    var p = s.TryGetMediaPropertiesAsync().GetAwaiter().GetResult();
                    var status = s.GetPlaybackInfo().PlaybackStatus;
                    var playing = status == GlobalSystemMediaTransportControlsSessionPlaybackStatus.Playing;
                    var state = playing ? "playing" : status == GlobalSystemMediaTransportControlsSessionPlaybackStatus.Paused ? "paused" : "stopped";
                    double pos = 0, dur = 0;
                    try
                    {
                        var tl = s.GetTimelineProperties();
                        dur = Math.Max(0, (tl.EndTime - tl.StartTime).TotalSeconds);
                        pos = (tl.Position - tl.StartTime).TotalSeconds;
                        // the position is only updated now and then, move it on by the time since
                        if (playing && tl.LastUpdatedTime.Year > 2000)
                            pos += (DateTimeOffset.Now - tl.LastUpdatedTime).TotalSeconds;
                        pos = dur > 0 ? Math.Clamp(pos, 0, dur) : Math.Max(0, pos);
                    }
                    catch { }
                    list.Add(new Dictionary<string, object>
                    {
                        ["id"] = s.SourceAppUserModelId ?? "",
                        ["title"] = p.Title ?? "",
                        ["artist"] = p.Artist ?? "",
                        ["playing"] = playing,
                        ["state"] = state,
                        ["pos"] = Math.Round(pos, 1),
                        ["dur"] = Math.Round(dur, 1)
                    });
                }
                catch { }
            }
            return list;
        }

        private static long _neonNetBytesDown, _neonNetBytesUp, _neonNetTicks;
        private static double _neonDownKb, _neonUpKb;

        private static void AddNetwork(Dictionary<string, object> result)
        {
            long down = 0, up = 0;
            foreach (var nic in System.Net.NetworkInformation.NetworkInterface.GetAllNetworkInterfaces())
            {
                if (nic.OperationalStatus != System.Net.NetworkInformation.OperationalStatus.Up
                    || nic.NetworkInterfaceType == System.Net.NetworkInformation.NetworkInterfaceType.Loopback)
                    continue;
                var stats = nic.GetIPv4Statistics();
                down += stats.BytesReceived;
                up += stats.BytesSent;
            }
            var now = Environment.TickCount64;
            if (_neonNetTicks != 0 && now > _neonNetTicks)
            {
                var seconds = (now - _neonNetTicks) / 1000.0;
                _neonDownKb = (down - _neonNetBytesDown) / 1024.0 / seconds;
                _neonUpKb = (up - _neonNetBytesUp) / 1024.0 / seconds;
            }
            _neonNetBytesDown = down; _neonNetBytesUp = up; _neonNetTicks = now;
            result["netDownKb"] = (int)Math.Max(0, _neonDownKb);
            result["netUpKb"] = (int)Math.Max(0, _neonUpKb);
        }

        private static volatile bool _neonWantGpu;

        /// <summary>The GPU numbers cost a helper process every few seconds, so they are only read while an integration shows them.</summary>
        public void NeonWantGpu(bool want)
        {
            _neonWantGpu = want;
            if (!want) { _neonGpu = -1; _neonVram = -1; }
        }

        private static long _neonGpuChecked;
        private static int _neonGpu = -1, _neonVram = -1;

        // Reads NVIDIA GPU load through nvidia-smi (only if it is installed). Checked every 5 seconds.
        private static void AddGpu(Dictionary<string, object> result)
        {
            var now = Environment.TickCount64;
            if (!_neonWantGpu)
                return;
            if (now - _neonGpuChecked > 5000)
            {
                _neonGpuChecked = now;
                try
                {
                    var psi = new ProcessStartInfo("nvidia-smi", "--query-gpu=utilization.gpu,memory.used,memory.total --format=csv,noheader,nounits")
                    {
                        RedirectStandardOutput = true,
                        UseShellExecute = false,
                        CreateNoWindow = true
                    };
                    using var proc = Process.Start(psi);
                    if (proc != null && proc.WaitForExit(1500))
                    {
                        var parts = proc.StandardOutput.ReadLine()?.Split(',');
                        if (parts != null && parts.Length >= 3)
                        {
                            _neonGpu = int.Parse(parts[0].Trim());
                            _neonVram = (int)Math.Round(100.0 * double.Parse(parts[1].Trim()) / double.Parse(parts[2].Trim()));
                        }
                    }
                }
                catch { _neonGpu = -1; _neonVram = -1; }
            }
            if (_neonGpu >= 0) { result["gpu"] = _neonGpu; result["vram"] = _neonVram; }
        }

        private static ulong ToU64(FILETIME t) => ((ulong)t.dwHighDateTime << 32) | t.dwLowDateTime;

        [StructLayout(LayoutKind.Sequential)] private struct FILETIME { public uint dwLowDateTime; public uint dwHighDateTime; }
        [StructLayout(LayoutKind.Sequential)] private struct LASTINPUTINFO { public uint cbSize; public uint dwTime; }
        [StructLayout(LayoutKind.Sequential)]
        private struct SYSTEM_POWER_STATUS { public byte ACLineStatus; public byte BatteryFlag; public byte BatteryLifePercent; public byte SystemStatusFlag; public uint BatteryLifeTime; public uint BatteryFullLifeTime; }
        [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Auto)]
        private struct MEMORYSTATUSEX { public uint dwLength; public uint dwMemoryLoad; public ulong ullTotalPhys; public ulong ullAvailPhys; public ulong ullTotalPageFile; public ulong ullAvailPageFile; public ulong ullTotalVirtual; public ulong ullAvailVirtual; public ulong ullAvailExtendedVirtual; }

        [DllImport("user32.dll")] private static extern IntPtr GetForegroundWindow();
        [DllImport("user32.dll", CharSet = CharSet.Unicode)] private static extern int GetWindowText(IntPtr hWnd, StringBuilder text, int count);
        [DllImport("user32.dll")] private static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint processId);
        [DllImport("user32.dll")] private static extern bool GetLastInputInfo(ref LASTINPUTINFO plii);
        [DllImport("kernel32.dll")] private static extern bool GlobalMemoryStatusEx(ref MEMORYSTATUSEX lpBuffer);
        [DllImport("kernel32.dll")] private static extern bool GetSystemTimes(out FILETIME idle, out FILETIME kernel, out FILETIME user);
        [DllImport("kernel32.dll")] private static extern bool GetSystemPowerStatus(out SYSTEM_POWER_STATUS status);
    }
}
