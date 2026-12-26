using System;
using System.Text;
using System.Threading;
using DiscordRPC;
using NLog;

namespace VRCX
{
    public class Discord
    {
        private readonly Logger _logger = LogManager.GetCurrentClassLogger();
        public static readonly Discord Instance;
        private readonly ReaderWriterLockSlim _lock;
        private readonly RichPresence _presence;
        private DiscordRpcClient _client;
        private readonly Timer _timer;
        private bool _active;
        private bool _hasContent;
        private string _discordAppId;
        private string _clientAppId;

        static Discord()
        {
            Instance = new Discord();
        }

        public Discord()
        {
            _lock = new ReaderWriterLockSlim();
            _presence = new RichPresence();
            _timer = new Timer(TimerCallback, null, -1, -1);
        }

        public void Init()
        {
            _timer.Change(0, 3000);
        }

        public void Exit()
        {
            lock (this)
            {
                _timer.Change(-1, -1);
                try { _client?.ClearPresence(); } catch { /* shutting down anyway */ }
                _client?.Dispose();
            }
        }

        private void TimerCallback(object state)
        {
            lock (this)
            {
                try
                {
                    Update();
                }
                catch (Exception ex)
                {
                    _logger.Error(ex, "Error updating Discord Rich Presence {Error}", ex.Message);
                }
            }
        }

        private void Update()
        {
            // a different app id (another world type) needs a new connection
            if (_client != null && _clientAppId != _discordAppId)
            {
                _client.Dispose();
                _client = null;
            }

            if (_client == null && _active && !string.IsNullOrEmpty(_discordAppId))
            {
                _clientAppId = _discordAppId;
                _client = new DiscordRpcClient(_clientAppId);
                _client.OnReady += (sender, e) =>
                {
                    _logger.Info("Discord Rich Presence connected: {User}", e.User.DisplayName);
                };
                _client.OnError += (sender, e) =>
                {
                    _logger.Error("Discord Rich Presence error: {Error}", e.Message);
                };
                _client.OnConnectionFailed += (sender, e) =>
                {
                    _logger.Error("Discord Rich Presence connection failed: {Error}", e.Type);
                };
                _client.OnConnectionEstablished += (sender, e) =>
                {
                    _logger.Info("Discord Rich Presence connection established");
                };
                if (!_client.Initialize())
                {
                    _client.Dispose();
                    _client = null;
                }
            }

            if (_client != null && !_active)
            {
                // take the activity off the profile right away instead of waiting for Discord to time it out
                try { _client.ClearPresence(); } catch (Exception ex) { _logger.Warn(ex, "Could not clear Discord presence"); }
                _client.Dispose();
                _client = null;
            }

            // never push a presence that has not been filled in for the current session
            if (_client != null && _hasContent && !_lock.IsWriteLockHeld)
            {
                _lock.EnterReadLock();
                try
                {
                    _client.SetPresence(_presence);
                }
                finally
                {
                    _lock.ExitReadLock();
                }
                _client.Invoke();
            }
        }

        public bool SetActive(bool active)
        {
            if (!active)
            {
                // drop the old world, timer and buttons so they can never reappear on the next start
                _lock.EnterWriteLock();
                try
                {
                    _hasContent = false;
                    _presence.Details = null;
                    _presence.State = null;
                    _presence.DetailsUrl = null;
                    _presence.Assets = null;
                    _presence.Party = null;
                    _presence.Timestamps = null;
                    _presence.Buttons = [];
                }
                finally
                {
                    _lock.ExitWriteLock();
                }
            }
            _active = active;
            return _active;
        }

        // https://stackoverflow.com/questions/1225052/best-way-to-shorten-utf8-string-based-on-byte-length
        private static string LimitByteLength(string str, int maxBytesLength)
        {
            if (str == null)
                return string.Empty;
            var bytesArr = Encoding.UTF8.GetBytes(str);
            var bytesToRemove = 0;
            var lastIndexInString = str.Length - 1;
            while (bytesArr.Length - bytesToRemove > maxBytesLength)
            {
                bytesToRemove += Encoding.UTF8.GetByteCount(new char[] { str[lastIndexInString] });
                --lastIndexInString;
            }
            return Encoding.UTF8.GetString(bytesArr, 0, bytesArr.Length - bytesToRemove);
        }

        public void SetAssets(
            string details,
            string state,
            string detailsUrl,

            string largeKey,
            string largeText,

            string smallKey,
            string smallText,

            double startUnixMilliseconds,
            double endUnixMilliseconds,

            string partyId,
            int partySize,
            int partyMax,
            string buttonText,
            string buttonUrl,
            string appId,
            int activityType,
            int statusDisplayType)
        {
            _lock.EnterWriteLock();
            try
            {
                if (string.IsNullOrEmpty(largeKey) &&
                    string.IsNullOrEmpty(smallKey))
                {
                    _presence.Assets = null;
                    _presence.Party = null;
                    _presence.Timestamps = null;
                    _hasContent = false;
                    return;
                }

                _hasContent = true;
                _presence.Details = LimitByteLength(details, 127);
                _presence.DetailsUrl = !string.IsNullOrEmpty(detailsUrl) ? detailsUrl : null;
                // _presence.StateUrl
                _presence.State = LimitByteLength(state, 127);
                _presence.Assets ??= new Assets();

                _presence.Assets.LargeImageKey = largeKey;
                _presence.Assets.LargeImageText = largeText;
                _presence.Assets.LargeImageUrl = Program.ProjectUrl;

                _presence.Assets.SmallImageKey = smallKey;
                _presence.Assets.SmallImageText = smallText;
                // m_Presence.Assets.SmallImageUrl

                if (startUnixMilliseconds == 0)
                {
                    _presence.Timestamps = null;
                }
                else
                {
                    _presence.Timestamps ??= new Timestamps();
                    _presence.Timestamps.StartUnixMilliseconds = (ulong)startUnixMilliseconds;
                    if (endUnixMilliseconds == 0)
                        _presence.Timestamps.End = null;
                    else
                        _presence.Timestamps.EndUnixMilliseconds = (ulong)endUnixMilliseconds;
                }

                if (partyMax == 0)
                {
                    _presence.Party = null;
                }
                else
                {
                    _presence.Party ??= new Party();
                    _presence.Party.ID = partyId;
                    _presence.Party.Size = partySize;
                    _presence.Party.Max = partyMax;
                }

                _presence.Type = (ActivityType)activityType;
                _presence.StatusDisplay = (StatusDisplayType)statusDisplayType;

                Button[] buttons = [];
                if (!string.IsNullOrEmpty(buttonUrl))
                {
                    buttons =
                    [
                        new Button { Label = buttonText, Url = buttonUrl }
                    ];
                }
                _presence.Buttons = buttons;

                _discordAppId = appId; // the timer reconnects when it changed
            }
            catch (Exception ex)
            {
                _logger.Error(ex, "Error setting Discord Rich Presence assets: {Error}", ex.Message);
            }
            finally
            {
                _lock.ExitWriteLock();
            }
        }
    }
}
