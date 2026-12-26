using System;
using System.IO.Pipes;
using System.Text;
using Newtonsoft.Json;

#if !LINUX
using CefSharp;
#endif


namespace VRCX
{
    public class IPCClient
    {
        private static readonly UTF8Encoding noBomEncoding = new UTF8Encoding(false, false);
        private readonly NamedPipeServerStream _ipcServer;
        private readonly byte[] _recvBuffer = new byte[1024 * 8];
        private readonly Decoder _decoder = noBomEncoding.GetDecoder(); // keeps a character that is split over two reads
        private string _currentPacket = string.Empty;

        public IPCClient(NamedPipeServerStream ipcServer)
        {
            _ipcServer = ipcServer;
        }

        public void BeginRead()
        {
            try
            {
                _ipcServer.BeginRead(_recvBuffer, 0, _recvBuffer.Length, OnRead, null);
            }
            catch
            {
                Close(); // the other side is gone; thrown on a pool thread this would take Neon down
            }
        }

        public void Send(IPCPacket ipcPacket)
        {
            try
            {
                var bytes = noBomEncoding.GetBytes(JsonConvert.SerializeObject(ipcPacket, Formatting.None) + (char)0x00);
                _ipcServer.BeginWrite(bytes, 0, bytes.Length, OnSend, null);
            }
            catch
            {
                IPCServer.Clients.TryRemove(this, out _);
            }
        }

        private void OnRead(IAsyncResult asyncResult)
        {
            int bytesRead;
            try
            {
                bytesRead = _ipcServer.EndRead(asyncResult);
            }
            catch (Exception e)
            {
                Console.WriteLine(e);
                bytesRead = 0;
            }

            if (bytesRead <= 0)
            {
                Close();
                return;
            }

            try
            {
                var chars = new char[_decoder.GetCharCount(_recvBuffer, 0, bytesRead)];
                _decoder.GetChars(_recvBuffer, 0, bytesRead, chars, 0);
                _currentPacket += new string(chars);

                if (_currentPacket.EndsWith((char)0x00))
                {
                    var packets = _currentPacket.Split((char)0x00);

                    foreach (var packet in packets)
                    {
                        if (string.IsNullOrEmpty(packet))
                            continue;

#if !LINUX
                        if (MainForm.Instance?.Browser != null && !MainForm.Instance.Browser.IsLoading && MainForm.Instance.Browser.CanExecuteJavascriptInMainFrame)
                            MainForm.Instance.Browser.ExecuteScriptAsync("window?.$pinia?.vrcx.ipcEvent", packet);
#endif
                    }

                    _currentPacket = string.Empty;
                }
            }
            catch (Exception e)
            {
                Console.WriteLine(e);
            }

            BeginRead();
        }

        private void OnSend(IAsyncResult asyncResult)
        {
            try
            {
                _ipcServer.EndWrite(asyncResult);
            }
            catch
            {
                IPCServer.Clients.TryRemove(this, out _);
            }
        }

        private void Close()
        {
            IPCServer.Clients.TryRemove(this, out _);
            _ipcServer.Dispose();
        }
    }
}
