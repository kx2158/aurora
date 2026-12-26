using System;
using System.Diagnostics;
using System.IO;
using System.Numerics;
using System.Runtime.InteropServices;
using System.Text.Json;
using System.Threading;
using Neon;
using Valve.VR;

namespace AuroraSpaceDrag;

/// <summary>
/// Neon's space drag. A small SteamVR overlay app (overlay type, so SteamVR gives it controller input and lets it
/// move the play space) that runs at about 90 Hz next to Neon:
///
///  - it registers its own action manifest, whose default bindings put the drag on the grip of every common
///    controller, so there is nothing to bind by hand (SteamVR Input is only used to read the buttons);
///  - while a hand holds the button, DragMath moves the play space so the hand stays still in the world;
///  - Neon's card controls it through spacedrag.json and reads spacedrag-status.json (both next to Neon's data).
///
///   Neon.SpaceDrag.exe [--settings path] [--status path]
/// </summary>
internal static class Program
{
    private const string AppKey = "aurora.spacedrag";
    private const string ActionSet = "/actions/spacedrag";
    private const string ActionLeft = "/actions/spacedrag/in/drag_left";
    private const string ActionRight = "/actions/spacedrag/in/drag_right";
    private static string _basePath;
    private const float ComfortStep = 0.2f; // meters per jump in comfort mode
    private const int TickMs = 11; // about 90 Hz

    /// <summary>Neon sets this event when it closes or updates: the helper lets go of SteamVR and ends at once.</summary>
    private const string QuitEvent = @"Local\Neon.SpaceDrag.Quit";
    private static EventWaitHandle _quit;

    private static string _settingsPath;
    private static string _statusPath;
    private static string _baseDir;

    [STAThread]
    private static int Main(string[] args)
    {
        using var single = new Mutex(true, "Neon.SpaceDrag.Single", out var first);
        if (!first) return 0; // already running
        _quit = new EventWaitHandle(false, EventResetMode.ManualReset, QuitEvent);
        _quit.Reset(); // an old request was not meant for this run

        _baseDir = AppContext.BaseDirectory;
        var dataDir = Path.Join(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "Neon");
        _settingsPath = Path.Join(dataDir, "spacedrag.json");
        _statusPath = Path.Join(dataDir, "spacedrag-status.json");
        _basePath = Path.Join(dataDir, "spacedrag-base.json");
        for (var i = 0; i + 1 < args.Length; i++)
        {
            if (args[i] == "--settings") _settingsPath = args[i + 1];
            else if (args[i] == "--status") _statusPath = args[i + 1];
            else if (args[i] == "--base") _basePath = args[i + 1];
        }

        Directory.CreateDirectory(Path.GetDirectoryName(_statusPath)!);
        Directory.CreateDirectory(Path.GetDirectoryName(_basePath)!);
        _logPath = Path.Join(Path.GetDirectoryName(_statusPath)!, "spacedrag.log");
        var status = new Status();
        try
        {
            Run(status);
        }
        catch (Exception ex)
        {
            Log("stopped by an error: " + ex);
            status.Error = ex.Message;
            status.Running = false;
            WriteStatus(status);
            return 1;
        }

        status.Running = false;
        WriteStatus(status);
        return 0;
    }

    private sealed class Status
    {
        public bool Running { get; set; } = true;
        public bool SteamVr { get; set; }
        /// <summary>We can read the grab buttons, from our own SteamVR binding or passed on by Neon.</summary>
        public bool Bound { get; set; }
        /// <summary>Where the buttons come from right now: "steamvr", "neon" or null.</summary>
        public string Input { get; set; }
        /// <summary>Grab presses seen in this run, whether or not they started a drag.</summary>
        public int Presses { get; set; }
        public bool Enabled { get; set; } = true;
        public bool Dragging { get; set; }
        /// <summary>A base position is saved, and a reset goes back to it.</summary>
        public bool HasBase { get; set; }
        /// <summary>How many times a base position was saved in this run (lets the card confirm that a press worked).</summary>
        public int BaseSets { get; set; }
        public string Hand { get; set; }
        public double[] Offset { get; set; }
        public string Error { get; set; }
        public long Updated { get; set; }
    }

    private static DateTime _lastStatus = DateTime.MinValue;
    private static string _lastBody = "";

