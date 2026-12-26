using System;
using System.Threading.Tasks;
using System.Windows.Forms;
using NLog;

namespace Neon.Overlay;

internal static class OverlayProgram
{
    private static readonly Logger logger = LogManager.GetCurrentClassLogger();

    public static NeonVRInterface NeonVRInstance;

    public static void OverlayMain()
    {
        logger.Info("Neon Overlay starting...");
        CefService.Instance.Init();
        AppApiVr.Instance = new AppApiVrCef();
        var isLegacy = NeonStorage.Instance.Get("VRCX_DisableVrOverlayGpuAcceleration") == "true";
        NeonVRInstance = new NeonVRCef(isLegacy);
        NeonVRInstance.Init();

        OverlayClient.Init();

        logger.Info("Neon Overlay started...");
        QuitProcess();
        ApplicationConfiguration.Initialize();
        var context = new ApplicationContext();
        Application.Run(context);
        Exit();
    }

    private static void Exit()
    {
        logger.Info("Neon Overlay exiting...");
        // CefService.Instance.Exit();
        try
        {
            OverlayClient.Exit();
            NeonVRInstance.Exit();
        }
        catch (Exception e)
        {
            logger.Error(e, "Overlay exit");
        }
        finally
        {
            // whatever goes wrong above, never stay behind without Neon
            Environment.Exit(0);
        }
    }

    private static async Task QuitProcess()
    {
        await Task.Delay(5000);
        while (Program.LaunchDebug ?
                   OverlayClient.Connected :
                   OverlayClient.ConnectedAndActive)
        {
            await Task.Delay(500);
        }
        Exit();
    }
}
