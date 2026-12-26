using System;
using System.Collections.Concurrent;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.WebSockets;
using System.Text;
using System.Text.Json;
using System.Threading;
using System.Threading.Channels;
using System.Threading.Tasks;
using System.Windows.Forms;
using CefSharp;
using NLog;

namespace VRCX;

public class OverlayServer
{
    // Neon's own port: with the one it inherited, another app of the same family that is open too gets our overlay
    public const int Port = 34583;

    public static OverlayServer Instance { get; private set; }

    private static readonly Logger logger = LogManager.GetCurrentClassLogger();

    // every connection with the messages that wait for it: a WebSocket takes only one send at a time
    private static readonly ConcurrentDictionary<WebSocket, Channel<byte[]>> ConnectedWebSockets = new();
    private static CancellationTokenSource _cancellationToken;

    private static OverlayVars _overlayVars;
    private static volatile bool _exiting;

    /// <summary>True while VR is on and Neon is not closing.</summary>
    public static bool WantsOverlay => !_exiting && _overlayVars?.Active == true;

    static OverlayServer()
    {
        Instance = new OverlayServer();
    }

    public async Task Init()
    {
        if (_cancellationToken != null && _cancellationToken.IsCancellationRequested)
            return;

        _cancellationToken = new CancellationTokenSource();
        try
        {
            var listener = await StartListener();
            logger.Info("Overlay IPC server started");
            while (_cancellationToken != null && !_cancellationToken.IsCancellationRequested)
            {
                var listenerContext = await listener.GetContextAsync();
                if (listenerContext.Request.IsWebSocketRequest)
                {
                    ProcessRequest(listenerContext);
                }
                else
                {
                    listenerContext.Response.StatusCode = 400;
                    listenerContext.Response.Close();
                }
            }
        }
        catch (Exception e)
        {
            logger.Error(e);
        }
    }

    /// <summary>Opens the port. Right after a restart the old Neon can still hold it for a moment, so this keeps trying.</summary>
    private static async Task<HttpListener> StartListener()
    {
        while (true)
        {
            var listener = new HttpListener();
            try
            {
                listener.Prefixes.Add($"http://127.0.0.1:{Port}/");
                listener.Start();
                return listener;
            }
            catch (HttpListenerException e)
            {
                logger.Error(e, "Overlay IPC server could not start, trying again");
                listener.Close();
            }

            await Task.Delay(3000);
        }
    }

    public async Task Exit()
    {
        _exiting = true;
        if (_cancellationToken == null || _cancellationToken.IsCancellationRequested)
            return;

        foreach (var webSocket in ConnectedWebSockets.Keys)
        {
            if (webSocket == null || webSocket.State != WebSocketState.Open)
                continue;

            try
            {
                await webSocket.CloseAsync(WebSocketCloseStatus.NormalClosure, "Server shutting down", CancellationToken.None);
            }
            catch (Exception e)
            {
                logger.Error(e);
            }
        }
        await _cancellationToken.CancelAsync();
        ConnectedWebSockets.Clear();
        _cancellationToken = null;
    }

    private async Task ProcessRequest(HttpListenerContext listenerContext)
    {
        WebSocketContext webSocketContext;
        try
        {
            webSocketContext = await listenerContext.AcceptWebSocketAsync(null);
        }
        catch (Exception e)
        {
            listenerContext.Response.StatusCode = 500;
            listenerContext.Response.Close();
            logger.Error(e);
            return;
        }

        var webSocket = webSocketContext.WebSocket;
        var outbox = Channel.CreateBounded<byte[]>(new BoundedChannelOptions(1000)
        {
            FullMode = BoundedChannelFullMode.DropOldest,
            SingleReader = true
        });
        try
        {
            ConnectedWebSockets.TryAdd(webSocket, outbox);
            _ = SendLoop(webSocket, outbox.Reader);
            logger.Info("Overlay IPC connected, count: {0}", ConnectedWebSockets.Count);
            var receiveBuffer = new byte[1024 * 5];
            using var incoming = new MemoryStream(); // a message can arrive in several pieces
            while (webSocket.State == WebSocketState.Open)
            {
                var receiveResult = await webSocket.ReceiveAsync(new ArraySegment<byte>(receiveBuffer), CancellationToken.None);
                switch (receiveResult.MessageType)
                {
                    case WebSocketMessageType.Text:
                        incoming.Write(receiveBuffer, 0, receiveResult.Count);
                        if (!receiveResult.EndOfMessage)
                            continue;

                        var text = Encoding.UTF8.GetString(incoming.GetBuffer(), 0, (int)incoming.Length);
                        incoming.SetLength(0);
                        try
                        {
                            HandleMessage(JsonSerializer.Deserialize<OverlayMessage>(text));
                        }
                        catch (JsonException e)
                        {
                            logger.Error(e, "Unreadable overlay message");
                        }
                        continue;

                    case WebSocketMessageType.Close:
                        await webSocket.CloseAsync(WebSocketCloseStatus.NormalClosure, string.Empty, CancellationToken.None);
                        break;

                    case WebSocketMessageType.Binary:
                    default:
                        await webSocket.CloseAsync(WebSocketCloseStatus.InvalidMessageType, "Invalid message type", CancellationToken.None);
                        break;
                }
            }
        }
        catch (Exception e)
        {
            logger.Error(e);
        }
        finally
        {
            ConnectedWebSockets.TryRemove(webSocket, out _);
            outbox.Writer.TryComplete();
            webSocket.Dispose();
            logger.Info("Overlay IPC disconnected, count: {0}", ConnectedWebSockets.Count);
        }
    }