    /// <summary>Writes the status file when something changed, and at least once a second so Neon can tell the helper is alive.</summary>
    private static void WriteStatus(Status s)
    {
        try
        {
            s.Updated = 0;
            var options = new JsonSerializerOptions { PropertyNamingPolicy = JsonNamingPolicy.CamelCase };
            var body = JsonSerializer.Serialize(s, options);
            if (body == _lastBody && DateTime.UtcNow - _lastStatus < TimeSpan.FromSeconds(1)) return;
            _lastBody = body;
            _lastStatus = DateTime.UtcNow;
            s.Updated = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();
            var tmp = _statusPath + ".tmp";
            File.WriteAllText(tmp, JsonSerializer.Serialize(s, options));
            File.Move(tmp, _statusPath, true);
        }
        catch
        {
            // Neon may be reading the file right now; the next write will do
        }
    }

    private static string _logPath;

    /// <summary>Short log of connects, button sources, presses and drags, so "it does nothing" can be traced afterwards.</summary>
    private static void Log(string text)
    {
        try
        {
            var info = new FileInfo(_logPath);
            if (info.Exists && info.Length > 200_000) File.Move(_logPath, _logPath + ".old", true);
            File.AppendAllText(_logPath, $"{DateTime.Now:yyyy-MM-dd HH:mm:ss.fff} {text}{Environment.NewLine}");
        }
        catch
        {
            // never let the log get in the way
        }
    }

    /// <summary>
    /// True when the SteamVR binding of an action is the grip. Then Neon's grip is the same button and may always help out;
    /// if you moved the drag to another button in SteamVR, the grip must stay free.
    /// </summary>
    private static bool IsOnGrip(ulong action)
    {
        var info = new InputBindingInfo_t[4];
        uint count = 0;
        OpenVR.Input.GetActionBindingInfo(action, info, (uint)Marshal.SizeOf<InputBindingInfo_t>(), ref count);
        for (var i = 0; i < Math.Min(count, info.Length); i++)
            if (info[i].rchInputPathName.TrimEnd('\0').EndsWith("/grip", StringComparison.OrdinalIgnoreCase)) return true;
        return false;
    }

    private static bool IsRunning(string name)
    {
        var found = Process.GetProcessesByName(name);
        foreach (var p in found) p.Dispose();
        return found.Length > 0;
    }

    /// <summary>Only while VRChat, SteamVR and Neon are all up. Neon starts and stops this helper; this is the safety net if it could not.</summary>
    private static bool ShouldRun() => IsRunning("VRChat") && IsRunning("vrserver") && NeonAround();

    private static int _neonMissing;

    /// <summary>Nobody could switch the drag off any more once Neon is closed. It has to be gone for three checks, so a restart of Neon does not drop you.</summary>
    private static bool NeonAround()
    {
        _neonMissing = IsRunning("Neon") ? 0 : _neonMissing + 1;
        return _neonMissing < 3;
    }

    private static float[,] ToArray(HmdMatrix34_t m) => new[,]
    {
        { m.m0, m.m1, m.m2, m.m3 },
        { m.m4, m.m5, m.m6, m.m7 },
        { m.m8, m.m9, m.m10, m.m11 }
    };

    private static HmdMatrix34_t ToMatrix(float[,] a) => new()
    {
        m0 = a[0, 0], m1 = a[0, 1], m2 = a[0, 2], m3 = a[0, 3],
        m4 = a[1, 0], m5 = a[1, 1], m6 = a[1, 2], m7 = a[1, 3],
        m8 = a[2, 0], m9 = a[2, 1], m10 = a[2, 2], m11 = a[2, 3]
    };

    private static Vector3 Position(HmdMatrix34_t m) => new(m.m3, m.m7, m.m11);
    private static Vector3 Translation(float[,] a) => new(a[0, 3], a[1, 3], a[2, 3]);

    private static float[,] LoadBase()
    {
        try
        {
            if (!File.Exists(_basePath)) return null;
            var v = JsonSerializer.Deserialize<float[]>(File.ReadAllText(_basePath));
            if (v == null || v.Length != 12) return null;
            var m = new float[3, 4];
            for (var i = 0; i < 12; i++) m[i / 4, i % 4] = v[i];
            return DragMath.IsSane(m) ? m : null;
        }
        catch
        {
            return null;
        }
    }

    private static void SaveBase(float[,] m)
    {
        try
        {
            if (m == null)
            {
                if (File.Exists(_basePath)) File.Delete(_basePath);
                return;
            }

            var v = new float[12];
            for (var i = 0; i < 12; i++) v[i] = m[i / 4, i % 4];
            File.WriteAllText(_basePath, JsonSerializer.Serialize(v));
        }
        catch
        {
            // the base then only lives until the helper closes
        }
    }

