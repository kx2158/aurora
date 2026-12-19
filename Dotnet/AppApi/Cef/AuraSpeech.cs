using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Net.Http;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;
using NAudio.Wave;
using SherpaOnnx;

namespace VRCX
{
    /// <summary>
    /// Speech to text, fully on this PC. Uses NVIDIA's Parakeet TDT 0.6B v3 (25 languages, punctuation and capital letters)
    /// through sherpa-onnx, on the CPU. The model (about 670 MB) is downloaded once, on request, into the Neon data folder.
    /// The microphone is the Windows default recording device. Listening ends by itself after a pause in speech.
    /// </summary>
    public partial class AppApi
    {
        // "ultra" is Moondream's further trained v3 (same 25 languages, fewer mistakes); "v3" understands 25 languages and picks the language by itself; "v2" is English only and often more accurate
        // for English with an accent, because it never mistakes the language
        private static string _sttModelId = "ultra";
        private static string SttModelName => _sttModelId == "v2" ? "parakeet-tdt-0.6b-v2-int8" : _sttModelId == "v3" ? "parakeet-tdt-0.6b-v3-int8" : "parakeet-tdt-0.6b-ultra-int8";
        private static string SttModelBase => "https://huggingface.co/csukuangfj/sherpa-onnx-nemo-" + SttModelName + "/resolve/main/";
        private static string _sttSensitivity = "normal"; // low, normal, high
        private static double _sttFloor = 0.003;

        // Silero (a small neural voice detector, run through sherpa-onnx) tells speech from noise, music and clicks far better
        // than a loudness bar. It is one small file (about 2 MB) fetched once; without it the loudness detector is used.
        private const string SttVadUrl = "https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/silero_vad.onnx";
        private static bool _sttUseSilero = false;
        private static bool _sttVadFailed;
        private static bool _sttVadDownloading;
        private static bool _sttVadWarming;
        private static VoiceActivityDetector _sttVad;
        private static string _sttVadLevel = "";
        private static string SttVadPath() => Path.Join(Program.AppDataDirectory, "stt", "silero_vad.onnx");
        private static readonly string[] SttFiles = { "tokens.txt", "decoder.int8.onnx", "joiner.int8.onnx", "encoder.int8.onnx" };

        private const int SttRate = 16000;
        private static double _sttPause = 0.7; // a pause this long after speech ends the sentence
        private const double SttMaxSeconds = 28.0;
        private const double SttMinSpeechSeconds = 0.12;
        private const double SttMinVoicedSeconds = 0.3; // a clip with less voiced time than this needs to be clearly louder than the room
        private const double SttShortVoicedSeconds = 0.1; // below this nothing is kept, whatever the level
        private const double SttShortClearRatio = 5.0; // a short word ("yes", "no") must peak at this many times the room level
        private static readonly TimeSpan SttIdleUnload = TimeSpan.FromMinutes(5);

        private static readonly object SttLock = new();
        private static readonly HttpClient SttHttp = new() { Timeout = TimeSpan.FromMinutes(30) };
        private static OfflineRecognizer _sttRecognizer;
        private static WaveInEvent _sttMic;
        private static Process _sttHelper; // the Rust capture helper, when it is the one listening
        private static string _sttCapture = "rust"; // rust = the helper reads the microphone at its own rate; builtin = the old Windows capture
        private static string _sttCaptureUsed = "";
        private static string _sttCaptureInfo = "";
        private const int SttHelperFrame = 1280; // 40 ms of 16 kHz 16-bit audio, the piece the voice detection was tuned for
        private static List<float> _sttSamples = new();
        private static string _sttState = "idle"; // idle, listening, transcribing
        private static string _sttError = "";
        private static bool _sttDownloading;
        private static double _sttProgress;
        private static int _sttResultId;
        private static string _sttResultText = "";
        private static long _sttResultMs;
        private static double _sttLevel;
        private static double _sttNoise = 0.004;
        private static bool _sttHeardSpeech;
        private static double _sttSpeechSeconds, _sttQuietSeconds, _sttTotalSeconds;
        private static double _sttPeakRatio; // loudest moment of this clip compared to the room level
        private static Timer _sttIdleTimer;
        private static bool _sttBoost = false; // the model normalises loudness itself, so lifting the level only adds distortion
        private static string _sttDeviceName = ""; // empty = Windows default
        private static string _sttDeviceUsed = "";