    private static async Task SendLoop(WebSocket webSocket, ChannelReader<byte[]> messages)
    {
        try
        {
            await foreach (var message in messages.ReadAllAsync())
            {
                if (webSocket.State != WebSocketState.Open)
                    return;

                await webSocket.SendAsync(new ArraySegment<byte>(message), WebSocketMessageType.Text, true, CancellationToken.None);
            }
        }
        catch (Exception e)
        {
            logger.Warn(e, "Overlay IPC send failed");
        }
    }

    private async Task HandleMessage(OverlayMessage message)
    {
        logger.Trace($"Overlay IPC message received: {message.Type.ToString()}");
        switch (message.Type)
        {
            case OverlayMessageType.OverlayConnected:
                var helloMessage = new OverlayMessage
                {
                    Type = OverlayMessageType.UpdateVars,
                    OverlayVars = _overlayVars
                };
                SendMessage(helloMessage);
                if (MainForm.Instance?.Browser != null && !MainForm.Instance.Browser.IsLoading &&
                    MainForm.Instance.Browser.CanExecuteJavascriptInMainFrame)
                    MainForm.Instance.Browser.ExecuteScriptAsync("window?.$pinia?.vr.vrInit();");
                break;

            case OverlayMessageType.IsHmdAfk:
                var isHmdAfk = string.Equals(message.Data, "true", StringComparison.OrdinalIgnoreCase);
                if (MainForm.Instance?.Browser != null && !MainForm.Instance.Browser.IsLoading && MainForm.Instance.Browser.CanExecuteJavascriptInMainFrame)
                    MainForm.Instance.Browser.ExecuteScriptAsync("window?.$bridge?.updateIsHmdAfk", isHmdAfk);
                break;

            case OverlayMessageType.NeonCommand:
                if (MainForm.Instance?.Browser != null && !MainForm.Instance.Browser.IsLoading && MainForm.Instance.Browser.CanExecuteJavascriptInMainFrame)
                    MainForm.Instance.Browser.ExecuteScriptAsync("window?.$bridge?.neonCommand", message.Data);
                break;

            case OverlayMessageType.JsFunctionCall:
            case OverlayMessageType.UpdateVars:
            default:
                throw new ArgumentOutOfRangeException();
        }
    }

    public void SendMessage(OverlayMessage message)
    {
        var buffer = Encoding.UTF8.GetBytes(JsonSerializer.Serialize(message));
        logger.Trace($"Sending message to overlay Clients: {ConnectedWebSockets.Count}, IPC: {message.Type.ToString()}");
        foreach (var outbox in ConnectedWebSockets.Values)
            outbox.Writer.TryWrite(buffer);
    }

    public void UpdateVars(OverlayVars overlayVars)
    {
        _overlayVars = overlayVars;
        if (!IsConnected() && (overlayVars.Active || Program.LaunchDebug))
        {
            OverlayManager.StartOverlay();
            return;
        }

        var helloMessage = new OverlayMessage
        {
            Type = OverlayMessageType.UpdateVars,
            OverlayVars = overlayVars
        };
        SendMessage(helloMessage);
    }

    public static bool IsConnected()
    {
        return ConnectedWebSockets.Keys.Any(webSocket => webSocket != null && webSocket.State == WebSocketState.Open);
    }
}
