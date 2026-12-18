using System;
using System.Net;
using System.Net.Sockets;
using System.Text;

namespace VRCX;

/// <summary>
/// Reads, and only reads, the avatar eye height VRChat sends on this PC (UDP port 9001, the OSC address
/// /avatar/parameters/EyeHeightAsMeters). Nothing about the body trackers goes through OSC.
/// </summary>
public partial class AppApi
{
    /// <summary>
    /// Waits up to timeoutMs for VRChat to report the eye height of the avatar you are using and returns it in meters,
    /// or -1 when nothing arrived (VRChat not running, OSC switched off in VRChat, or the height did not change in
    /// that time: VRChat sends it when an avatar loads and when the height changes).
    /// </summary>
    public double ReadVrchatEyeHeight(int timeoutMs)
    {
        StartOscState();
        var until = Environment.TickCount64 + Math.Clamp(timeoutMs, 500, 30000);
        var seq = Volatile.Read(ref eyeSeq);
        while (Environment.TickCount64 < until)
        {
            if (Volatile.Read(ref eyeSeq) != seq) return eyeHeight;
            Thread.Sleep(100);
        }

        return -1;
    }

    private static string OscString(byte[] d, ref int i, int end)
    {
        var start = i;
        while (i < end && d[i] != 0) i++;
        var s = Encoding.ASCII.GetString(d, start, i - start);
        i = Math.Min(end, (i + 4) & ~3);
        return s;
    }
}
