using System;
using System.IO.MemoryMappedFiles;

namespace Neon;

/// <summary>
/// Hands the grip buttons from Neon's overlay thread to the space drag helper (Neon.SpaceDrag.exe) through a few bytes
/// of shared memory. The helper normally gets its button from its own SteamVR binding; this is the second way in for
/// when SteamVR gives that binding nothing. Compiled into both programs, so the layout cannot drift apart.
///
///   0  long  Environment.TickCount64 of the last write (the same clock in every process)
///   8  byte  1: SteamVR let Neon read at least one hand
///   9  byte  left grip
///   10 byte  right grip
/// </summary>
internal sealed class GripLink : IDisposable
{
    private const string Name = @"Local\Neon.SpaceDrag.Grip";
    private const int Size = 16;
    /// <summary>Older than this and Neon is gone or stuck: the buttons count as let go.</summary>
    public const long FreshMs = 400;

    private readonly MemoryMappedFile _file = MemoryMappedFile.CreateOrOpen(Name, Size);
    private readonly MemoryMappedViewAccessor _view;

    public GripLink() => _view = _file.CreateViewAccessor(0, Size);

    public void Write(bool readable, bool left, bool right)
    {
        _view.Write(8, (byte)(readable ? 1 : 0));
        _view.Write(9, (byte)(left ? 1 : 0));
        _view.Write(10, (byte)(right ? 1 : 0));
        _view.Write(0, Environment.TickCount64);
    }

    /// <summary>False when Neon wrote nothing lately or cannot read the controllers itself.</summary>
    public bool Read(out bool left, out bool right)
    {
        left = right = false;
        var age = Environment.TickCount64 - _view.ReadInt64(0);
        if (age is < -FreshMs or > FreshMs || _view.ReadByte(8) == 0) return false;
        left = _view.ReadByte(9) != 0;
        right = _view.ReadByte(10) != 0;
        return true;
    }

    public void Dispose()
    {
        _view.Dispose();
        _file.Dispose();
    }
}
