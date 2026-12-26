using System;
using System.IO;
using System.Threading;
using Windows.Media.Control;
using Windows.Storage.Streams;

static void Try(string name, Func<string> f)
{
    try { Console.WriteLine($"   {name}: {f()}"); }
    catch (Exception e) { Console.WriteLine($"   {name}: FAILED {e.GetType().Name} 0x{e.HResult:X8} {e.Message.Trim()}"); }
}
static string Head(byte[] b) => $"{b.Length} bytes {Convert.ToHexString(b.AsSpan(0, Math.Min(8, b.Length)))}";

var m = GlobalSystemMediaTransportControlsSessionManager.RequestAsync().GetAwaiter().GetResult();
for (var round = 0; round < 6; round++)
{
    var cur = m.GetCurrentSession();
    Console.WriteLine($"round {round}: current {cur?.SourceAppUserModelId ?? "none"}, sessions {m.GetSessions().Count}");
    foreach (var s in m.GetSessions())
    {
        var p = s.TryGetMediaPropertiesAsync().GetAwaiter().GetResult();
        Console.WriteLine($" {s.SourceAppUserModelId} '{p.Title}' '{p.Artist}' {s.GetPlaybackInfo().PlaybackStatus} thumb {(p.Thumbnail == null ? "NULL" : "yes")}");
        if (p.Thumbnail == null) continue;
        Try("info", () => { using var st = p.Thumbnail.OpenReadAsync().GetAwaiter().GetResult(); return $"size {st.Size} type '{st.ContentType}'"; });
        Try("released (GetInputStreamAt)", () =>
        {
            using var st = p.Thumbnail.OpenReadAsync().GetAwaiter().GetResult();
            using var r = new DataReader(st.GetInputStreamAt(0));
            r.LoadAsync((uint)st.Size).GetAwaiter().GetResult();
            var b = new byte[r.UnconsumedBufferLength]; r.ReadBytes(b); return Head(b);
        });
        Try("DataReader on the stream", () =>
        {
            using var st = p.Thumbnail.OpenReadAsync().GetAwaiter().GetResult();
            using var r = new DataReader(st);
            r.LoadAsync((uint)st.Size).GetAwaiter().GetResult();
            var b = new byte[r.UnconsumedBufferLength]; r.ReadBytes(b); return Head(b);
        });
        Try("AsStreamForRead", () =>
        {
            using var st = p.Thumbnail.OpenReadAsync().GetAwaiter().GetResult();
            using var i = st.AsStreamForRead(); using var o = new MemoryStream(); i.CopyTo(o); return Head(o.ToArray());
        });
    }
    Thread.Sleep(2500);
}
