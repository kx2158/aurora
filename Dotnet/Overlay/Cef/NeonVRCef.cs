using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.IO;
using System.Numerics;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using CefSharp;
using NLog;
using Silk.NET.Core.Native;
using Silk.NET.Direct3D11;
using Silk.NET.DXGI;
using Valve.VR;
using Neon.Overlay;

namespace Neon
{
    public class NeonVRCef : NeonVRInterface
    {
        private static readonly Logger logger = LogManager.GetCurrentClassLogger();
        private static readonly float[] _rotation = { 0f, 0f, 0f };
        private static readonly float[] _translation = { 0f, 0f, 0f };
        private static readonly float[] _translationLeft = { -7f / 100f, -5f / 100f, 6f / 100f };
        private static readonly float[] _translationRight = { 7f / 100f, -5f / 100f, 6f / 100f };
        private static readonly float[] _rotationLeft = { 90f * (float)(Math.PI / 180f), 90f * (float)(Math.PI / 180f), -90f * (float)(Math.PI / 180f) };
        private static readonly float[] _rotationRight = { -90f * (float)(Math.PI / 180f), -90f * (float)(Math.PI / 180f), -90f * (float)(Math.PI / 180f) };

        private static OffScreenBrowser _sharedOverlay;
        private readonly List<string[]> _deviceList;
        private readonly ReaderWriterLockSlim _deviceListLock;
        private readonly bool _isLegacy;
        private bool _active;
        private bool _menuButton;
        private int _overlayHand;
        private Thread _thread;
        private DateTime _nextOverlayUpdate;

        private ulong _hmdOverlayHandle;
        private bool _hmdOverlayActive;

        private ulong _wristOverlayHandle;
        private bool _wristOverlayActive;

        // Neon: the extra wrist/HUD settings travel in the bits above the hand number (see SetActive)
        private bool _wristToggle;       // the button opens and closes the wrist instead of holding it
        private bool _pointerLogged;
        private bool _pointerActive;
        // 0 quad lower-left (default), 1 quad upper-left, 2 whole texture lower-left, 3 whole texture upper-left
        private int _pointerMode;
        private int _pointerMoveLogs;
        private readonly HashSet<ulong> _pointerScaled = new HashSet<ulong>();
        private DateTime _pointerHoldUntil = DateTime.MinValue;
        private DateTime _wristLastActivity = DateTime.MinValue;
        private bool _watchOn = true;
        private bool _menuOff;          // the watch only: Y does not open the menu
        private ulong _watchHandle;
        private bool _watchVisible;
        private DateTime _lastPinToggle = DateTime.MinValue;
        private bool _wristInteractive;  // the wrist takes the laser pointer
        private bool _hudActive;         // the head-locked requests HUD
        private ulong _hudOverlayHandle;
        private bool _hudOverlayVisible;
        private bool _dashboardVisibleNow;
        private bool _wristPinned;
        private uint _wristPinnedIndex = OpenVR.k_unTrackedDeviceIndexInvalid;
        private readonly bool[] _buttonDown = new bool[OpenVR.k_unMaxTrackedDeviceCount];
        private DateTime _nextFrameStats = DateTime.MinValue;
        private float _fpsSmooth;
        private float _gpuMsSmooth;
        private DateTime _nextFpsPush = DateTime.MinValue;

        private const int HMD_HEIGHT = 1024;
        private const float SLOT_INSET = 6f; // texels trimmed off every side of a 512 slot
        private const int WRIST_SIZE = 512;
        private const int DASH_SIZE = 1024; // Neon dashboard panel sits to the right of the HMD/wrist column
        private const int TOTAL_WIDTH = 1024 + DASH_SIZE;
        private const int COLUMN_WIDTH = 1024;
        private const int TOTAL_HEIGHT = HMD_HEIGHT + WRIST_SIZE + 512; // 1024 + 512 + one more row of 512 for the pop-out layers = 2048
        // slots (upper left corner, 512 x 512) on the shared page: wrist menu base (0,0), HUD (512,0), right watch base (1024,1024),
        // menu buttons layer (1536,1024), right watch pop-out layer (0,1536)
        private const float LAYER_LIFT_MENU = 0.006f;
        private const float LAYER_LIFT_WATCH = 0.006f;
        private float _menuSign = 1f;
        private float _watchSign = 1f;
        private bool _watchOnlyWhenLooking;
        private bool _watchLookedAt;
        private float _watchAlpha;
        private float _watchAlphaSent = -1f;
        private DateTime _watchLookUntil = DateTime.MinValue;
        private ulong _menuTopHandle;
        private bool _menuTopVisible;
        private ulong _watchTopHandle;
        private bool _watchTopVisible;

        private DXGI _dxgi;
        private D3D11 _d3d11;
        private ComPtr<IDXGIFactory2> _factory;
        private ComPtr<IDXGIAdapter> _adapter;
        private ComPtr<ID3D11Device> _device;
        private ComPtr<ID3D11Multithread> _multithread;
        private ComPtr<ID3D11DeviceContext> _deviceContext;

        private ComPtr<ID3D11Texture2D> _sharedTexture;

        public NeonVRCef(bool isLegacy)
        {
            _isLegacy = isLegacy;
            _deviceListLock = new ReaderWriterLockSlim();
            _deviceList = new List<string[]>();
            _thread = new Thread(ThreadLoop)
            {
                IsBackground = true
            };
        }

        public override void Init()
        {
            _thread.Start();
        }

        public override void Exit()
        {
            var thread = _thread;
            _thread = null;
            thread?.Interrupt();
            // a SteamVR that is closing can hold one of its calls for a long time: do not let that keep this process alive
            thread?.Join(3000);
        }

        public override void Restart()
        {
            Exit();
            OverlayProgram.NeonVRInstance = new NeonVRCef(_isLegacy);
            OverlayProgram.NeonVRInstance.Init();
        }

        private void SetupTextures()
        {
            unsafe
            {
                // the page paints on its own thread: it has to let go of the old device before that is freed
                _sharedOverlay?.ReleaseRender();

                _dxgi?.Dispose();
                _dxgi = DXGI.GetApi(null);
                _d3d11?.Dispose();
                _d3d11 = D3D11.GetApi(null);

                _factory.Dispose();
                _factory = default;
                SilkMarshal.ThrowHResult(_dxgi.CreateDXGIFactory<IDXGIFactory2>(out _factory));
                _adapter.Dispose();
                _adapter = default;
                // -1 when SteamVR does not know the headset's graphics card (yet): the first card is the right one nearly always
                var adapterIndex = Math.Max(0, OpenVR.System.GetD3D9AdapterIndex());
                SilkMarshal.ThrowHResult(_factory.EnumAdapters((uint)adapterIndex, ref _adapter));

                _multithread.Dispose();
                _multithread = default;
                _device.Dispose();
                _device = default;
                _deviceContext.Dispose();
                _deviceContext = default;

                SilkMarshal.ThrowHResult
                (
                    _d3d11.CreateDevice
                    (
                        _adapter,
                        D3DDriverType.Unknown,
                        Software: default,
                        (uint)(CreateDeviceFlag.BgraSupport | (Program.LaunchDebug ? CreateDeviceFlag.Debug : 0)),
                        null,
                        0,
                        D3D11.SdkVersion,
                        ref _device,
                        null,
                        ref _deviceContext
                    )
                );

                if ((IntPtr)_sharedTexture.Handle != IntPtr.Zero)
                {
                    _sharedTexture.Dispose();
                    _sharedTexture = default;
                }

                SilkMarshal.ThrowHResult
                (
                    _device.CreateTexture2D(new Texture2DDesc
                    {
                        Width = TOTAL_WIDTH,
                        Height = TOTAL_HEIGHT,
                        MipLevels = 1,
                        ArraySize = 1,
                        Format = Format.FormatB8G8R8A8Unorm,
                        SampleDesc = new SampleDesc
                        {
                            Count = 1,
                            Quality = 0
                        },
                        BindFlags = (uint)BindFlag.ShaderResource,
                        CPUAccessFlags = _isLegacy ? (uint)CpuAccessFlag.Write : (uint)CpuAccessFlag.None,
                        Usage = _isLegacy ? Usage.Dynamic : Usage.Default
                    }, null, ref _sharedTexture)
                );

                // before the page gets the device: from then on two threads use it
                _multithread = _device.QueryInterface<ID3D11Multithread>();
                _multithread.SetMultithreadProtected(true);

                // new
                _sharedOverlay?.UpdateRender(_device, _deviceContext, _sharedTexture);

                if (Program.LaunchDebug)
                    _device.SetInfoQueueCallback(msg => logger.Info(SilkMarshal.PtrToString((nint)msg.PDescription)!));
            }
        }

