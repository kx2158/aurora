using System;
using System.IO.Pipes;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using NLog;

namespace Neon;

public class VRCIPC
{
    private const string PipeName = "VRChatURLLaunchPipe";
    private static readonly Logger logger = LogManager.GetCurrentClassLogger();

    /// <summary>Asks the running VRChat to open a launch link. False when it is not running or does not answer.</summary>
    public static async Task<bool> Send(string message)
    {
        try
        {
            using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(10));
            await using var pipe = new NamedPipeClientStream(".", PipeName, PipeDirection.InOut, PipeOptions.Asynchronous);
            await pipe.ConnectAsync(1000, timeout.Token);

            var bytes = Encoding.UTF8.GetBytes(message);
            await pipe.WriteAsync(bytes, timeout.Token);
            var result = new byte[1];
            await pipe.ReadExactlyAsync(result, timeout.Token);
            return result[0] == 1;
        }
        catch (Exception ex)
        {
            logger.Warn("Could not reach VRChat: {0}", ex.Message);
            return false;
        }
    }
}