        private static string SttModelDir() => Path.Join(Program.AppDataDirectory, "stt", SttModelName);

        private static bool SttModelReady() => SttFiles.All(f => File.Exists(Path.Join(SttModelDir(), f)));

        /// <summary>The state of speech to text, as JSON: model, download, listening, the last result.</summary>
        public string SttStatus()
        {
            lock (SttLock)
            {
                return JsonSerializer.Serialize(new Dictionary<string, object>
                {
                    ["modelReady"] = SttModelReady(),
                    ["downloading"] = _sttDownloading,
                    ["progress"] = Math.Round(_sttProgress, 1),
                    ["state"] = _sttState == "idle" && _sttDecoding > 0 ? "transcribing" : _sttState,
                    ["speaking"] = _sttState == "listening" && _sttHeardSpeech && _sttSpeechSeconds >= 0.25,
                    ["decoding"] = _sttDecoding,
                    ["error"] = _sttError,
                    ["resultId"] = _sttResultId,
                    ["text"] = _sttResultText,
                    ["ms"] = _sttResultMs,
                    ["level"] = Math.Round(_sttLevel, 3),
                    ["model"] = _sttModelId == "v2" ? "Parakeet TDT 0.6B v2 (English)" : _sttModelId == "v3" ? "Parakeet TDT 0.6B v3" : "Parakeet Ultra (Moondream)",
                    ["boost"] = _sttBoost,
                    ["modelId"] = _sttModelId,
                    ["sensitivity"] = _sttSensitivity,
                    ["detector"] = _sttUseSilero && _sttVad != null ? "silero" : "loudness",
                    ["pause"] = _sttPause,
                    ["device"] = _sttDeviceName,
                    ["deviceUsed"] = _sttDeviceUsed,
                    ["capture"] = _sttCapture,
                    ["captureUsed"] = _sttCaptureUsed,
                    ["captureInfo"] = _sttCaptureInfo,
                    ["helperInstalled"] = File.Exists(SttHelperExe())
                });
            }
        }

        /// <summary>Downloads the model files (once). Progress shows up in SttStatus.</summary>
        public void SttDownloadModel()
        {
            lock (SttLock)
            {
                if (_sttDownloading || SttModelReady()) return;
                _sttDownloading = true;
                _sttProgress = 0;
                _sttError = "";
            }

            Task.Run(async () =>
            {
                try
                {
                    var dir = SttModelDir();
                    Directory.CreateDirectory(dir);
                    // sizes are only for the progress bar
                    var weights = new Dictionary<string, double> { ["tokens.txt"] = 0.001, ["decoder.int8.onnx"] = 0.02, ["joiner.int8.onnx"] = 0.01, ["encoder.int8.onnx"] = 0.969 };
                    double done = 0;
                    foreach (var name in SttFiles)
                    {
                        var target = Path.Join(dir, name);
                        var weight = weights[name];
                        if (File.Exists(target))
                        {
                            done += weight;
                            continue;
                        }

                        var part = target + ".part";
                        using var response = await SttHttp.GetAsync(SttModelBase + name, HttpCompletionOption.ResponseHeadersRead);
                        response.EnsureSuccessStatusCode();
                        var total = response.Content.Headers.ContentLength ?? 0;
                        await using (var input = await response.Content.ReadAsStreamAsync())
                        await using (var output = File.Create(part))
                        {
                            var buffer = new byte[256 * 1024];
                            long read = 0;
                            int n;
                            while ((n = await input.ReadAsync(buffer)) > 0)
                            {
                                await output.WriteAsync(buffer.AsMemory(0, n));
                                read += n;
                                if (total > 0) _sttProgress = (done + weight * read / total) * 100;
                            }
                        }

                        File.Move(part, target, true);
                        done += weight;
                        _sttProgress = done * 100;
                    }
                }
                catch (Exception e)
                {
                    _sttError = "Download failed: " + e.Message;
                }
                finally
                {
                    _sttDownloading = false;
                }
            });
        }