        private void ThreadLoop()
        {
            var active = false;
            var e = new VREvent_t();
            var nextInit = DateTime.MinValue;
            var nextDeviceUpdate = DateTime.MinValue;
            _nextOverlayUpdate = DateTime.MinValue;
            var overlayIndex = OpenVR.k_unTrackedDeviceIndexInvalid;
            var overlayVisible1 = false;
            var overlayVisible2 = false;
            var dashboardHandle = 0UL;

            _sharedOverlay = new OffScreenBrowser(
                Program.LaunchDebug ? "http://localhost:9000/vr.html" : "file://vrcx/vr.html",
                TOTAL_WIDTH,
                TOTAL_HEIGHT,
                _isLegacy
            );

            var nextErrorLog = DateTime.MinValue;
            while (_thread != null)
            {
                try
                {
                    Thread.Sleep(32);
                }
                catch (ThreadInterruptedException)
                {
                }

                try
                {
                    if (_isLegacy && (_wristOverlayActive || _hmdOverlayActive || _hudActive || _dashboardVisibleNow))
                        _sharedOverlay.RenderToTexture(_deviceContext, _sharedTexture);

                    if (_active)
                    {
                        var system = OpenVR.System;
                        if (system == null)
                        {
                            if (DateTime.UtcNow.CompareTo(nextInit) <= 0)
                            {
                                continue;
                            }

                            var _err = EVRInitError.None;
                            system = OpenVR.Init(ref _err, EVRApplicationType.VRApplication_Background);
                            nextInit = DateTime.UtcNow.AddSeconds(5);
                            if (system == null)
                            {
                                continue;
                            }

                            try
                            {
                                SetupTextures();
                            }
                            catch
                            {
                                // no graphics device: let go of SteamVR, so the next round starts over
                                OpenVR.Shutdown();
                                throw;
                            }

                            active = true;
                        }

                        while (system.PollNextEvent(ref e, (uint)Marshal.SizeOf(e)))
                        {
                            var type = (EVREventType)e.eventType;
                            if (type == EVREventType.VREvent_ButtonPress && _wristToggle && !_menuOff &&
                                e.data.controller.button == (uint)EVRButtonId.k_EButton_ApplicationMenu &&
                                system.GetControllerRoleForTrackedDeviceIndex(e.trackedDeviceIndex) == ETrackedControllerRole.LeftHand)
                            {
                                ToggleWristPin(e.trackedDeviceIndex);
                            }

                            if (type == EVREventType.VREvent_Quit)
                            {
                                active = false;
                                IsHmdAfk = false;
                                OpenVR.Shutdown();
                                nextInit = DateTime.UtcNow.AddSeconds(10);
                                system = null;
                                ForgetOverlays();
                                dashboardHandle = 0;
                                overlayVisible1 = false;
                                overlayVisible2 = false;
                                overlayIndex = OpenVR.k_unTrackedDeviceIndexInvalid;
                                break;
                            }
                        }

                        if (system != null)
                        {
                            if (DateTime.UtcNow.CompareTo(nextDeviceUpdate) >= 0)
                            {
                                overlayIndex = OpenVR.k_unTrackedDeviceIndexInvalid;
                                UpdateDevices(system, ref overlayIndex);
                                if (overlayIndex != OpenVR.k_unTrackedDeviceIndexInvalid)
                                {
                                    _nextOverlayUpdate = DateTime.UtcNow.AddSeconds(10);
                                }

                                if (_wristToggle)
                                {
                                    _menuSign = LiftSign(system, _wristPinned ? _wristPinnedIndex : OpenVR.k_unTrackedDeviceIndexInvalid, _rotationLeft, _menuSign);
                                    _watchSign = LiftSign(system, system.GetTrackedDeviceIndexForControllerRole(ETrackedControllerRole.RightHand), _rotationRight, _watchSign);
                                }

                                nextDeviceUpdate = DateTime.UtcNow.AddSeconds(0.1);
                            }

                            PollWristToggle(system);
                            ShareGrips(system);
                            if (_wristToggle && _wristPinned)
                            {
                                // every round, so a menu that just opened is on the hand before it is shown
                                overlayIndex = _wristPinnedIndex;
                                Array.Copy(_translationLeft, _translation, 3);
                                Array.Copy(_rotationLeft, _rotation, 3);
                            }

                            var overlay = OpenVR.Overlay;
                            if (overlay != null)
                            {
                                var dashboardVisible = overlay.IsDashboardVisible();
                                _dashboardVisibleNow = dashboardVisible;
                                PushFrameStats(system);
                                var dashErr = ProcessDashboard(overlay, ref dashboardHandle, dashboardVisible);
                                if (dashErr != EVROverlayError.None &&
                                    dashboardHandle != 0)
                                {
                                    overlay.DestroyOverlay(dashboardHandle);
                                    dashboardHandle = 0;
                                    logger.Error(dashErr);
                                }

                                if (_wristOverlayActive)
                                {
                                    var err = ProcessOverlay1(overlay, ref _wristOverlayHandle, ref overlayVisible1,
                                        dashboardVisible, overlayIndex);
                                    if (err != EVROverlayError.None &&
                                        _wristOverlayHandle != 0)
                                    {
                                        overlay.DestroyOverlay(_wristOverlayHandle);
                                        _wristOverlayHandle = 0;
                                        logger.Error(err);
                                    }
                                }
                                else if (_wristOverlayHandle != 0)
                                {
                                    overlay.DestroyOverlay(_wristOverlayHandle);
                                    _wristOverlayHandle = 0;
                                }

                                if (_wristToggle && _wristOverlayActive && _watchOn)
                                {
                                    var rightIndex = system.GetTrackedDeviceIndexForControllerRole(ETrackedControllerRole.RightHand);
                                    var werr = ProcessWatch(overlay, dashboardVisible, rightIndex);
                                    if (werr != EVROverlayError.None && _watchHandle != 0)
                                    {
                                        overlay.DestroyOverlay(_watchHandle);
                                        _watchHandle = 0;
                                        _watchAlphaSent = -1f;
                                        logger.Error(werr);
                                    }
                                }
                                else if (_watchHandle != 0)
                                {
                                    overlay.DestroyOverlay(_watchHandle);
                                    _watchHandle = 0;
                                    _watchAlphaSent = -1f;
                                    _watchVisible = false;
                                }

                                if (!_wristToggle || !_watchOn)
                                {
                                    if (!_wristToggle && _menuTopHandle != 0)
                                    {
                                        overlay.DestroyOverlay(_menuTopHandle);
                                        _menuTopHandle = 0;
                                        _menuTopVisible = false;
                                    }

                                    if (_watchTopHandle != 0)
                                    {
                                        overlay.DestroyOverlay(_watchTopHandle);
                                        _watchTopHandle = 0;
                                        _watchTopVisible = false;
                                    }
                                }

                                if (_hudActive)
                                {
                                    var err = ProcessHud(overlay, ref _hudOverlayHandle, ref _hudOverlayVisible, dashboardVisible);
                                    if (err != EVROverlayError.None &&
                                        _hudOverlayHandle != 0)
                                    {
                                        overlay.DestroyOverlay(_hudOverlayHandle);
                                        _hudOverlayHandle = 0;
                                        logger.Error(err);
                                    }
                                }
                                else if (_hudOverlayHandle != 0)
                                {
                                    overlay.DestroyOverlay(_hudOverlayHandle);
                                    _hudOverlayHandle = 0;
                                }

                                if (_hmdOverlayActive)
                                {
                                    var err = ProcessOverlay2(overlay, ref _hmdOverlayHandle, ref overlayVisible2,
                                        dashboardVisible);
                                    if (err != EVROverlayError.None &&
                                        _hmdOverlayHandle != 0)
                                    {
                                        overlay.DestroyOverlay(_hmdOverlayHandle);
                                        _hmdOverlayHandle = 0;
                                        logger.Error(err);
                                    }
                                }
                                else if (_hmdOverlayHandle != 0)
                                {
                                    overlay.DestroyOverlay(_hmdOverlayHandle);
                                    _hmdOverlayHandle = 0;
                                }
                            }
                        }
                    }
                    else if (active)
                    {
                        active = false;
                        IsHmdAfk = false;
                        OpenVR.Shutdown();
                        ForgetOverlays();
                        dashboardHandle = 0;
                        overlayVisible1 = false;
                        overlayVisible2 = false;
                        overlayIndex = OpenVR.k_unTrackedDeviceIndexInvalid;
                    }
                }
                catch (Exception ex)
                {
                    // one bad round (SteamVR closing, the graphics driver restarting) must not take the whole overlay down
                    if (DateTime.UtcNow >= nextErrorLog)
                    {
                        nextErrorLog = DateTime.UtcNow.AddSeconds(10);
                        logger.Error(ex, "VR overlay round failed");
                    }
                }
            }

            _sharedOverlay?.Dispose();
            _sharedOverlay = null;

            _device.Dispose();
            _adapter.Dispose();
            _factory.Dispose();
            _sharedTexture.Dispose();
            _sharedTexture = default;
            _deviceContext.Dispose();
            _multithread.Dispose();
            _dxgi?.Dispose();
            _d3d11?.Dispose();
        }

