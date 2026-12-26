using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Net.Http;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.Json;
using System.Threading.Tasks;
using CefSharp;
using Windows.Graphics.Imaging;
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
            try
            {
                using var process = Process.GetProcessById((int)pid);
                result["app"] = process.ProcessName;
            }
            catch { }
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
        /// { song, artist, album, app, playing, image } of what is playing now. image is a data URL of the cover the player gave
        /// Windows, "" when it gave none, and left out when withImage is false. Nothing here goes online.
        /// </summary>
        private static bool _probed;
        private static void Probe()
        {
            if (_probed) return;
            _probed = true;
            foreach (var (name, id) in new[] { ("tiff", BitmapEncoder.TiffEncoderId), ("jxr", BitmapEncoder.JpegXREncoderId), ("jpeg", BitmapEncoder.JpegEncoderId), ("bmp", BitmapEncoder.BmpEncoderId) })
            {
                try
                {
                    using var ms = new MemoryStream();
                    var enc = BitmapEncoder.CreateAsync(id, ms.AsRandomAccessStream()).GetAwaiter().GetResult();
                    var px = new byte[300 * 300 * 4];
                    for (var i = 0; i < px.Length; i += 4) { px[i] = (byte)i; px[i + 1] = 80; px[i + 2] = 200; px[i + 3] = 255; }
                    enc.SetPixelData(BitmapPixelFormat.Bgra8, BitmapAlphaMode.Ignore, 300, 300, 96, 96, px);
                    enc.FlushAsync().GetAwaiter().GetResult();
                    var b = ms.ToArray();
                    var png = ToPng(b);
                    logger.Info($"PROBE {name} {b.Length} type={WebPictureType(b) ?? "null"} -> {png.Length} {WebPictureType(png)}");
                }
                catch (Exception ex) { logger.Info($"PROBE {name} failed {ex}"); }
            }
        }

        public string GetNeonSong(bool withImage)
        {
            Probe();
            var result = new Dictionary<string, object>();
            try
            {
                lock (SongLock)
                {
                    WatchSong();
                    if (_songChanged || Environment.TickCount64 - _songReadAt > SongMaxAgeMs)
                    {
                        _songChanged = false; // first, so a change while reading is not lost
                        _songReadAt = Environment.TickCount64;
                        _songProps = _songSession?.TryGetMediaPropertiesAsync().GetAwaiter().GetResult();
                        _songPlaying = _songSession?.GetPlaybackInfo().PlaybackStatus == GlobalSystemMediaTransportControlsSessionPlaybackStatus.Playing;
                        _songCover = null;
                    }

                    var app = _songSession?.SourceAppUserModelId ?? "";
                    result["song"] = _songProps?.Title ?? "";
                    result["artist"] = _songProps?.Artist ?? "";
                    result["album"] = _songProps?.AlbumTitle ?? "";
                    result["app"] = app;
                    result["playing"] = _songPlaying;
                    if (withImage)
                        result["image"] = _songCover ??= CoverOf(_songProps, app);
                }
            }
            catch (Exception ex)
            {
                _songChanged = true;
                CoverNote("song: " + ex.Message);
            }

            return JsonSerializer.Serialize(result);
        }

        // Windows says when the song changes, and the page is told right then, so nobody has to keep asking. Every read makes Windows
        // objects the garbage collector is slow to notice: it is only read again after a change (and now and then, in case one was missed).
        private const long SongMaxAgeMs = 10_000;
        private static readonly object SongLock = new();
        private static GlobalSystemMediaTransportControlsSession _songSession;
        private static GlobalSystemMediaTransportControlsSessionMediaProperties _songProps;
        private static bool _songWatched, _songPlaying;
        private static volatile bool _songChanged = true;
        private static volatile bool _songSessionChanged = true;
        private static long _songReadAt;
        private static string _songCover;

        // call with SongLock held
        private static void WatchSong()
        {
            _neonMedia ??= GlobalSystemMediaTransportControlsSessionManager.RequestAsync().GetAwaiter().GetResult();
            if (!_songWatched)
            {
                _songWatched = true;
                _neonMedia.CurrentSessionChanged += (_, _) =>
                {
                    _songSessionChanged = true;
                    TellPage();
                };
            }

            if (!_songSessionChanged)
                return;
            _songSessionChanged = false;
            if (_songSession != null)
            {
                _songSession.MediaPropertiesChanged -= OnSongChanged;
                _songSession.PlaybackInfoChanged -= OnSongPlayback;
            }

            _songSession = _neonMedia.GetCurrentSession();
            _songChanged = true;
            if (_songSession == null)
                return;
            _songSession.MediaPropertiesChanged += OnSongChanged;
            _songSession.PlaybackInfoChanged += OnSongPlayback;
        }

        private static void OnSongChanged(GlobalSystemMediaTransportControlsSession s, MediaPropertiesChangedEventArgs e)
        {
            _songChanged = true;
            TellPage();
        }
        private static void OnSongPlayback(GlobalSystemMediaTransportControlsSession s, PlaybackInfoChangedEventArgs e)
        {
            _songChanged = true;
            TellPage();
        }

        private static void TellPage()
        {
            try
            {
                var browser = MainForm.Instance?.Browser;
                if (browser is { IsDisposed: false, IsLoading: false, CanExecuteJavascriptInMainFrame: true })
                    browser.ExecuteScriptAsync("window?.$bridge?.songChanged");
            }
            catch (Exception ex)
            {
                CoverNote("could not tell the page: " + ex.Message);
            }
        }

        private const int MaxCover = 8 * 1024 * 1024;
        private static string _lastCoverNote;

        /// <summary>One log line per new outcome, so a missing cover can be explained without filling the log.</summary>
        private static void CoverNote(string text)
        {
            if (text == _lastCoverNote)
                return;
            _lastCoverNote = text;
            logger.Info("Cover: " + text);
        }

        private static string CoverOf(GlobalSystemMediaTransportControlsSessionMediaProperties props, string app)
        {
            try
            {
                if (props?.Thumbnail == null)
                {
                    if (!string.IsNullOrEmpty(props?.Title))
                        CoverNote($"{app} gives Windows no picture");
                    return "";
                }

                using var stream = props.Thumbnail.OpenReadAsync().GetAwaiter().GetResult();
                // read to the end instead of trusting the size: not every player fills it in
                using var input = stream.AsStreamForRead();
                using var all = new MemoryStream();
                var part = new byte[64 * 1024];
                int n;
                while ((n = input.Read(part, 0, part.Length)) > 0 && all.Length <= MaxCover)
                    all.Write(part, 0, n);
                if (all.Length == 0 || all.Length > MaxCover)
                {
                    CoverNote($"{app} gives Windows a picture of {all.Length} bytes");
                    return "";
                }

                var bytes = all.ToArray();
                var type = WebPictureType(bytes);
                CoverNote($"from {app}, {bytes.Length} bytes, {type ?? "converted, starts with " + Convert.ToHexString(bytes, 0, Math.Min(12, bytes.Length))}, called \"{stream.ContentType}\"");
                return type != null ? DataUrl(bytes, type) : DataUrl(ToPng(bytes), "image/png");
            }
            catch (Exception ex)
            {
                CoverNote($"{app}: {ex.GetType().Name} {ex.Message}");
                return "";
            }
        }

        /// <summary>
        /// The real type, from the first bytes. What the player calls it cannot be trusted: some give a whole list of types, and
        /// a comma breaks the address of the picture. Null for a format web pages cannot show.
        /// </summary>
        internal static string WebPictureType(ReadOnlySpan<byte> b)
        {
            if (b.StartsWith(new byte[] { 0xFF, 0xD8, 0xFF }))
                return "image/jpeg";
            if (b.StartsWith(new byte[] { 0x89, 0x50, 0x4E, 0x47 }))
                return "image/png";
            if (b.StartsWith("GIF8"u8))
                return "image/gif";
            if (b.StartsWith("BM"u8))
                return "image/bmp";
            if (b.Length > 12 && b.StartsWith("RIFF"u8) && b.Slice(8, 4).SequenceEqual("WEBP"u8))
                return "image/webp";
            return null;
        }

        /// <summary>Windows opens more formats (TIFF, JPEG XR, HEIC) than a web page does.</summary>
        internal static byte[] ToPng(byte[] bytes)
        {
            using var input = new MemoryStream(bytes);
            var decoder = BitmapDecoder.CreateAsync(input.AsRandomAccessStream()).GetAwaiter().GetResult();
            using var picture = decoder.GetSoftwareBitmapAsync(BitmapPixelFormat.Bgra8, BitmapAlphaMode.Premultiplied).GetAwaiter().GetResult();
            using var output = new MemoryStream();
            var encoder = BitmapEncoder.CreateAsync(BitmapEncoder.PngEncoderId, output.AsRandomAccessStream()).GetAwaiter().GetResult();
            encoder.SetSoftwareBitmap(picture);
            encoder.FlushAsync().GetAwaiter().GetResult();
            return output.ToArray();
        }

        private static string DataUrl(byte[] bytes, string type) =>
            "data:" + (string.IsNullOrEmpty(type) ? "image/png" : type) + ";base64," + Convert.ToBase64String(bytes);

        private static readonly HttpClient _coverHttp = new() { Timeout = TimeSpan.FromSeconds(10), MaxResponseContentBufferSize = MaxCover };

        /// <summary>What Apple's public song search finds. Only asked for songs Apple Music itself plays without sharing a cover.</summary>
        public async Task<string> FindAppleSong(string words)
        {
            try
            {
                return await _coverHttp.GetStringAsync("https://itunes.apple.com/search?media=music&entity=song&limit=15&term=" + Uri.EscapeDataString(words));
            }
            catch (Exception ex)
            {
                CoverNote("Apple search: " + ex.Message);
                return "";
            }
        }

        /// <summary>A cover from Apple's picture server as a data URL. Any other address is refused.</summary>
        public async Task<string> GetAppleCover(string url)
        {
            try
            {
                if (!Uri.TryCreate(url, UriKind.Absolute, out var uri) || uri.Scheme != "https" || !uri.Host.EndsWith(".mzstatic.com", StringComparison.OrdinalIgnoreCase))
                    return "";
                using var answer = await _coverHttp.GetAsync(uri);
                answer.EnsureSuccessStatusCode();
                var bytes = await answer.Content.ReadAsByteArrayAsync();
                CoverNote($"from Apple's search, {bytes.Length} bytes");
                return DataUrl(bytes, answer.Content.Headers.ContentType?.MediaType);
            }
            catch (Exception ex)
            {
                CoverNote("Apple picture: " + ex.Message);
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