        private static OfflineRecognizer SttGetRecognizer()
        {
            lock (SttLock)
            {
                if (_sttRecognizer != null) return _sttRecognizer;
                var dir = SttModelDir();
                var config = new OfflineRecognizerConfig();
                config.ModelConfig.Transducer.Encoder = Path.Join(dir, "encoder.int8.onnx");
                config.ModelConfig.Transducer.Decoder = Path.Join(dir, "decoder.int8.onnx");
                config.ModelConfig.Transducer.Joiner = Path.Join(dir, "joiner.int8.onnx");
                config.ModelConfig.Tokens = Path.Join(dir, "tokens.txt");
                config.ModelConfig.ModelType = "nemo_transducer";
                config.ModelConfig.NumThreads = Math.Clamp(Environment.ProcessorCount / 2, 2, 8);
                config.ModelConfig.Provider = "cpu";
                config.ModelConfig.Debug = 0;
                config.DecodingMethod = "greedy_search";
                _sttRecognizer = new OfflineRecognizer(config);
                return _sttRecognizer;
            }
        }

        private static void SttTouchIdle()
        {
            _sttIdleTimer?.Dispose();
            _sttIdleTimer = new Timer(_ =>
            {
                lock (SttLock)
                {
                    if (_sttState != "idle") return;
                    _sttRecognizer?.Dispose();
                    _sttRecognizer = null;
                }
            }, null, SttIdleUnload, Timeout.InfiniteTimeSpan);
        }

        /// <summary>The microphones Windows knows about, as JSON: [{ index, name }].</summary>
        public string SttDevices()
        {
            var list = new List<Dictionary<string, object>>();
            try
            {
                for (var i = 0; i < WaveInEvent.DeviceCount; i++)
                {
                    list.Add(new Dictionary<string, object> { ["index"] = i, ["name"] = WaveInEvent.GetCapabilities(i).ProductName });
                }
            }
            catch
            {
                // no audio stack
            }

            return JsonSerializer.Serialize(list);
        }

        /// <summary>Chooses the speech model: "ultra", "v3" (25 languages) or "v2" (English only). Needs the model files downloaded.</summary>
        public void SttSetModel(string id)
        {
            lock (SttLock)
            {
                var next = id == "v2" ? "v2" : id == "v3" ? "v3" : "ultra";
                if (next == _sttModelId || _sttState != "idle" || _sttDecoding > 0 || _sttDownloading) return;
                _sttModelId = next;
                _sttRecognizer?.Dispose();
                _sttRecognizer = null;
                _sttError = "";
            }
        }

        /// <summary>How long a pause ends a sentence, in seconds (0.1 to 1.5). Shorter is quicker but may cut you off.</summary>
        public void SttSetPause(double seconds)
        {
            lock (SttLock)
            {
                _sttPause = Math.Clamp(seconds, 0.1, 1.5);
            }
        }

        /// <summary>How easily speech is picked up: "low", "normal" or "high".</summary>
        public void SttSetSensitivity(string level)
        {
            lock (SttLock)
            {
                _sttSensitivity = level == "low" || level == "normal" ? level : "high";
            }
        }

        /// <summary>Turns the Silero voice detector on or off (on by default; it needs its small file, which is fetched once).</summary>
        public void SttSetSilero(bool on)
        {
            lock (SttLock)
            {
                _sttUseSilero = on;
                _sttVadFailed = false;
                if (!on)
                {
                    try { _sttVad?.Dispose(); } catch { }
                    _sttVad = null;
                }
                else SttWarmVad();
            }
        }

        private static void SttEnsureVad()
        {
            if (!_sttUseSilero || _sttVadDownloading || File.Exists(SttVadPath())) return;
            _sttVadDownloading = true;
            Task.Run(async () =>
            {
                try
                {
                    var target = SttVadPath();
                    Directory.CreateDirectory(Path.GetDirectoryName(target)!);
                    var part = target + ".part";
                    using var response = await SttHttp.GetAsync(SttVadUrl);
                    response.EnsureSuccessStatusCode();
                    await File.WriteAllBytesAsync(part, await response.Content.ReadAsByteArrayAsync());
                    File.Move(part, target, true);
                    SttWarmVad();
                }
                catch
                {
                    // no file, no Silero: the loudness detector keeps working
                }
                finally
                {
                    _sttVadDownloading = false;
                }
            });
        }