        /// <summary>The connection to SteamVR is gone, and every overlay with it: start from nothing on the next one.</summary>
        private void ForgetOverlays()
        {
            _wristOverlayHandle = 0;
            _hmdOverlayHandle = 0;
            _hudOverlayHandle = 0;
            _hudOverlayVisible = false;
            _watchHandle = 0;
            _watchVisible = false;
            _watchAlpha = 0f;
            _watchAlphaSent = -1f;
            _menuTopHandle = 0;
            _menuTopVisible = false;
            _watchTopHandle = 0;
            _watchTopVisible = false;
            _wristPinned = false;
            _wristClosing = false;
            _dashboardVisibleNow = false;
            _pointerScaled.Clear();
            Array.Clear(_buttonDown);

            _deviceListLock.EnterWriteLock();
            try
            {
                _deviceList.Clear();
            }
            finally
            {
                _deviceListLock.ExitWriteLock();
            }
        }

        // Called from the connection to Neon, so it only notes what is wanted: the overlay thread owns the overlays
        public override void SetActive(bool active, bool hmdOverlay, bool wristOverlay, bool menuButton, int overlayHand)
        {
            _active = active;
            _hmdOverlayActive = hmdOverlay;
            _wristOverlayActive = wristOverlay;
            _menuButton = menuButton;
            // bits 0-1 hand, bit 2 toggle, bit 3 interactive wrist, bit 4 requests HUD
            _overlayHand = overlayHand & 3;
            _wristToggle = (overlayHand & 4) != 0;
            _wristInteractive = (overlayHand & 8) != 0;
            _hudActive = (overlayHand & 16) != 0;
            _watchOn = (overlayHand & 32) == 0;
            _pointerMode = (overlayHand >> 6) & 3;
            _watchOnlyWhenLooking = (overlayHand & 256) != 0;
            _menuOff = (overlayHand & 512) != 0;
            if (!_wristToggle || _menuOff)
                _wristPinned = false;
        }

        public override bool IsActive()
        {
            return _active;
        }

        public override void Refresh()
        {
            _sharedOverlay.Reload();
        }

        public override string[][] GetDevices()
        {
            _deviceListLock.EnterReadLock();
            try
            {
                return _deviceList.ToArray();
            }
            finally
            {
                _deviceListLock.ExitReadLock();
            }
        }

        /// <summary>0..1 as whole percent. Rounded, because the page cuts the decimals off and 0.29 * 100 is 28.999998.</summary>
        private static string BatteryText(float level) =>
            ((int)Math.Round(level * 100f)).ToString(System.Globalization.CultureInfo.InvariantCulture);

        private void UpdateDevices(CVRSystem system, ref uint overlayIndex)
        {
            // filled on the side and swapped in at the end, so the page never reads a list that is only half there
            var found = new List<string[]>();
            var sb = new StringBuilder(256);
            var state = new VRControllerState_t();
            var poses = new TrackedDevicePose_t[OpenVR.k_unMaxTrackedDeviceCount];
            system.GetDeviceToAbsoluteTrackingPose(ETrackingUniverseOrigin.TrackingUniverseStanding, 0, poses);
            for (var i = 0u; i < OpenVR.k_unMaxTrackedDeviceCount; ++i)
            {
                var devClass = system.GetTrackedDeviceClass(i);
                switch (devClass)
                {
                    case ETrackedDeviceClass.HMD:
                        var success = system.GetControllerState(i, ref state, (uint)Marshal.SizeOf(state));
                        // this fails while the SteamVR dashboard is open: keep the last state then (the battery still reads fine)
                        var prox = state.ulButtonPressed & (1UL << ((int)EVRButtonId.k_EButton_ProximitySensor));
                        var isHmdAfk = success ? prox == 0 : IsHmdAfk;
                        if (isHmdAfk != IsHmdAfk)
                        {
                            IsHmdAfk = isHmdAfk;
                            var message = new OverlayMessage
                            {
                                Type = OverlayMessageType.IsHmdAfk,
                                Data = IsHmdAfk.ToString()
                            };
                            OverlayClient.SendMessage(message);
                        }

                        var headsetErr = ETrackedPropertyError.TrackedProp_Success;
                        var headsetBatteryPercentage = system.GetFloatTrackedDeviceProperty(i, ETrackedDeviceProperty.Prop_DeviceBatteryPercentage_Float, ref headsetErr);
                        if (headsetErr != ETrackedPropertyError.TrackedProp_Success)
                        {
                            // Headset has no battery, skip displaying it
                            break;
                        }

                        var headset = new[]
                        {
                            "headset",
                            system.IsTrackedDeviceConnected(i)
                                ? "connected"
                                : "disconnected",
                            // Currently neither VD or SteamLink report charging state
                            "discharging",
                            BatteryText(headsetBatteryPercentage),
                            poses[i].eTrackingResult.ToString()
                        };
                        found.Add(headset);

                        break;
                    case ETrackedDeviceClass.Controller:
                    case ETrackedDeviceClass.GenericTracker:
                    case ETrackedDeviceClass.TrackingReference:
                        {
                            var err = ETrackedPropertyError.TrackedProp_Success;
                            var hasBattery = true;
                            var batteryPercentage = system.GetFloatTrackedDeviceProperty(i, ETrackedDeviceProperty.Prop_DeviceBatteryPercentage_Float, ref err);
                            if (err != ETrackedPropertyError.TrackedProp_Success)
                            {
                                batteryPercentage = 1f;
                                hasBattery = false;
                            }

                            err = ETrackedPropertyError.TrackedProp_Success;
                            var isCharging = system.GetBoolTrackedDeviceProperty(i, ETrackedDeviceProperty.Prop_DeviceIsCharging_Bool, ref err);
                            if (err != ETrackedPropertyError.TrackedProp_Success)
                            {
                                isCharging = false;
                            }

                            sb.Clear();
                            system.GetStringTrackedDeviceProperty(i, ETrackedDeviceProperty.Prop_TrackingSystemName_String, sb, (uint)sb.Capacity, ref err);
                            var isOculus = sb.ToString().IndexOf("oculus", StringComparison.OrdinalIgnoreCase) >= 0;
                            // Oculus : B/Y, Bit 1, Mask 2
                            // Oculus : A/X, Bit 7, Mask 128
                            // Vive : Menu, Bit 1, Mask 2,
                            // Vive : Grip, Bit 2, Mask 4
                            var role = system.GetControllerRoleForTrackedDeviceIndex(i);
                            if (role == ETrackedControllerRole.LeftHand || role == ETrackedControllerRole.RightHand)
                            {
                                var gotState = system.GetControllerState(i, ref state, (uint)Marshal.SizeOf(state));
                                var pressed = gotState ? state.ulButtonPressed : 0UL;

                                if (_overlayHand == 0 ||
                                    (_overlayHand == 1 && role == ETrackedControllerRole.LeftHand) ||
                                    (_overlayHand == 2 && role == ETrackedControllerRole.RightHand))
                                {
                                    // with the Y menu on, the watch button is the A/X or grip one
                                    var watchMask = _wristToggle ? 0UL : (_menuButton ? 2UL : isOculus ? 128UL : 4UL);
                                    if ((pressed & watchMask) != 0)
                                    {
                                        _nextOverlayUpdate = DateTime.MinValue;
                                        if (role == ETrackedControllerRole.LeftHand)
                                        {
                                            Array.Copy(_translationLeft, _translation, 3);
                                            Array.Copy(_rotationLeft, _rotation, 3);
                                        }
                                        else
                                        {
                                            Array.Copy(_translationRight, _translation, 3);
                                            Array.Copy(_rotationRight, _rotation, 3);
                                        }

                                        overlayIndex = i;
                                    }
                                }
                            }

                            var type = string.Empty;
                            var trackerRole = string.Empty;
                            if (devClass == ETrackedDeviceClass.Controller)
                            {
                                if (role == ETrackedControllerRole.LeftHand)
                                {
                                    type = "leftController";
                                }
                                else if (role == ETrackedControllerRole.RightHand)
                                {
                                    type = "rightController";
                                }
                                else
                                {
                                    type = "controller";
                                    // a tracker can be set to act as a controller: its type string still says what it is
                                    sb.Clear();
                                    system.GetStringTrackedDeviceProperty(i, ETrackedDeviceProperty.Prop_ControllerType_String, sb, (uint)sb.Capacity, ref err);
                                    trackerRole = err == ETrackedPropertyError.TrackedProp_Success ? sb.ToString() : "";
                                }
                            }
                            else if (devClass == ETrackedDeviceClass.GenericTracker)
                            {
                                type = "tracker";
                                // the role SteamVR gave it (waist, left_foot ...), so the wrist can name it
                                sb.Clear();
                                system.GetStringTrackedDeviceProperty(i, ETrackedDeviceProperty.Prop_ControllerType_String, sb, (uint)sb.Capacity, ref err);
                                trackerRole = err == ETrackedPropertyError.TrackedProp_Success ? sb.ToString() : "";
                            }
                            else if (devClass == ETrackedDeviceClass.TrackingReference)
                            {
                                type = "base";
                            }

                            var item = new[]
                            {
                            type,
                            system.IsTrackedDeviceConnected(i)
                                ? "connected"
                                : "disconnected",
                            isCharging
                                ? "charging"
                                : "discharging",
                            BatteryText(batteryPercentage),
                            poses[i].eTrackingResult.ToString(),
                            trackerRole,
                            hasBattery ? "battery" : "nobattery"
                        };
                            found.Add(item);

                            break;
                        }
                }
            }

            _deviceListLock.EnterWriteLock();
            try
            {
                _deviceList.Clear();
                _deviceList.AddRange(found);
            }
            finally
            {
                _deviceListLock.ExitWriteLock();
            }
        }

