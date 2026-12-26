using System;
using System.Diagnostics;
using System.Threading;
using Windows.Media.Control;
var m = GlobalSystemMediaTransportControlsSessionManager.RequestAsync().GetAwaiter().GetResult();
int cur = 0, props = 0, play = 0, time = 0;
m.CurrentSessionChanged += (_, _) => Interlocked.Increment(ref cur);
var s = m.GetCurrentSession();
s.MediaPropertiesChanged += (_, _) => Interlocked.Increment(ref props);
s.PlaybackInfoChanged += (_, _) => Interlocked.Increment(ref play);
void Say(string what, Action a, int n, int wait)
{
    cur = props = play = time = 0;
    var me = Process.GetCurrentProcess(); var c0 = me.TotalProcessorTime; var t = Stopwatch.StartNew();
    for (var i = 0; i < n; i++) { a(); Thread.Sleep(wait); }
    me.Refresh();
    Console.WriteLine($"PROBE {what}: {n} calls in {t.Elapsed.TotalSeconds:n0}s, cpu {(me.TotalProcessorTime - c0).TotalMilliseconds / n:n2} ms/call, events current {cur} props {props} playback {play}");
}
Say("warm", () => s.TryGetMediaPropertiesAsync().GetAwaiter().GetResult(), 5, 500);
Say("nothing", () => { }, 60, 1000);
Say("GetPlaybackInfo", () => s.GetPlaybackInfo(), 30, 1000);
Say("TryGetMediaProperties", () => s.TryGetMediaPropertiesAsync().GetAwaiter().GetResult(), 30, 1000);
Say("SourceAppUserModelId", () => { _ = s.SourceAppUserModelId; }, 30, 1000);
var p = s.TryGetMediaPropertiesAsync().GetAwaiter().GetResult();
Say("cached props Title/Artist/Album", () => { _ = p.Title + p.Artist + p.AlbumTitle; }, 30, 1000);
Say("Process.GetProcesses", () => { foreach (var x in Process.GetProcesses()) { _ = x.ProcessName; x.Dispose(); } }, 30, 1000);