        // call with SttLock held
        private static VoiceActivityDetector SttGetVad()
        {
            if (!_sttUseSilero || _sttVadFailed) return null;
            if (_sttVad != null && _sttVadLevel == _sttSensitivity) return _sttVad;
            // loading it takes a moment: never on the audio thread, the loudness detector covers until it is ready
            SttWarmVad();
            return null;
        }

        private static void SttWarmVad()
        {
            if (!_sttUseSilero || _sttVadFailed || _sttVadWarming) return;
            var path = SttVadPath();
            if (!File.Exists(path)) return;
            _sttVadWarming = true;
            var level = _sttSensitivity;
            Task.Run(() =>
            {
                try
                {
                    var config = new VadModelConfig();
                    config.SileroVad.Model = path;
                    config.SileroVad.Threshold = level == "low" ? 0.65f : level == "normal" ? 0.5f : 0.35f;
                    config.SileroVad.MinSilenceDuration = 0.1f;
                    config.SileroVad.MinSpeechDuration = 0.05f;
                    config.SileroVad.WindowSize = 512;
                    config.SampleRate = SttRate;
                    var made = new VoiceActivityDetector(config, 30f);
                    lock (SttLock)
                    {
                        var old = _sttVad;
                        _sttVad = made;
                        _sttVadLevel = level;
                        try { old?.Dispose(); } catch { }
                    }
                }
                catch
                {
                    _sttVadFailed = true;
                }
                finally
                {
                    _sttVadWarming = false;
                }
            });
        }

        /// <summary>Turns the dialogue boost on or off (it evens out quiet speech before it is recognised).</summary>
        public void SttSetBoost(bool on)
        {
            lock (SttLock)
            {
                _sttBoost = on;
            }
        }

        /// <summary>Chooses how the microphone is read: "rust" (the capture helper, at the device's own rate) or "builtin" (Windows legacy capture). Only while not listening.</summary>
        public void SttSetCapture(string mode)
        {
            lock (SttLock)
            {
                if (_sttState != "idle") return;
                _sttCapture = mode == "builtin" ? "builtin" : "rust";
            }
        }

        /// <summary>
        /// Prepares one spoken segment for the recognizer: removes hum and offset, brings quiet speech up to a steady level
        /// (gain follows the loud part, capped so noise is not blown up), and adds a little silence on both sides.
        /// </summary>
        private static float[] SttPrepare(List<float> samples, bool boost)
        {
            var n = samples.Count;
            var pad = SttRate / 4;
            var output = new float[n + pad * 2];
            if (!boost)
            {
                samples.CopyTo(output, pad);
                return output;
            }

            double mean = 0;
            for (var i = 0; i < n; i++) mean += samples[i];
            mean /= Math.Max(1, n);

            // high-pass: drop slow rumble and desk thumps below roughly 80 Hz
            var alpha = 0.97f;
            float prevIn = 0, prevOut = 0;
            var filtered = new float[n];
            for (var i = 0; i < n; i++)
            {
                var x = (float)(samples[i] - mean);
                var y = alpha * (prevOut + x - prevIn);
                prevIn = x;
                prevOut = y;
                filtered[i] = y;
            }

            // level of the loud part: the 95th percentile of short-window peaks
            var win = SttRate / 50;
            var peaks = new List<float>();
            for (var i = 0; i + win <= n; i += win)
            {
                float m = 0;
                for (var j = i; j < i + win; j++) m = Math.Max(m, Math.Abs(filtered[j]));
                peaks.Add(m);
            }

            peaks.Sort();
            var loud = peaks.Count > 0 ? peaks[Math.Min(peaks.Count - 1, (int)(peaks.Count * 0.95))] : 0f;
            // no lift for something that is barely louder than the room: lifting noise is what makes a model hear words
            var gain = loud > 0.0005f && loud > _sttFloor * 6 ? Math.Clamp(0.6f / loud, 1f, 4f) : 1f;
            for (var i = 0; i < n; i++)
            {
                var v = filtered[i] * gain;
                output[pad + i] = (float)Math.Tanh(v); // soft limit, never clips
            }

            return output;
        }