        internal EVROverlayError ProcessDashboard(CVROverlay overlay, ref ulong dashboardHandle, bool dashboardVisible)
        {
            var err = EVROverlayError.None;

            if (dashboardHandle == 0)
            {
                err = overlay.FindOverlay("neon.dashboard", ref dashboardHandle);
                if (err != EVROverlayError.None)
                {
                    if (err != EVROverlayError.UnknownOverlay)
                    {
                        return err;
                    }

                    ulong thumbnailHandle = 0;
                    err = overlay.CreateDashboardOverlay("neon.dashboard", "Neon", ref dashboardHandle, ref thumbnailHandle);
                    if (err != EVROverlayError.None)
                    {
                        return err;
                    }

                    var iconPath = Path.Join(Program.BaseDirectory, "Neon.png");
                    if (File.Exists(iconPath))
                    {
                        overlay.SetOverlayFromFile(thumbnailHandle, iconPath);
                    }

                    err = overlay.SetOverlayWidthInMeters(dashboardHandle, 1.6f);
                    if (err != EVROverlayError.None)
                    {
                        return err;
                    }

                    err = overlay.SetOverlayInputMethod(dashboardHandle, VROverlayInputMethod.Mouse);
                    if (err != EVROverlayError.None)
                    {
                        return err;
                    }

                    // a slight bend toward you, so the panel reads as a curved screen instead of a flat card
                    overlay.SetOverlayCurvature(dashboardHandle, 0.12f);
                }
            }

            // OpenVR reports pointer positions over the WHOLE texture (not just the part we show),
            // so the scale is the full texture size and the page position is used as is.
            // the pointer covers the panel itself (the quad), which sits right of the wrist column on the page
            PumpMouse(overlay, dashboardHandle, DASH_SIZE, DASH_SIZE, COLUMN_WIDTH, 0);

            if (dashboardVisible)
            {
                unsafe
                {
                    var texture = new Texture_t
                    {
                        handle = (IntPtr)_sharedTexture.Handle
                    };
                    var bounds = new VRTextureBounds_t
                    {
                        uMin = (float)COLUMN_WIDTH / TOTAL_WIDTH,
                        uMax = 1f,
                        vMin = 0f,
                        vMax = (float)DASH_SIZE / TOTAL_HEIGHT
                    };
                    overlay.SetOverlayTextureBounds(dashboardHandle, ref bounds);
                    err = overlay.SetOverlayTexture(dashboardHandle, ref texture);
                    if (err != EVROverlayError.None)
                    {
                        return err;
                    }
                }
            }

            return err;
        }

        private bool _wristClosing;
        private string _wristFaceSent = "";
        private DateTime _nextFaceSend = DateTime.MinValue;
        private DateTime _wristClosingUntil = DateTime.MinValue;

        internal EVROverlayError ProcessOverlay1(CVROverlay overlay, ref ulong overlayHandle, ref bool overlayVisible, bool dashboardVisible, uint overlayIndex)
        {
            var err = EVROverlayError.None;

            if (overlayHandle == 0)
            {
                err = overlay.FindOverlay("neon.wrist", ref overlayHandle);
                if (err != EVROverlayError.None)
                {
                    if (err != EVROverlayError.UnknownOverlay)
                    {
                        return err;
                    }

                    overlayVisible = false;
                    err = overlay.CreateOverlay("neon.wrist", "Neon wrist", ref overlayHandle);
                    if (err != EVROverlayError.None)
                    {
                        return err;
                    }

                    err = overlay.SetOverlayAlpha(overlayHandle, 0.9f);
                    if (err != EVROverlayError.None)
                    {
                        return err;
                    }

                    err = overlay.SetOverlayWidthInMeters(overlayHandle, 1f);
                    if (err != EVROverlayError.None)
                    {
                        return err;
                    }

                    err = overlay.SetOverlayInputMethod(overlayHandle, VROverlayInputMethod.None);
                    if (err != EVROverlayError.None)
                    {
                        return err;
                    }
                }
            }

            // Neon: the wrist takes the laser pointer when it is set to be interactive
            var interactNow = _wristInteractive && (!_wristToggle || (_wristPinned && !dashboardVisible));
            overlay.SetOverlayInputMethod(overlayHandle, interactNow ? VROverlayInputMethod.Mouse : VROverlayInputMethod.None);
            // without this flag SteamVR only lets the laser hit world overlays while its dashboard is open
            overlay.SetOverlayFlag(overlayHandle, VROverlayFlags.MakeOverlaysInteractiveIfVisible, interactNow && PointerOnWrist(overlay, overlayHandle));
            if (interactNow)
            {
                // the pointer covers the wrist square itself (the quad), which sits at the page's upper left corner
                PumpMouse(overlay, overlayHandle, WRIST_SIZE, WRIST_SIZE, 0, 0);
                if (_pointerActive)
                {
                    _pointerActive = false;
                    _wristLastActivity = DateTime.UtcNow;
                }
            }

            // the menu never stays up for good: it closes itself after a while without any use
            if (_wristToggle && _wristPinned && (DateTime.UtcNow - _wristLastActivity).TotalSeconds > 30)
            {
                _wristPinned = false;
            }

            if (overlayIndex != OpenVR.k_unTrackedDeviceIndexInvalid)
            {
                // http://www.opengl-tutorial.org/beginners-tutorials/tutorial-3-matrices
                // Scaling-Rotation-Translation
                var m = Matrix4x4.CreateScale(_wristToggle ? 0.2f : 0.25f);
                m *= Matrix4x4.CreateRotationX(_rotation[0]);
                m *= Matrix4x4.CreateRotationY(_rotation[1]);
                m *= Matrix4x4.CreateRotationZ(_rotation[2]);
                m *= Matrix4x4.CreateTranslation(new Vector3(_translation[0], _translation[1], _translation[2]));
                var hm34 = new HmdMatrix34_t
                {
                    m0 = m.M11,
                    m1 = m.M21,
                    m2 = m.M31,
                    m3 = m.M41,
                    m4 = m.M12,
                    m5 = m.M22,
                    m6 = m.M32,
                    m7 = m.M42,
                    m8 = m.M13,
                    m9 = m.M23,
                    m10 = m.M33,
                    m11 = m.M43
                };
                err = overlay.SetOverlayTransformTrackedDeviceRelative(overlayHandle, overlayIndex, ref hm34);
                if (err != EVROverlayError.None)
                {
                    return err;
                }
            }

            // Neon: tell the page whether to show the watch or the menu
            var face = _wristToggle ? "menu" : "watch";
            var faceNow = DateTime.UtcNow;
            if (face != _wristFaceSent || faceNow >= _nextFaceSend)
            {
                _wristFaceSent = face;
                _nextFaceSend = faceNow.AddSeconds(2);
                ExecuteVrOverlayFunction("wristFace", "\"" + face + "\"");
                ExecuteVrOverlayFunction("wristDual", _wristToggle ? "true" : "false");
            }

            // Neon: when the wrist should go away it first plays its closing animation, then hides
            var now = DateTime.UtcNow;
            var wantWrist = _wristToggle ? (!dashboardVisible && _wristPinned) : (!dashboardVisible && now.CompareTo(_nextOverlayUpdate) <= 0);
            var animateClose = !wantWrist && overlayVisible && !dashboardVisible;
            if (animateClose && !_wristClosing)
            {
                _wristClosing = true;
                _wristClosingUntil = now.AddMilliseconds(700);
                ExecuteVrOverlayFunction("wristClosing", "{}");
            }

            if (wantWrist || (animateClose && now < _wristClosingUntil))
            {
                if (wantWrist && _wristClosing)
                {
                    // asked for again while closing: open it back up
                    _wristClosing = false;
                    ExecuteVrOverlayFunction("wristShown", "{}");
                }

                unsafe
                {
                    var texture = new Texture_t
                    {
                        handle = (IntPtr)_sharedTexture.Handle
                    };
                    err = overlay.SetOverlayTexture(overlayHandle, ref texture);
                }

                // every overlay is cut a few texels inside its slot (SLOT_INSET), so the edge of the next slot never bleeds in as a line
                var bounds = new VRTextureBounds_t
                {
                    uMin = SLOT_INSET / TOTAL_WIDTH,
                    uMax = ((COLUMN_WIDTH / 2) - SLOT_INSET) / (float)TOTAL_WIDTH,
                    vMin = SLOT_INSET / TOTAL_HEIGHT,
                    vMax = (WRIST_SIZE - SLOT_INSET) / (float)TOTAL_HEIGHT
                };
                overlay.SetOverlayTextureBounds(overlayHandle, ref bounds);

                if (!overlayVisible)
                {
                    err = overlay.ShowOverlay(overlayHandle);
                    overlayVisible = true;
                    // Neon: play the wrist opening animation
                    ExecuteVrOverlayFunction("wristShown", "{}");
                }
            }
            else if (overlayVisible)
            {
                err = overlay.HideOverlay(overlayHandle);
                if (err != EVROverlayError.None)
                {
                    return err;
                }

                overlayVisible = false;
                _wristClosing = false;
                // Neon: reset to the first frame so the next opening starts clean
                ExecuteVrOverlayFunction("wristHidden", "{}");
            }

            if (_wristToggle)
            {
                // the buttons float a little in front of the menu: a second overlay at the same spot, lifted towards you
                var showTop = overlayVisible && overlayIndex != OpenVR.k_unTrackedDeviceIndexInvalid && wantWrist;
                PlaceLayer(overlay, ref _menuTopHandle, "neon.menu.top", ref _menuTopVisible, showTop, overlayIndex, 0.2f,
                    _rotation, _translation, LAYER_LIFT_MENU * _menuSign, 1536, 1024, false);
            }

            return err;
        }

