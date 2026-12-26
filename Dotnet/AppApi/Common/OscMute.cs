using System;
using System.Net;
using System.Net.Sockets;
using System.Threading;

namespace Neon;

/// <summary>
/// One listener for everything Neon reads from VRChat over OSC (UDP port 9001, this PC only): whether you are muted,
/// how loud you are speaking, the avatar eye height, and (when switched on) the unmute counter. It only reads.
/// </summary>
public partial class AppApi
{
    private const string MuteAddress = "/avatar/parameters/MuteSelf";
    private const string VoiceAddress = "/avatar/parameters/Voice";
    private const string EyeAddress = "/avatar/parameters/EyeHeightAsMeters";
    private static readonly object OscLock = new();
    private static CancellationTokenSource oscCts;
    private static volatile bool countUnmutes;
    private static int unmuteCount;
    private static volatile int muteState = -1; // -1 unknown, 0 unmuted, 1 muted
    private static volatile int voiceMilli;
    private static long lastPacketTick;
    private static long lastVoiceTick;
    private static double eyeHeight = -1;
    private static int eyeSeq;

    /// <summary>Starts the listener if it is not running yet.</summary>
    public void StartOscState()
    {
        lock (OscLock)
        {
            if (oscCts != null) return;
            var cts = new CancellationTokenSource();
            oscCts = cts;
            new Thread(() => OscLoop(cts)) { IsBackground = true }.Start();
        }
    }

    public void StartUnmuteCounter()
    {
        Interlocked.Exchange(ref unmuteCount, 0);
        countUnmutes = true;
        StartOscState();
    }

    public void StopUnmuteCounter()
    {
        countUnmutes = false;
    }

    public int GetUnmuteCount() => Volatile.Read(ref unmuteCount);

    /// <summary>"state,voice" - state is -1 unknown (no OSC from VRChat), 0 mic open, 1 muted; voice is 0 to 1000.</summary>
    public string GetVrchatMic()
    {
        StartOscState();
        var now = Environment.TickCount64;
        var last = Interlocked.Read(ref lastPacketTick);
        var state = last != 0 && now - last < 15000 ? muteState : -1;
        var voice = now - Interlocked.Read(ref lastVoiceTick) < 1500 ? voiceMilli : 0;
        return state + "," + voice;
    }

    private static void OscLoop(CancellationTokenSource cts)
    {
        var token = cts.Token;
        try
        {
            using var client = new UdpClient();
            client.Client.SetSocketOption(SocketOptionLevel.Socket, SocketOptionName.ReuseAddress, true);
            client.Client.Bind(new IPEndPoint(IPAddress.Loopback, 9001));
            client.Client.ReceiveTimeout = 500;
            while (!token.IsCancellationRequested)
            {
                try
                {
                    var from = new IPEndPoint(IPAddress.Any, 0);
                    var data = client.Receive(ref from);
                    Interlocked.Exchange(ref lastPacketTick, Environment.TickCount64);
                    ScanOsc(data, 0, data.Length);
                }
                catch (SocketException)
                {
                    // receive timeout: check for cancel and try again
                }
            }
        }
        catch
        {
            // port busy or blocked: the state just stays unknown
        }
        finally
        {
            lock (OscLock)
            {
                if (ReferenceEquals(oscCts, cts)) oscCts = null;
            }
        }
    }

    private static void ScanOsc(byte[] d, int from, int end)
    {
        if (end - from < 8) return;
        var i = from;
        var head = OscString(d, ref i, end);
        if (head == "#bundle")
        {
            i += 8;
            while (i + 4 <= end)
            {
                var size = (d[i] << 24) | (d[i + 1] << 16) | (d[i + 2] << 8) | d[i + 3];
                i += 4;
                if (size <= 0 || i + size > end) break;
                ScanOsc(d, i, i + size);
                i += size;
            }

            return;
        }

        if (head != MuteAddress && head != VoiceAddress && head != EyeAddress) return;
        var tags = OscString(d, ref i, end);
        if (head == MuteAddress)
        {
            int now;
            if (tags.StartsWith(",T")) now = 1;
            else if (tags.StartsWith(",F")) now = 0;
            else return;
            if (countUnmutes && muteState == 1 && now == 0) Interlocked.Increment(ref unmuteCount);
            muteState = now;
            return;
        }

        if (!tags.StartsWith(",f") || i + 4 > end) return;
        var bits = (d[i] << 24) | (d[i + 1] << 16) | (d[i + 2] << 8) | d[i + 3];
        var value = BitConverter.Int32BitsToSingle(bits);
        if (head == VoiceAddress)
        {
            voiceMilli = (int)Math.Clamp(value * 1000f, 0f, 1000f);
            Interlocked.Exchange(ref lastVoiceTick, Environment.TickCount64);
        }
        else if (value > 0.1f && value < 10f)
        {
            eyeHeight = value;
            Interlocked.Increment(ref eyeSeq);
        }
    }
}