        private static string SttRecordingsDir() => Path.Join(Program.AppDataDirectory, "stt", "recordings");

        /// <summary>
        /// Keeps the last few sentences as WAV files (what the microphone gave, and what the recognizer was fed) with
        /// the text it made, so a wrong result can be checked by ear. Only the newest 8 are kept, nothing is sent anywhere.
        /// </summary>
        private static void SttSaveRecording(float[] raw, float[] used, string text, long ms)
        {
            try
            {
                var dir = SttRecordingsDir();
                Directory.CreateDirectory(dir);
                var stamp = DateTime.Now.ToString("yyyyMMdd-HHmmss-fff");
                foreach (var (name, data) in new[] { ("raw", raw), ("used", used) })
                {
                    using var writer = new WaveFileWriter(Path.Join(dir, stamp + "-" + name + ".wav"), new WaveFormat(SttRate, 16, 1));
                    writer.WriteSamples(data, 0, data.Length);
                }

                File.WriteAllText(Path.Join(dir, stamp + ".txt"), text + "\n(" + ms + " ms, " + _sttModelId + ", boost " + _sttBoost + ")\n");
                var old = new DirectoryInfo(dir).GetFiles("*.txt").OrderByDescending(f => f.Name).Skip(8).ToList();
                foreach (var f in old)
                {
                    var baseName = Path.GetFileNameWithoutExtension(f.Name);
                    foreach (var ext in new[] { ".txt", "-raw.wav", "-used.wav" })
                    {
                        var path = Path.Join(dir, baseName + ext);
                        if (File.Exists(path)) File.Delete(path);
                    }
                }
            }
            catch
            {
                // a full disk must never stop speech to text
            }
        }

        /// <summary>Opens the folder with the last recorded sentences.</summary>
        public void SttOpenRecordings()
        {
            try
            {
                var dir = SttRecordingsDir();
                Directory.CreateDirectory(dir);
                Process.Start(new ProcessStartInfo("explorer.exe", "\"" + dir + "\"") { UseShellExecute = true });
            }
            catch
            {
                // no explorer
            }
        }

        /// <summary>Chooses the microphone by name. An empty name means the Windows default.</summary>
        public void SttSetDevice(string name)
        {
            lock (SttLock)
            {
                _sttDeviceName = name ?? "";
            }
        }

        private static int SttResolveDevice()
        {
            _sttDeviceUsed = "";
            if (string.IsNullOrEmpty(_sttDeviceName)) return -1;
            try
            {
                for (var i = 0; i < WaveInEvent.DeviceCount; i++)
                {
                    if (WaveInEvent.GetCapabilities(i).ProductName == _sttDeviceName)
                    {
                        _sttDeviceUsed = _sttDeviceName;
                        return i;
                    }
                }
            }
            catch
            {
                // fall back to the default
            }

            return -1;
        }

        private static void SttStartBuiltin()
        {
            _sttMic = new WaveInEvent { DeviceNumber = SttResolveDevice(), WaveFormat = new WaveFormat(SttRate, 16, 1), BufferMilliseconds = 40 };
            _sttMic.DataAvailable += SttOnData;
            _sttMic.RecordingStopped += (_, _) => { };
            _sttMic.StartRecording();
        }

        private static string SttHelperExe() => Path.Join(Program.BaseDirectory, "AuraAudio", "aurora-audio-capture.exe");