        /// <summary>Closes the wrist menu (the close button on the menu itself).</summary>
        public void CloseWrist()
        {
            _wristPinned = false;
        }

        private void ToggleWristPin(uint index)
        {
            // the button can arrive as an event and as polled state: count one press once
            var now = DateTime.UtcNow;
            if ((now - _lastPinToggle).TotalMilliseconds < 350)
                return;
            _lastPinToggle = now;
            if (_wristPinned && _wristPinnedIndex == index)
            {
                _wristPinned = false;
            }
            else
            {
                _wristPinned = true;
                _wristPinnedIndex = index;
                _wristLastActivity = DateTime.UtcNow;
                _nextOverlayUpdate = DateTime.MinValue;
            }

            logger.Info("VR wrist menu {0}", _wristPinned ? "opened" : "closed");
        }

        /// <summary>One flat layer of the wrist: an overlay on a controller that shows one 512 x 512 slot of the shared page, moved along its own normal.</summary>
        private void PlaceLayer(CVROverlay overlay, ref ulong handle, string name, ref bool visible, bool show, uint device,
            float scale, float[] rot, float[] trans, float lift, int slotX, int slotY, bool interactive)
        {
            if (handle == 0)
            {
                if (!show)
                    return;
                var e = overlay.FindOverlay(name, ref handle);
                if (e != EVROverlayError.None)
                {
                    if (e != EVROverlayError.UnknownOverlay)
                        return;
                    visible = false;
                    if (overlay.CreateOverlay(name, name, ref handle) != EVROverlayError.None)
                    {
                        handle = 0;
                        return;
                    }

                    overlay.SetOverlayWidthInMeters(handle, 1f);
                    overlay.SetOverlayAlpha(handle, 1f);
                    var b = new VRTextureBounds_t
                    {
                        uMin = (slotX + SLOT_INSET) / (float)TOTAL_WIDTH,
                        uMax = (slotX + 512 - SLOT_INSET) / (float)TOTAL_WIDTH,
                        vMin = (slotY + SLOT_INSET) / (float)TOTAL_HEIGHT,
                        vMax = (slotY + 512 - SLOT_INSET) / (float)TOTAL_HEIGHT
                    };
                    overlay.SetOverlayTextureBounds(handle, ref b);
                }
            }

            if (!show || device == OpenVR.k_unTrackedDeviceIndexInvalid)
            {
                if (visible)
                {
                    overlay.SetOverlayInputMethod(handle, VROverlayInputMethod.None);
                    overlay.SetOverlayFlag(handle, VROverlayFlags.MakeOverlaysInteractiveIfVisible, false);
                    overlay.HideOverlay(handle);
                    visible = false;
                }

                return;
            }

            var rm = Matrix4x4.CreateRotationX(rot[0]) * Matrix4x4.CreateRotationY(rot[1]) * Matrix4x4.CreateRotationZ(rot[2]);
            var n = Vector3.TransformNormal(Vector3.UnitZ, rm);
            var m = Matrix4x4.CreateScale(scale) * rm;
            m *= Matrix4x4.CreateTranslation(trans[0] + n.X * lift, trans[1] + n.Y * lift, trans[2] + n.Z * lift);
            var hm34 = new HmdMatrix34_t
            {
                m0 = m.M11, m1 = m.M21, m2 = m.M31, m3 = m.M41,
                m4 = m.M12, m5 = m.M22, m6 = m.M32, m7 = m.M42,
                m8 = m.M13, m9 = m.M23, m10 = m.M33, m11 = m.M43
            };
            overlay.SetOverlayTransformTrackedDeviceRelative(handle, device, ref hm34);
            overlay.SetOverlayInputMethod(handle, interactive ? VROverlayInputMethod.Mouse : VROverlayInputMethod.None);
            overlay.SetOverlayFlag(handle, VROverlayFlags.MakeOverlaysInteractiveIfVisible, interactive);
            unsafe
            {
                var texture = new Texture_t { handle = (IntPtr)_sharedTexture.Handle };
                overlay.SetOverlayTexture(handle, ref texture);
            }

            if (!visible)
            {
                overlay.ShowOverlay(handle);
                visible = true;
            }
        }

        /// <summary>
        /// True while one of the controllers points at the wrist menu (and for a moment after). The interactive flag
        /// makes SteamVR hand the controller buttons to the overlay, so it is only switched on while you aim at the
        /// menu - otherwise the game would stay locked out for as long as the menu is open.
        /// </summary>
        private bool PointerOnWrist(CVROverlay overlay, ulong handle)
        {
            if (!_wristToggle)
                return true;
            var now = DateTime.UtcNow;
            var system = OpenVR.System;
            if (system != null && handle != 0)
            {
                var poses = new TrackedDevicePose_t[OpenVR.k_unMaxTrackedDeviceCount];
                system.GetDeviceToAbsoluteTrackingPose(ETrackingUniverseOrigin.TrackingUniverseStanding, 0, poses);
                foreach (var role in new[] { ETrackedControllerRole.RightHand, ETrackedControllerRole.LeftHand })
                {
                    var idx = system.GetTrackedDeviceIndexForControllerRole(role);
                    if (idx == OpenVR.k_unTrackedDeviceIndexInvalid || !poses[idx].bPoseIsValid)
                        continue;
                    var d = poses[idx].mDeviceToAbsoluteTracking;
                    var prm = new VROverlayIntersectionParams_t
                    {
                        eOrigin = ETrackingUniverseOrigin.TrackingUniverseStanding,
                        vSource = new HmdVector3_t { v0 = d.m3, v1 = d.m7, v2 = d.m11 },
                        vDirection = new HmdVector3_t { v0 = -d.m2, v1 = -d.m6, v2 = -d.m10 }
                    };
                    var res = new VROverlayIntersectionResults_t();
                    if (overlay.ComputeOverlayIntersection(handle, ref prm, ref res) || RayNearMenu(overlay, handle, poses, prm))
                    {
                        _pointerHoldUntil = now.AddMilliseconds(700);
                        break;
                    }
                }
            }

            return now < _pointerHoldUntil;
        }