    private static void Run(Status status)
    {
        var settingsStamp = File.Exists(_settingsPath) ? File.GetLastWriteTimeUtc(_settingsPath) : DateTime.MinValue;
        var settings = DragSettings.Load(_settingsPath);
        var settingsRead = settings != null;
        settings ??= new DragSettings();
        var nextSettingsCheck = DateTime.MinValue;
        var gateLeft = new DoubleGrabGate();
        var gateRight = new DoubleGrabGate();
        var seenReset = settings.ResetCounter;
        var seenSetBase = settings.SetBaseCounter;
        var seenClearBase = settings.ClearBaseCounter;
        var baseMatrix = LoadBase();
        var wantBase = baseMatrix != null; // put the saved base into SteamVR (on connect, after someone else reset the play space)

        var inited = false;
        var nextInit = DateTime.MinValue;
        var initWait = 5;
        var nextAliveCheck = DateTime.MinValue;
        ulong setHandle = 0, leftAction = 0, rightAction = 0;
        var boundUntil = DateTime.MinValue; // our own SteamVR binding is alive
        var neonUntil = DateTime.MinValue; // Neon can read the controllers
        var nextBindingCheck = DateTime.MinValue;
        bool gripLeft = false, gripRight = false; // the binding of that hand sits on the grip
        bool wasLeft = false, wasRight = false;
        string lastInput = "";
        string lastError = null;
        string loggedHand = null;
        GripLink link = null;
        try
        {
            link = new GripLink();
        }
        catch (Exception ex)
        {
            Log("no grip link to Neon: " + ex.Message);
        }


        // drag state
        string hand = null; // "left", "right" or null
        var hand0 = Vector3.Zero;
        var t0 = Vector3.Zero;
        float[,] basis = null; // the play space matrix the current drag started from (rotation is never changed)
        float[,] applied = null; // what we last gave SteamVR; kept after release so the offset stays
        Vector3 lastTranslation = Vector3.Zero;
        var lastWrite = DateTime.MinValue;
        var poses = new TrackedDevicePose_t[OpenVR.k_unMaxTrackedDeviceCount];
        var actionSetSize = (uint)Marshal.SizeOf<VRActiveActionSet_t>();
        var dataSize = (uint)Marshal.SizeOf<InputDigitalActionData_t>();
        var evt = new VREvent_t();

        // Where SteamVR itself has the play space (what Reset goes back to). Read once from a freshly reverted working copy
        // while nothing of ours is showing, and never written back, so a drag always starts from the real position.
        float[,] origin = null;
        float[,] Live()
        {
            var cs = OpenVR.ChaperoneSetup;
            if (cs == null) return null;
            if (origin != null) return origin;
            cs.RevertWorkingCopy();
            var cm = new HmdMatrix34_t();
            if (!cs.GetWorkingStandingZeroPoseToRawTrackingPose(ref cm)) return null;
            var m = ToArray(cm);
            if (!DragMath.IsSane(m)) return null;
            origin = m;
            return m;
        }

        while (true)
        {
            if (_quit.WaitOne(TickMs))
            {
                Log("Neon asked to end");
                if (inited) OpenVR.Shutdown();
                status.SteamVr = false;
                status.Dragging = false;
                return;
            }

            var now = DateTime.UtcNow;

            // VRChat or SteamVR closed: let go of SteamVR and end, instead of asking for it over and over
            if (now >= nextAliveCheck)
            {
                nextAliveCheck = now.AddSeconds(5);
                if (!ShouldRun())
                {
                    Log("ends: VRChat, SteamVR or Neon is not running");
                    if (inited) OpenVR.Shutdown();
                    status.SteamVr = false;
                    status.Dragging = false;
                    return;
                }
            }

            // settings: re-read when the file changes
            if (now >= nextSettingsCheck)
            {
                nextSettingsCheck = now.AddMilliseconds(300);
                var stamp = File.Exists(_settingsPath) ? File.GetLastWriteTimeUtc(_settingsPath) : DateTime.MinValue;
                if ((stamp != settingsStamp || !settingsRead) && DragSettings.Load(_settingsPath) is { } read)
                {
                    settingsStamp = stamp;
                    settings = read;
                    if (!settingsRead)
                    {
                        // the first time the file could be read: its counters are old presses, not new ones
                        settingsRead = true;
                        seenReset = settings.ResetCounter;
                        seenSetBase = settings.SetBaseCounter;
                        seenClearBase = settings.ClearBaseCounter;
                    }

                    // counters only count up: a lower one means the file was made anew, not that a button was pressed
                    seenReset = Math.Min(seenReset, settings.ResetCounter);
                    seenSetBase = Math.Min(seenSetBase, settings.SetBaseCounter);
                    seenClearBase = Math.Min(seenClearBase, settings.ClearBaseCounter);
                }
            }

            // connect to SteamVR (only when it is already running, so this helper never starts it)
            if (!inited)
            {
                status.SteamVr = false;
                status.Bound = false;
                if (now < nextInit)
                {
                    WriteStatus(status); // or Neon takes this helper for dead while it waits
                    continue;
                }

                // a headset that is not there: ask less and less often (5, 10, 20 ... 60 seconds)
                nextInit = now.AddSeconds(initWait);
                initWait = Math.Min(60, initWait * 2);

                // connecting to a SteamVR that has just closed would open it again: look once more right before
                if (!IsRunning("vrserver"))
                {
                    nextAliveCheck = DateTime.MinValue;
                    continue;
                }

                var err = EVRInitError.None;
                OpenVR.Init(ref err, EVRApplicationType.VRApplication_Overlay);
                if (err != EVRInitError.None || OpenVR.System == null)
                {
                    status.Error = "OpenVR init: " + err;
                    if (status.Error != lastError) Log(status.Error);
                    lastError = status.Error;
                    WriteStatus(status);
                    continue;
                }

                status.Error = null;
                initWait = 5;
                var manifest = Path.Join(_baseDir, "openvr", "manifest.vrmanifest");
                var actions = Path.Join(_baseDir, "openvr", "action_manifest.json");
                OpenVR.Applications?.AddApplicationManifest(manifest, true);
                OpenVR.Applications?.IdentifyApplication((uint)Environment.ProcessId, AppKey);
                var inErr = OpenVR.Input.SetActionManifestPath(actions);
                if (inErr != EVRInputError.None)
                {
                    status.Error = "SteamVR Input: " + inErr;
                    if (status.Error != lastError) Log(status.Error);
                    lastError = status.Error;
                    OpenVR.Shutdown();
                    WriteStatus(status);
                    continue;
                }

                OpenVR.Input.GetActionSetHandle(ActionSet, ref setHandle);
                OpenVR.Input.GetActionHandle(ActionLeft, ref leftAction);
                OpenVR.Input.GetActionHandle(ActionRight, ref rightAction);
                inited = true;
                lastError = null;
                Log($"connected to SteamVR, drag {(settings.Enabled ? "on" : "off")}, hand {settings.Hand}, double press {(settings.DoubleGrab ? "on" : "off")}");
                origin = null;
                wantBase = baseMatrix != null;
                status.SteamVr = true;
                applied = null;
                hand = null;
            }

            var system = OpenVR.System;
            if (system == null)
            {
                inited = false;
                continue;
            }

            // SteamVR asks us to quit when it closes: let go and wait for the next start
            var quit = false;
            while (system.PollNextEvent(ref evt, (uint)Marshal.SizeOf(evt)))
            {
                var type = (EVREventType)evt.eventType;
                if (type == EVREventType.VREvent_Quit)
                {
                    quit = true;
                }
                else if ((type == EVREventType.VREvent_StandingZeroPoseReset || type == EVREventType.VREvent_ChaperoneUniverseHasChanged) &&
                         hand == null && (now - lastWrite).TotalSeconds > 3.0)
                {
                    // someone else (SteamVR room setup, another tool) moved the play space. Only matters while nothing of ours
                    // is showing: our own preview overrides it, and late echoes of our own writes must not undo a drag.
                    if (applied == null)
                    {
                        origin = null;
                        wantBase = baseMatrix != null;
                    }
                }
            }

            if (quit)
            {
                Log("ends: SteamVR closes");
                system.AcknowledgeQuit_Exiting();
                OpenVR.Shutdown();
                inited = false;
                hand = null;
                applied = null;
                status.SteamVr = false;
                status.Dragging = false;
                WriteStatus(status);
                return;
            }

            status.Enabled = settings.Enabled;

            // base position: forget it, or save wherever the play space is right now
            if (settings.ClearBaseCounter != seenClearBase)
            {
                seenClearBase = settings.ClearBaseCounter;
                baseMatrix = null;
                wantBase = false;
                SaveBase(null);
            }

            if (settings.SetBaseCounter != seenSetBase)
            {
                seenSetBase = settings.SetBaseCounter;
                var setup = OpenVR.ChaperoneSetup;
                if (setup != null)
                {
                    var current = applied ?? Live();
                    if (current != null && DragMath.IsSane(current))
                    {
                        baseMatrix = current;
                        applied = current;
                        SaveBase(current);
                        status.BaseSets++;
                    }
                }
            }

            // reset request from Neon (its card, or the Space drag buttons in the Neon SteamVR dashboard)
            if (settings.ResetCounter != seenReset)
            {
                seenReset = settings.ResetCounter;
                var setup = OpenVR.ChaperoneSetup;
                if (baseMatrix != null && DragMath.IsSane(baseMatrix))
                {
                    // A base is set: Reset puts you back exactly where you were when you set it (and does nothing if you are
                    // already there). "Clear base" is what forgets it.
                    hand = null;
                    if (setup != null)
                    {
                        var bm = ToMatrix(baseMatrix);
                        setup.SetWorkingStandingZeroPoseToRawTrackingPose(ref bm);
                        setup.ShowWorkingSetPreview();
                        applied = baseMatrix;
                    }

                    wantBase = false;
                }
                else
                {
                    if (setup != null)
                    {
                        setup.RevertWorkingCopy();
                        // make sure the working copy really is the original, then stop previewing
                        var o = origin ?? Live();
                        if (o != null)
                        {
                            var om = ToMatrix(o);
                            setup.SetWorkingStandingZeroPoseToRawTrackingPose(ref om);
                        }

                        setup.HideWorkingSetPreview();
                    }

                    // no base: back to where SteamVR has the play space, and the next drag starts from this spot
                    applied = null;
                    hand = null;
                    wantBase = false;
                }

                lastWrite = now; // the echo of our own reset (SteamVR tells everyone the play space changed) must not be taken for someone else
            }

            // go back to the base (after a reset, on connect, or when something else moved the play space)
            if (wantBase)
            {
                wantBase = false;
                if (baseMatrix != null && settings.KeepBase && hand == null)
                {
                    var setup = OpenVR.ChaperoneSetup;
                    if (setup != null)
                    {
                        var hm = ToMatrix(baseMatrix);
                        setup.SetWorkingStandingZeroPoseToRawTrackingPose(ref hm);
                        setup.ShowWorkingSetPreview();
                        applied = baseMatrix;
                        lastWrite = now;
                    }
                }
            }

            status.HasBase = baseMatrix != null;

            // keep the offset: SteamVR hides the preview now and then (the dashboard, a world change, a game recentring),
            // which would send you back. While we hold an offset and nobody is dragging, put it back about once a second.
            if (applied != null && hand == null && settings.Enabled && (now - lastWrite).TotalSeconds >= 1.0)
            {
                var keep = OpenVR.ChaperoneSetup;
                if (keep != null && DragMath.IsSane(applied))
                {
                    var km = ToMatrix(applied);
                    keep.SetWorkingStandingZeroPoseToRawTrackingPose(ref km);
                    keep.ShowWorkingSetPreview();
                }

                lastWrite = now;
            }

            // buttons
            bool left = false, right = false;
            bool leftActive = false, rightActive = false;
            if (settings.Enabled)
            {
                var active = new[] { new VRActiveActionSet_t { ulActionSet = setHandle, ulRestrictedToDevice = OpenVR.k_ulInvalidInputValueHandle, nPriority = 0 } };
                if (OpenVR.Input.UpdateActionState(active, actionSetSize) == EVRInputError.None)
                {
                    var l = new InputDigitalActionData_t();
                    var r = new InputDigitalActionData_t();
                    OpenVR.Input.GetDigitalActionData(leftAction, ref l, dataSize, OpenVR.k_ulInvalidInputValueHandle);
                    OpenVR.Input.GetDigitalActionData(rightAction, ref r, dataSize, OpenVR.k_ulInvalidInputValueHandle);
                    if (l.bActive || r.bActive) boundUntil = now.AddSeconds(3);
                    leftActive = l.bActive;
                    rightActive = r.bActive;
                    left = l.bActive && l.bState;
                    right = r.bActive && r.bState;
                }

                if (now >= nextBindingCheck)
                {
                    nextBindingCheck = now.AddSeconds(2);
                    gripLeft = IsOnGrip(leftAction);
                    gripRight = IsOnGrip(rightAction);
                }

                // SteamVR can leave our binding without any input. Neon reads the grip on its own and passes it on:
                // use that for a hand whose binding is silent, or whose binding is the grip anyway.
                if (link != null && link.Read(out var neonLeft, out var neonRight))
                {
                    neonUntil = now.AddSeconds(3);
                    var silent = now >= boundUntil;
                    left |= neonLeft && (gripLeft || (silent && !leftActive));
                    right |= neonRight && (gripRight || (silent && !rightActive));
                }
            }

            if ((left && !wasLeft) || (right && !wasRight))
            {
                status.Presses++;
                Log($"press {(left && !wasLeft ? "left" : "right")}");
            }

            wasLeft = left;
            wasRight = right;

            // optional: a drag starts only after a double press of the grab button (press, let go, press again and hold)
            var clock = (now - DateTime.UnixEpoch).TotalSeconds;
            var gatedLeft = gateLeft.Update(left, clock);
            var gatedRight = gateRight.Update(right, clock);
            if (settings.DoubleGrab)
            {
                left = gatedLeft;
                right = gatedRight;
            }

            status.Input = now < boundUntil ? "steamvr" : now < neonUntil ? "neon" : null;
            status.Bound = status.Input != null;
            if (status.Input != lastInput)
            {
                lastInput = status.Input;
                Log("buttons from: " + (lastInput ?? "nobody"));
            }

            var driver = DragMath.PickHand(left, right, hand, settings.Hand);
            if (driver != hand)
            {
                hand = driver;
                if (hand != null)
                {
                    // grab: remember where the hand and the play space are right now
                    var setup = OpenVR.ChaperoneSetup;
                    if (setup == null) { hand = null; }
                    else
                    {
                        // Start from what we are showing, or from where SteamVR has the play space (after a reset). Never from
                        // whatever the working copy happens to hold.
                        var start = applied ?? Live();
                        if (start == null) { hand = null; }
                        else applied = start;

                        var idx = system.GetTrackedDeviceIndexForControllerRole(hand == "left" ? ETrackedControllerRole.LeftHand : ETrackedControllerRole.RightHand);
                        if (hand != null && idx != OpenVR.k_unTrackedDeviceIndexInvalid)
                        {
                            system.GetDeviceToAbsoluteTrackingPose(ETrackingUniverseOrigin.TrackingUniverseRawAndUncalibrated, 0, poses);
                            if (poses[idx].bPoseIsValid && applied != null)
                            {
                                basis = applied;
                                t0 = Translation(applied);
                                lastTranslation = t0;
                                hand0 = Position(poses[idx].mDeviceToAbsoluteTracking);
                            }
                            else hand = null;
                        }
                        else hand = null;
                    }
                }
            }

            status.Dragging = hand != null;
            status.Hand = hand;
            if (hand != loggedHand)
            {
                loggedHand = hand;
                Log(hand == null ? "let go" : "dragging with the " + hand + " hand");
            }

            if (hand != null && basis != null)
            {
                var idx = system.GetTrackedDeviceIndexForControllerRole(hand == "left" ? ETrackedControllerRole.LeftHand : ETrackedControllerRole.RightHand);
                if (idx != OpenVR.k_unTrackedDeviceIndexInvalid)
                {
                    system.GetDeviceToAbsoluteTrackingPose(ETrackingUniverseOrigin.TrackingUniverseRawAndUncalibrated, 0, poses);
                    if (poses[idx].bPoseIsValid)
                    {
                        var pos = Position(poses[idx].mDeviceToAbsoluteTracking);
                        var target = DragMath.Offset(t0, hand0, pos, settings.Multiplier, settings.AllowVertical);
                        var next = settings.Comfort ? DragMath.Quantize(lastTranslation, target, ComfortStep) : target;
                        if ((next - lastTranslation).LengthSquared() > 1e-10f)
                        {
                            var matrix = DragMath.WithTranslation(basis, next);
                            if (DragMath.IsSane(matrix))
                            {
                                var setup = OpenVR.ChaperoneSetup;
                                var hm = ToMatrix(matrix);
                                setup.SetWorkingStandingZeroPoseToRawTrackingPose(ref hm);
                                setup.ShowWorkingSetPreview();
                                applied = matrix;
                                lastTranslation = next;
                                lastWrite = now;
                            }
                        }
                    }
                }
            }

            status.Offset = applied == null ? null : new double[] { applied[0, 3], applied[1, 3], applied[2, 3] };
            WriteStatus(status);
        }
    }
}
