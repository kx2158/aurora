using System.Collections.Concurrent;
using System.Collections.Generic;

namespace Neon;

public abstract class NeonVRInterface
{
    public bool IsHmdAfk;
    public abstract void Init();
    public abstract void Exit();
    public abstract void Refresh();
    public abstract void Restart();
    public abstract void SetActive(bool active, bool hmdOverlay, bool wristOverlay, bool menuButton, int overlayHand);
    public abstract bool IsActive();
    public abstract string[][] GetDevices();
    public abstract void ExecuteVrOverlayFunction(string function, string json);
    public abstract ConcurrentQueue<KeyValuePair<string, string>> GetExecuteVrOverlayFunctionQueue();
}