        /// <summary>
        /// Generous aiming: the menu counts as aimed at when the ray passes within about 30 cm of its centre, however far
        /// away you stand, so you do not have to hold the controller right up to it. The laser still has to touch the menu to click.
        /// </summary>
        private bool RayNearMenu(CVROverlay overlay, ulong handle, TrackedDevicePose_t[] poses, VROverlayIntersectionParams_t ray)
        {
            try
            {
                uint device = 0;
                var rel = new HmdMatrix34_t();
                if (overlay.GetOverlayTransformTrackedDeviceRelative(handle, ref device, ref rel) != EVROverlayError.None
                    || device >= poses.Length || !poses[device].bPoseIsValid)
                    return false;
                var p = poses[device].mDeviceToAbsoluteTracking;
                var cx = p.m0 * rel.m3 + p.m1 * rel.m7 + p.m2 * rel.m11 + p.m3;
                var cy = p.m4 * rel.m3 + p.m5 * rel.m7 + p.m6 * rel.m11 + p.m7;
                var cz = p.m8 * rel.m3 + p.m9 * rel.m7 + p.m10 * rel.m11 + p.m11;
                var dx = cx - ray.vSource.v0;
                var dy = cy - ray.vSource.v1;
                var dz = cz - ray.vSource.v2;
                var len = Math.Sqrt(ray.vDirection.v0 * ray.vDirection.v0 + ray.vDirection.v1 * ray.vDirection.v1 + ray.vDirection.v2 * ray.vDirection.v2);
                if (len < 1e-6)
                    return false;
                var ux = ray.vDirection.v0 / len;
                var uy = ray.vDirection.v1 / len;
                var uz = ray.vDirection.v2 / len;
                var along = dx * ux + dy * uy + dz * uz;
                if (along < 0.02 || along > 4)
                    return false;
                var cxp = dy * uz - dz * uy;
                var cyp = dz * ux - dx * uz;
                var czp = dx * uy - dy * ux;
                return Math.Sqrt(cxp * cxp + cyp * cyp + czp * czp) < 0.30;
            }
            catch
            {
                return false;
            }
        }

        /// <summary>+1 when the front of a wrist overlay faces you, -1 when it faces away, so the lifted layer always comes towards your eyes.</summary>
        private float LiftSign(CVRSystem system, uint device, float[] rot, float previous)
        {
            if (device == OpenVR.k_unTrackedDeviceIndexInvalid)
                return previous;
            var poses = new TrackedDevicePose_t[OpenVR.k_unMaxTrackedDeviceCount];
            system.GetDeviceToAbsoluteTrackingPose(ETrackingUniverseOrigin.TrackingUniverseStanding, 0, poses);
            if (!poses[device].bPoseIsValid || !poses[0].bPoseIsValid)
                return previous;
            var d = poses[device].mDeviceToAbsoluteTracking;
            var h = poses[0].mDeviceToAbsoluteTracking;
            var rm = Matrix4x4.CreateRotationX(rot[0]) * Matrix4x4.CreateRotationY(rot[1]) * Matrix4x4.CreateRotationZ(rot[2]);
            var nd = Vector3.TransformNormal(Vector3.UnitZ, rm);
            var nw = new Vector3(d.m0 * nd.X + d.m1 * nd.Y + d.m2 * nd.Z,
                d.m4 * nd.X + d.m5 * nd.Y + d.m6 * nd.Z,
                d.m8 * nd.X + d.m9 * nd.Y + d.m10 * nd.Z);
            var toHmd = new Vector3(h.m3 - d.m3, h.m7 - d.m7, h.m11 - d.m11);
            var dot = Vector3.Dot(nw, toHmd);
            if (Math.Abs(dot) < 0.02f)
                return previous;
            return dot >= 0f ? 1f : -1f;
        }

        /// <summary>
        /// True while you look at a wrist: the watch is close to the middle of your view, within arm's reach and turned
        /// towards your eyes. The limits are wider once it is showing, so it does not flicker at the edge.
        /// </summary>
        private static bool LookingAt(uint device, float[] rot, float[] trans, bool already)
        {
            var system = OpenVR.System;
            if (system == null)
                return true;
            var poses = new TrackedDevicePose_t[OpenVR.k_unMaxTrackedDeviceCount];
            system.GetDeviceToAbsoluteTrackingPose(ETrackingUniverseOrigin.TrackingUniverseStanding, 0, poses);
            if (device >= poses.Length || !poses[device].bPoseIsValid || !poses[0].bPoseIsValid)
                return already;
            var d = poses[device].mDeviceToAbsoluteTracking;
            var h = poses[0].mDeviceToAbsoluteTracking;
            var watch = new Vector3(
                d.m0 * trans[0] + d.m1 * trans[1] + d.m2 * trans[2] + d.m3,
                d.m4 * trans[0] + d.m5 * trans[1] + d.m6 * trans[2] + d.m7,
                d.m8 * trans[0] + d.m9 * trans[1] + d.m10 * trans[2] + d.m11);
            var to = watch - new Vector3(h.m3, h.m7, h.m11);
            var distance = to.Length();
            if (distance < 0.05f)
                return already;
            to /= distance;
            var forward = new Vector3(-h.m2, -h.m6, -h.m10);
            var rm = Matrix4x4.CreateRotationX(rot[0]) * Matrix4x4.CreateRotationY(rot[1]) * Matrix4x4.CreateRotationZ(rot[2]);
            var nd = Vector3.TransformNormal(Vector3.UnitZ, rm);
            var normal = new Vector3(
                d.m0 * nd.X + d.m1 * nd.Y + d.m2 * nd.Z,
                d.m4 * nd.X + d.m5 * nd.Y + d.m6 * nd.Z,
                d.m8 * nd.X + d.m9 * nd.Y + d.m10 * nd.Z);
            // 0.84 is about 33 degrees off the middle of the view, 0.77 about 40
            var inView = Vector3.Dot(forward, to) > (already ? 0.77f : 0.84f);
            var facing = Math.Abs(Vector3.Dot(normal, to)) > (already ? 0.25f : 0.4f);
            return inView && facing && distance < (already ? 1.0f : 0.85f);
        }

        /// <summary>The small watch on the right wrist (its own part of the page, bottom right).</summary>
        private EVROverlayError ProcessWatch(CVROverlay overlay, bool dashboardVisible, uint rightIndex)
        {
            var err = EVROverlayError.None;
            if (_watchHandle == 0)
            {
                err = overlay.FindOverlay("neon.watch", ref _watchHandle);
                if (err != EVROverlayError.None)
                {
                    if (err != EVROverlayError.UnknownOverlay)
                        return err;
                    _watchVisible = false;
                    err = overlay.CreateOverlay("neon.watch", "neon.watch", ref _watchHandle);
                    if (err != EVROverlayError.None)
                        return err;
                    overlay.SetOverlayAlpha(_watchHandle, 0.95f);
                    overlay.SetOverlayWidthInMeters(_watchHandle, 1f);
                    overlay.SetOverlayInputMethod(_watchHandle, VROverlayInputMethod.None);
                    var b = new VRTextureBounds_t
                    {
                        uMin = (1024f + SLOT_INSET) / TOTAL_WIDTH,
                        uMax = (1536f - SLOT_INSET) / TOTAL_WIDTH,
                        vMin = (1024f + SLOT_INSET) / TOTAL_HEIGHT,
                        vMax = (1536f - SLOT_INSET) / TOTAL_HEIGHT
                    };
                    overlay.SetOverlayTextureBounds(_watchHandle, ref b);
                }
            }

            var show = !dashboardVisible && rightIndex != OpenVR.k_unTrackedDeviceIndexInvalid;
            if (show && _watchOnlyWhenLooking)
            {
                var now = DateTime.UtcNow;
                if (LookingAt(rightIndex, _rotationRight, _translationRight, _watchLookedAt))
                    _watchLookUntil = now.AddMilliseconds(250);
                _watchLookedAt = now < _watchLookUntil;
                // fades in within about a tenth of a second and out a little slower
                _watchAlpha = Math.Clamp(_watchAlpha + (_watchLookedAt ? 0.34f : -0.16f), 0f, 1f);
                show = _watchAlpha > 0.01f;
            }
            else
            {
                // hidden for another reason (dashboard open, controller off): with "only when looking" it has to fade in again
                _watchAlpha = _watchOnlyWhenLooking ? 0f : 1f;
                _watchLookedAt = false;
                _watchLookUntil = DateTime.MinValue;
            }

            if (!show)
            {
                if (_watchVisible)
                {
                    overlay.HideOverlay(_watchHandle);
                    _watchVisible = false;
                }

                PlaceLayer(overlay, ref _watchTopHandle, "neon.watch.top", ref _watchTopVisible, false, rightIndex, 0.11f,
                    _rotationRight, _translationRight, 0f, 0, 1536, false);
                return err;
            }

            var m = Matrix4x4.CreateScale(0.11f);
            m *= Matrix4x4.CreateRotationX(_rotationRight[0]);
            m *= Matrix4x4.CreateRotationY(_rotationRight[1]);
            m *= Matrix4x4.CreateRotationZ(_rotationRight[2]);
            m *= Matrix4x4.CreateTranslation(_translationRight[0], _translationRight[1], _translationRight[2]);
            var hm34 = new HmdMatrix34_t
            {
                m0 = m.M11, m1 = m.M21, m2 = m.M31, m3 = m.M41,
                m4 = m.M12, m5 = m.M22, m6 = m.M32, m7 = m.M42,
                m8 = m.M13, m9 = m.M23, m10 = m.M33, m11 = m.M43
            };
            err = overlay.SetOverlayTransformTrackedDeviceRelative(_watchHandle, rightIndex, ref hm34);
            if (err != EVROverlayError.None)
                return err;
            unsafe
            {
                var texture = new Texture_t { handle = (IntPtr)_sharedTexture.Handle };
                err = overlay.SetOverlayTexture(_watchHandle, ref texture);
            }

            if (!_watchVisible)
            {
                err = overlay.ShowOverlay(_watchHandle);
                _watchVisible = true;
            }

            PlaceLayer(overlay, ref _watchTopHandle, "neon.watch.top", ref _watchTopVisible, true, rightIndex, 0.11f,
                _rotationRight, _translationRight, LAYER_LIFT_WATCH * _watchSign, 0, 1536, false);
            if (Math.Abs(_watchAlpha - _watchAlphaSent) > 0.001f)
            {
                overlay.SetOverlayAlpha(_watchHandle, 0.95f * _watchAlpha);
                if (_watchTopHandle != 0)
                    overlay.SetOverlayAlpha(_watchTopHandle, _watchAlpha);
                _watchAlphaSent = _watchAlpha;
            }
            return err;
        }