        /// <summary>
        /// Starts the capture helper: it opens the microphone at the rate the device really runs at and sends 16 kHz mono audio
        /// through a pipe. Returns false when it is missing or does not come up, so the built-in capture can take over.
        /// </summary>
        private static bool SttStartHelper()
        {
            var exe = SttHelperExe();
            if (!File.Exists(exe)) return false;
            Process process = null;
            try
            {
                var info = new ProcessStartInfo(exe)
                {
                    UseShellExecute = false,
                    CreateNoWindow = true,
                    RedirectStandardInput = true,
                    RedirectStandardOutput = true,
                    RedirectStandardError = true
                };
                if (!string.IsNullOrEmpty(_sttDeviceName))
                {
                    info.ArgumentList.Add("--device");
                    info.ArgumentList.Add(_sttDeviceName);
                }

                process = Process.Start(info);
                if (process == null) return false;
                var started = new ManualResetEventSlim(false);
                var ok = false;
                var errorProcess = process;
                Task.Run(() =>
                {
                    try
                    {
                        string line;
                        while ((line = errorProcess.StandardError.ReadLine()) != null)
                        {
                            if (line.StartsWith("INFO "))
                            {
                                var parts = line.Substring(5).Split('|');
                                if (parts.Length >= 4)
                                {
                                    _sttCaptureInfo = parts[1] + " Hz, " + parts[2] + " ch, " + parts[3];
                                    _sttDeviceUsed = parts[0];
                                }

                                ok = true;
                                started.Set();
                            }
                            else if (line.StartsWith("ERROR "))
                            {
                                if (!ok) started.Set();
                            }
                        }
                    }
                    catch
                    {
                        // the helper closed
                    }

                    started.Set();
                });

                _sttDeviceUsed = "";
                if (!started.Wait(3000) || !ok || process.HasExited)
                {
                    try { process.Kill(); } catch { }
                    process.Dispose();
                    return false;
                }

                _sttHelper = process;
                var reader = process;
                var thread = new Thread(() =>
                {
                    var frame = new byte[SttHelperFrame];
                    try
                    {
                        var pipe = reader.StandardOutput.BaseStream;
                        while (true)
                        {
                            pipe.ReadExactly(frame, 0, frame.Length);
                            SttFeed(frame, frame.Length);
                        }
                    }
                    catch
                    {
                        // the pipe ended
                    }

                    SttHelperEnded(reader);
                })
                { IsBackground = true, Name = "AuraAudioCapture" };
                thread.Start();
                return true;
            }
            catch
            {
                try { process?.Kill(); } catch { }
                return false;
            }
        }

        // the helper stopped. If that was not the button, carry on with the built-in microphone instead of going deaf
        private static void SttHelperEnded(Process ended)
        {
            lock (SttLock)
            {
                if (!ReferenceEquals(_sttHelper, ended)) return;
                _sttHelper = null;
                if (_sttState != "listening") return;
                try
                {
                    SttStartBuiltin();
                    _sttCaptureUsed = "builtin";
                    _sttCaptureInfo = "";
                    _sttError = "The capture helper stopped, so the built-in microphone is used.";
                }
                catch (Exception e)
                {
                    _sttError = "Microphone: " + e.Message;
                    SttFinish(false);
                }
            }
        }

        /// <summary>Starts listening on the chosen microphone (the default one unless you picked another). It keeps listening and sends each sentence until you press the button again.</summary>
        public void SttStart()
        {
            lock (SttLock)
            {
                if (_sttState != "idle") return;
                if (!SttModelReady())
                {
                    _sttError = "The speech model is not downloaded yet.";
                    return;
                }

                _sttError = "";
                _sttSamples = new List<float>(SttRate * 10);
                _sttHeardSpeech = false;
                _sttSpeechSeconds = _sttQuietSeconds = _sttTotalSeconds = _sttPeakRatio = 0;
                _sttNoise = 0.004;
                try
                {
                    _sttCaptureUsed = "";
                    _sttCaptureInfo = "";
                    if (_sttCapture == "rust" && SttStartHelper())
                    {
                        _sttCaptureUsed = "rust";
                    }
                    else
                    {
                        SttStartBuiltin();
                        _sttCaptureUsed = "builtin";
                    }

                    _sttState = "listening";
                    SttEnsureVad();
                    SttWarmVad();
                }
                catch (Exception e)
                {
                    _sttError = "Microphone: " + e.Message;
                    SttCloseMic();
                    return;
                }
            }

            // load the recognizer while the person starts talking
            Task.Run(() =>
            {
                try { SttGetRecognizer(); }
                catch (Exception e) { _sttError = "Model: " + e.Message; }
            });
        }