        /// <summary>Y (B/menu) on the left controller opens and closes the Neon menu on the wrist. Checked every loop, so short presses are not missed.</summary>
        private void PollWristToggle(CVRSystem system)
        {
            if (!_wristToggle || _menuOff)
                return;
            var left = system.GetTrackedDeviceIndexForControllerRole(ETrackedControllerRole.LeftHand);
            if (left == OpenVR.k_unTrackedDeviceIndexInvalid)
                return;
            var state = new VRControllerState_t();
            if (!system.GetControllerState(left, ref state, (uint)Marshal.SizeOf(state)))
                return;
            var menuDown = (state.ulButtonPressed & 2UL) != 0 || (_wristPinned && (state.ulButtonPressed & 128UL) != 0);
            if (menuDown && !_buttonDown[left])
            {
                ToggleWristPin(left);
            }

            _buttonDown[left] = menuDown;
        }

        private GripLink _gripLink;
        private bool _gripLinkFailed;

        /// <summary>Passes the grip of both hands to the space drag helper, which uses it when its own SteamVR binding stays silent.</summary>
        private void ShareGrips(CVRSystem system)
        {
            if (_gripLinkFailed)
                return;
            try
            {
                _gripLink ??= new GripLink();
                var left = ReadGrip(system, ETrackedControllerRole.LeftHand, out var leftDown);
                var right = ReadGrip(system, ETrackedControllerRole.RightHand, out var rightDown);
                _gripLink.Write(left || right, leftDown, rightDown);
            }
            catch (Exception ex)
            {
                _gripLinkFailed = true; // the helper still has its own binding
                logger.Error(ex, "Could not share the grip buttons with space drag");
            }
        }

        private static bool ReadGrip(CVRSystem system, ETrackedControllerRole role, out bool down)
        {
            down = false;
            var index = system.GetTrackedDeviceIndexForControllerRole(role);
            if (index == OpenVR.k_unTrackedDeviceIndexInvalid || !system.IsTrackedDeviceConnected(index))
                return false;
            var state = new VRControllerState_t();
            if (!system.GetControllerState(index, ref state, (uint)Marshal.SizeOf(state)))
                return false;
            down = (state.ulButtonPressed & (1UL << (int)EVRButtonId.k_EButton_Grip)) != 0;
            return true;
        }

        /// <summary>Laser pointer on an overlay -> mouse events for the shared page.</summary>
        private void PumpMouse(CVROverlay overlay, ulong handle, int scaleW = TOTAL_WIDTH, int scaleH = TOTAL_HEIGHT, int offX = 0, int offY = 0)
        {
            // scaleW/scaleH is the size of the area the pointer coordinates cover, offX/offY is where that area
            // starts on the shared page (upper left origin).
            var wholeTexture = _pointerMode >= 2;
            var mouseScale = wholeTexture
                ? new HmdVector2_t { v0 = TOTAL_WIDTH, v1 = TOTAL_HEIGHT }
                : new HmdVector2_t { v0 = scaleW, v1 = scaleH };
            overlay.SetOverlayMouseScale(handle, ref mouseScale);

            var e = new VREvent_t();
            var host = _sharedOverlay?.GetBrowserHost();
            while (overlay.PollNextOverlayEvent(handle, ref e, (uint)Marshal.SizeOf(e)))
            {
                if (host == null)
                    continue;

                var type = (EVREventType)e.eventType;
                _pointerActive = true;
                if (!_pointerLogged && type == EVREventType.VREvent_MouseButtonDown)
                {
                    _pointerLogged = true;
                    logger.Info("VR pointer click received at {0},{1} (scale {2}x{3})", e.data.mouse.x, e.data.mouse.y, scaleW, scaleH);
                }
                // OpenVR mouse origin is the lower left, the page origin is the upper left
                // some SteamVR overlays hand out 0..1 positions and ignore the mouse scale: until a value above 1 shows up,
                // a position inside 0..1 is treated as such a fraction and stretched over the area by hand
                var rawX = e.data.mouse.x;
                var rawY = e.data.mouse.y;
                if (rawX > 1.5f || rawY > 1.5f)
                {
                    _pointerScaled.Add(handle);
                }

                if (!_pointerScaled.Contains(handle) && rawX <= 1f && rawY <= 1f)
                {
                    rawX *= mouseScale.v0;
                    rawY *= mouseScale.v1;
                }

                int px, py;
                var lowerLeft = (_pointerMode & 1) == 0;
                if (wholeTexture)
                {
                    px = (int)rawX;
                    py = lowerLeft ? TOTAL_HEIGHT - (int)rawY : (int)rawY;
                }
                else
                {
                    px = offX + (int)rawX;
                    py = offY + (lowerLeft ? scaleH - (int)rawY : (int)rawY);
                }

                if (type == EVREventType.VREvent_MouseMove && _pointerMoveLogs < 8)
                {
                    _pointerMoveLogs++;
                    logger.Info("VR pointer mode {0}: raw {1},{2} (used {9},{10}, scale seen {11}) -> page {3},{4} (slot {5},{6} {7}x{8})", _pointerMode, e.data.mouse.x, e.data.mouse.y, px, py, offX, offY, scaleW, scaleH, rawX, rawY, _pointerScaled.Contains(handle));
                }
                var mouse = new MouseEvent(px, py, CefEventFlags.None);
                switch (type)
                {
                    case EVREventType.VREvent_MouseMove:
                        host.SendMouseMoveEvent(mouse, false);
                        break;
                    case EVREventType.VREvent_MouseButtonDown:
                        // the page has to have focus or it ignores the click
                        host.SetFocus(true);
                        host.SendMouseMoveEvent(mouse, false);
                        host.SendMouseClickEvent(mouse, MouseButtonType.Left, false, 1);
                        break;
                    case EVREventType.VREvent_MouseButtonUp:
                        host.SendMouseClickEvent(mouse, MouseButtonType.Left, true, 1);
                        break;
                }
            }
        }

        /// <summary>The game's frame rate from the SteamVR compositor, pushed to the wrist page about 4 times a second.</summary>
        private void PushFrameStats(CVRSystem system)
        {
            var now = DateTime.UtcNow;
            if (now < _nextFrameStats)
                return;
            _nextFrameStats = now.AddMilliseconds(100);
            var compositor = OpenVR.Compositor;
            if (compositor == null)
                return;
            try
            {
                var timings = new Compositor_FrameTiming[16];
                timings[0].m_nSize = (uint)Marshal.SizeOf(typeof(Compositor_FrameTiming));
                var count = (int)compositor.GetFrameTimings(timings);
                float interval = 0, gpu = 0;
                var used = 0;
                var dropped = 0u;
                for (var i = 0; i < count && i < timings.Length; i++)
                {
                    if (timings[i].m_flClientFrameIntervalMs <= 0.1f)
                        continue;
                    interval += timings[i].m_flClientFrameIntervalMs;
                    gpu += timings[i].m_flTotalRenderGpuMs;
                    dropped += timings[i].m_nNumDroppedFrames;
                    used++;
                }

                if (used == 0)
                    return;
                var fps = 1000f / (interval / used);
                var gpuMs = gpu / used;
                _fpsSmooth = _fpsSmooth <= 0f ? fps : _fpsSmooth * 0.7f + fps * 0.3f;
                _gpuMsSmooth = _gpuMsSmooth <= 0f ? gpuMs : _gpuMsSmooth * 0.7f + gpuMs * 0.3f;
                if (now < _nextFpsPush)
                    return;
                _nextFpsPush = now.AddMilliseconds(250);
                var err = ETrackedPropertyError.TrackedProp_Success;
                var hz = system.GetFloatTrackedDeviceProperty(OpenVR.k_unTrackedDeviceIndex_Hmd,
                    ETrackedDeviceProperty.Prop_DisplayFrequency_Float, ref err);
                if (err != ETrackedPropertyError.TrackedProp_Success)
                    hz = 0f;
                var json = string.Format(System.Globalization.CultureInfo.InvariantCulture,
                    "{{\"fps\":{0:0.0},\"ms\":{1:0.0},\"hz\":{2:0},\"drop\":{3}}}", _fpsSmooth, _gpuMsSmooth, hz, dropped);
                ExecuteVrOverlayFunction("fpsUpdate", json);
            }
            catch (Exception ex)
            {
                logger.Error(ex, "Frame stats failed");
            }
        }

        /// <summary>Neon: the friend request HUD, locked to your head in the upper left of the view.</summary>
        internal EVROverlayError ProcessHud(CVROverlay overlay, ref ulong overlayHandle, ref bool overlayVisible, bool dashboardVisible)
        {
            var err = EVROverlayError.None;

            if (overlayHandle == 0)
            {
                err = overlay.FindOverlay("neon.hud", ref overlayHandle);
                if (err != EVROverlayError.None)
                {
                    if (err != EVROverlayError.UnknownOverlay)
                    {
                        return err;
                    }

                    overlayVisible = false;
                    err = overlay.CreateOverlay("neon.hud", "Neon HUD", ref overlayHandle);
                    if (err != EVROverlayError.None)
                    {
                        return err;
                    }

                    err = overlay.SetOverlayWidthInMeters(overlayHandle, 0.34f);
                    if (err != EVROverlayError.None)
                    {
                        return err;
                    }

                    err = overlay.SetOverlayInputMethod(overlayHandle, VROverlayInputMethod.None);
                    if (err != EVROverlayError.None)
                    {
                        return err;
                    }

                    // up and to the left of the view, a metre out, turned a touch towards you
                    var m = Matrix4x4.CreateRotationY(0.28f);
                    m *= Matrix4x4.CreateTranslation(-0.36f, 0.2f, -1.0f);
                    var hm34 = new HmdMatrix34_t
                    {
                        m0 = m.M11,
                        m1 = m.M21,
                        m2 = m.M31,
                        m3 = m.M41,
                        m4 = m.M12,
                        m5 = m.M22,
                        m6 = m.M32,
                        m7 = m.M42,
                        m8 = m.M13,
                        m9 = m.M23,
                        m10 = m.M33,
                        m11 = m.M43
                    };
                    err = overlay.SetOverlayTransformTrackedDeviceRelative(overlayHandle, OpenVR.k_unTrackedDeviceIndex_Hmd, ref hm34);
                    if (err != EVROverlayError.None)
                    {
                        return err;
                    }
                }
            }

            if (!dashboardVisible)
            {
                unsafe
                {
                    var texture = new Texture_t
                    {
                        handle = (IntPtr)_sharedTexture.Handle
                    };
                    err = overlay.SetOverlayTexture(overlayHandle, ref texture);
                }

                // the HUD square sits next to the wrist at the top of the page. The cut-out is taken a little inside its slot
                // (HUD_INSET texels all round) so the edge of the neighbouring wrist menu and the page border never bleed in as a line.
                const float HUD_INSET = 10f;
                var bounds = new VRTextureBounds_t
                {
                    uMin = (512f + HUD_INSET) / TOTAL_WIDTH,
                    uMax = (1024f - HUD_INSET) / TOTAL_WIDTH,
                    vMin = HUD_INSET / TOTAL_HEIGHT,
                    vMax = (512f - HUD_INSET) / TOTAL_HEIGHT
                };
                overlay.SetOverlayTextureBounds(overlayHandle, ref bounds);

                if (!overlayVisible)
                {
                    err = overlay.ShowOverlay(overlayHandle);
                    overlayVisible = true;
                }
            }
            else if (overlayVisible)
            {
                err = overlay.HideOverlay(overlayHandle);
                if (err != EVROverlayError.None)
                {
                    return err;
                }

                overlayVisible = false;
            }

            return err;
        }

        internal EVROverlayError ProcessOverlay2(CVROverlay overlay, ref ulong overlayHandle, ref bool overlayVisible, bool dashboardVisible)
        {
            var err = EVROverlayError.None;

            if (overlayHandle == 0)
            {
                err = overlay.FindOverlay("neon.notifications", ref overlayHandle);
                if (err != EVROverlayError.None)
                {
                    if (err != EVROverlayError.UnknownOverlay)
                    {
                        return err;
                    }

                    overlayVisible = false;
                    err = overlay.CreateOverlay("neon.notifications", "Neon notifications", ref overlayHandle);
                    if (err != EVROverlayError.None)
                    {
                        return err;
                    }

                    err = overlay.SetOverlayAlpha(overlayHandle, 0.9f);
                    if (err != EVROverlayError.None)
                    {
                        return err;
                    }

                    err = overlay.SetOverlayWidthInMeters(overlayHandle, 1f);
                    if (err != EVROverlayError.None)
                    {
                        return err;
                    }

                    err = overlay.SetOverlayInputMethod(overlayHandle, VROverlayInputMethod.None);
                    if (err != EVROverlayError.None)
                    {
                        return err;
                    }

                    var m = Matrix4x4.CreateScale(1f);
                    m *= Matrix4x4.CreateTranslation(0, -0.3f, -1.5f);
                    var hm34 = new HmdMatrix34_t
                    {
                        m0 = m.M11,
                        m1 = m.M21,
                        m2 = m.M31,
                        m3 = m.M41,
                        m4 = m.M12,
                        m5 = m.M22,
                        m6 = m.M32,
                        m7 = m.M42,
                        m8 = m.M13,
                        m9 = m.M23,
                        m10 = m.M33,
                        m11 = m.M43
                    };
                    err = overlay.SetOverlayTransformTrackedDeviceRelative(overlayHandle, OpenVR.k_unTrackedDeviceIndex_Hmd, ref hm34);
                    if (err != EVROverlayError.None)
                    {
                        return err;
                    }
                }
            }

            if (!dashboardVisible)
            {
                unsafe
                {
                    var texture = new Texture_t
                    {
                        handle = (IntPtr)_sharedTexture.Handle
                    };
                    err = overlay.SetOverlayTexture(overlayHandle, ref texture);
                }

                // The in-game overlay (join notifications and the feed) is the tall block in the middle of the page. Its edges touch
                // other slots (the wrist menu and HUD above it, the dashboard to its right, the watch pop-out below it), and
                // the headset's texture filtering pulls a line of those neighbours into the picture. So the cut-out is taken a
                // few texels inside the block, on every side.
                const float HMD_INSET = 8f;
                var bounds = new VRTextureBounds_t
                {
                    uMin = HMD_INSET / TOTAL_WIDTH,
                    uMax = (COLUMN_WIDTH - HMD_INSET) / (float)TOTAL_WIDTH,
                    vMin = (WRIST_SIZE + HMD_INSET) / (float)TOTAL_HEIGHT,
                    vMax = (WRIST_SIZE + HMD_HEIGHT - HMD_INSET) / (float)TOTAL_HEIGHT
                };
                overlay.SetOverlayTextureBounds(overlayHandle, ref bounds);

                if (!overlayVisible)
                {
                    err = overlay.ShowOverlay(overlayHandle);
                    overlayVisible = true;
                }
            }
            else if (overlayVisible)
            {
                err = overlay.HideOverlay(overlayHandle);
                if (err != EVROverlayError.None)
                {
                    return err;
                }

                overlayVisible = false;
            }

            return err;
        }

        public override ConcurrentQueue<KeyValuePair<string, string>> GetExecuteVrOverlayFunctionQueue()
        {
            throw new NotImplementedException();
        }

        public override void ExecuteVrOverlayFunction(string function, string json)
        {
            var page = _sharedOverlay;
            if (page == null || page.IsLoading || !page.CanExecuteJavascriptInMainFrame)
                return;

            page.ExecuteScriptAsync($"$vr.{function}", json);
        }
    }
}