        /// <summary>Stops listening. With transcribe true the speech so far is turned into text; false throws it away.</summary>
        public void SttStop(bool transcribe)
        {
            lock (SttLock)
            {
                if (_sttState != "listening") return;
                SttFinish(transcribe);
            }
        }

        public void SttUnload()
        {
            lock (SttLock)
            {
                if (_sttState != "idle" || _sttDecoding > 0) return;
                _sttRecognizer?.Dispose();
                _sttRecognizer = null;
            }
        }

        private static void SttCloseMic()
        {
            var helper = _sttHelper;
            _sttHelper = null;
            if (helper != null)
            {
                try { helper.StandardInput.Close(); } catch { }
                try { if (!helper.HasExited) helper.Kill(); } catch { }
                try { helper.Dispose(); } catch { }
            }

            try
            {
                if (_sttMic != null)
                {
                    _sttMic.DataAvailable -= SttOnData;
                    _sttMic.StopRecording();
                    _sttMic.Dispose();
                }
            }
            catch
            {
                // already closed
            }

            _sttMic = null;
        }

        private static void SttOnData(object sender, WaveInEventArgs e) => SttFeed(e.Buffer, e.BytesRecorded);

        // 16 kHz mono 16-bit audio from either capture path
        private static void SttFeed(byte[] buffer, int bytes)
        {
            lock (SttLock)
            {
                if (_sttState != "listening") return;
                var count = bytes / 2;
                if (count == 0) return;
                double sum = 0;
                var chunk = new float[count];
                for (var i = 0; i < count; i++)
                {
                    var s = BitConverter.ToInt16(buffer, i * 2) / 32768f;
                    _sttSamples.Add(s);
                    chunk[i] = s;
                    sum += s * s;
                }

                var rms = Math.Sqrt(sum / count);
                var seconds = count / (double)SttRate;
                _sttLevel = Math.Min(1, rms * 8);
                _sttTotalSeconds += seconds;

                // the noise floor follows the room: it drops fast to quiet moments and creeps up slowly,
                // so a fan or a quiet mic is learned and speech is anything clearly above it
                if (rms < _sttFloor) _sttFloor = _sttFloor * 0.8 + rms * 0.2;
                else _sttFloor += (rms - _sttFloor) * 0.002;
                _sttFloor = Math.Clamp(_sttFloor, 0.0005, 0.05);
                var factor = _sttSensitivity == "low" ? 4.5 : _sttSensitivity == "normal" ? 3.0 : 2.0;
                var start = Math.Max(0.0035, _sttFloor * factor);
                var end = start * 0.6; // a lower bar to stay in speech, so soft word endings are not cut

                bool inSpeech;
                var vad = SttGetVad();
                if (vad != null)
                {
                    vad.AcceptWaveform(chunk);
                    while (!vad.IsEmpty()) vad.Pop(); // only the live "is someone speaking" state is used
                    inSpeech = vad.IsSpeechDetected();
                }
                else
                {
                    inSpeech = _sttHeardSpeech ? rms > end : rms > start;
                }
                if (inSpeech)
                {
                    _sttSpeechSeconds += seconds;
                    _sttQuietSeconds = 0;
                    _sttPeakRatio = Math.Max(_sttPeakRatio, rms / Math.Max(0.0005, _sttFloor));
                    if (_sttSpeechSeconds >= SttMinSpeechSeconds) _sttHeardSpeech = true;
                }
                else
                {
                    _sttQuietSeconds += seconds;
                    // a short dip between two syllables does not throw the start of a word away
                    if (!_sttHeardSpeech && _sttQuietSeconds >= 0.5) _sttSpeechSeconds = 0;
                }

                // it keeps listening until the button is pressed: every sentence is cut out and
                // transcribed while the microphone stays open
                if (_sttHeardSpeech && _sttQuietSeconds >= _sttPause) SttCutSegment(true);
                else if (_sttTotalSeconds >= SttMaxSeconds) SttCutSegment(_sttHeardSpeech);
                else if (!_sttHeardSpeech && _sttSpeechSeconds == 0 && _sttQuietSeconds >= 0.5)
                {
                    // nothing said yet: keep only half a second before the next word
                    var keep = SttRate;
                    if (_sttSamples.Count > keep) _sttSamples.RemoveRange(0, _sttSamples.Count - keep);
                    _sttTotalSeconds = _sttSamples.Count / (double)SttRate;
                }
            }
        }

        // call with SttLock held: takes what was said so far, and keeps listening
        private static void SttCutSegment(bool transcribe)
        {
            var samples = _sttSamples;
            var speech = _sttSpeechSeconds;
            var peak = _sttPeakRatio;
            _sttSamples = new List<float>(SttRate * 10);
            _sttHeardSpeech = false;
            _sttSpeechSeconds = _sttQuietSeconds = _sttTotalSeconds = _sttPeakRatio = 0;
            if (transcribe && samples.Count >= SttRate / 4 && SttWorthDecoding(speech, peak)) SttDecodeAsync(samples, speech, peak);
        }

        // noise, a cough or a click is not a sentence, but a short clear "yes" or "no" is: a clip with little voiced time
        // is kept only when it is clearly louder than the room
        private static bool SttWorthDecoding(double voicedSeconds, double peakRatio)
        {
            if (voicedSeconds >= SttMinVoicedSeconds) return true;
            return voicedSeconds >= SttShortVoicedSeconds && peakRatio >= SttShortClearRatio;
        }

        // words the model makes up from near-silence, and text that cannot fit into the time that was spoken
        private static bool SttLooksInvented(string text, double voicedSeconds, double peakRatio)
        {
            if (text.Length == 0) return false;
            var words = text.Split(' ', StringSplitOptions.RemoveEmptyEntries);
            var clean = text.Trim().Trim('.', ',', '!', '?', ' ').ToLowerInvariant();
            // voiced time undercounts a little, so the limit is generous (normal speech is 3-5 words a second); faster means words were added
            if (words.Length >= 3 && words.Length / Math.Max(0.4, voicedSeconds + 0.3) > 8) return true;
            // on a quiet or very short clip these are the things the model says when there is only noise
            if (peakRatio < 4 || voicedSeconds < 0.2)
            {
                if (clean is "you" or "thank you" or "thanks for watching" or "thanks" or "bye" or "the" or "uh" or "um" or "hmm") return true;
            }

            return false;
        }

        private static readonly object SttDecodeLock = new();
        private static int _sttDecoding;

        // call with SttLock held
        private static void SttDecodeAsync(List<float> samples, double voicedSeconds = 1, double peakRatio = 99)
        {
            _sttDecoding++;
            var boost = _sttBoost;
            Task.Run(() =>
            {
                string text = "";
                long ms = 0;
                try
                {
                    lock (SttDecodeLock)
                    {
                        var recognizer = SttGetRecognizer();
                        var clock = Stopwatch.StartNew();
                        using var stream = recognizer.CreateStream();
                        var used = SttPrepare(samples, boost);
                        stream.AcceptWaveform(SttRate, used);
                        recognizer.Decode(stream);
                        text = (stream.Result.Text ?? "").Trim();
                        ms = clock.ElapsedMilliseconds;
                        if (SttLooksInvented(text, voicedSeconds, peakRatio)) text = "";
                        SttSaveRecording(samples.ToArray(), used, text, ms);
                    }
                }
                catch (Exception e)
                {
                    _sttError = "Transcribing failed: " + e.Message;
                }

                lock (SttLock)
                {
                    _sttDecoding--;
                    if (text.Length > 0)
                    {
                        _sttResultText = text;
                        _sttResultMs = ms;
                        _sttResultId++;
                    }

                    if (_sttState == "idle") SttTouchIdle();
                }
            });
        }

        // call with SttLock held: the button was pressed. With transcribe the last words are used too.
        private static void SttFinish(bool transcribe)
        {
            var samples = _sttSamples;
            var heard = _sttHeardSpeech && SttWorthDecoding(_sttSpeechSeconds, _sttPeakRatio);
            var voiced = _sttSpeechSeconds;
            var peakNow = _sttPeakRatio;
            _sttSamples = new List<float>();
            _sttLevel = 0;
            SttCloseMic();
            _sttState = "idle";
            if (transcribe && heard && samples.Count >= SttRate / 4) SttDecodeAsync(samples, voiced, peakNow);
            else SttTouchIdle();
        }
    }
}
