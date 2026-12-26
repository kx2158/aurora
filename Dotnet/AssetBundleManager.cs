using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Net;
using System.Security.Cryptography;
using System.Text;
using NLog;

namespace VRCX
{
    public class AssetBundleManager
    {
        public static readonly AssetBundleManager Instance;
        private static readonly Logger logger = LogManager.GetCurrentClassLogger();

        static AssetBundleManager()
        {
            Instance = new AssetBundleManager();
        }

        public string GetAssetId(string id, string variant = "")
        {
            using var sha256 = SHA256.Create();
            var hash = sha256.ComputeHash(Encoding.UTF8.GetBytes(id + variant));
            var idHex = new StringBuilder(hash.Length * 2);
            foreach (var b in hash)
            {
                idHex.Append($"{b:x2}");
            }
            return idHex.ToString().ToUpper().Substring(0, 16);
        }

        public string GetAssetVersion(int version, int variantVersion = 0)
        {
            var versionHex = string.Empty;
            var variantVersionBytes = BitConverter.GetBytes(variantVersion);
            foreach (var b in variantVersionBytes)
            {
                versionHex += b.ToString("X2");
            }
            var versionBytes = BitConverter.GetBytes(version);
            foreach (var b in versionBytes)
            {
                versionHex += b.ToString("X2");
            }

            return versionHex.PadLeft(32, '0').ToLowerInvariant();
        }

        public (int, int) ReverseHexToDecimal(string hexString)
        {
            if (hexString.Length != 32)
                return (0, 0); // it's cooked

            try
            {
                var variantVersionHexString = hexString.Substring(0, 8); // 0..8
                var versionHexString = hexString.Substring(24, 8); // 24..32
                var versionBytes = new byte[4];
                var variantVersionBytes = new byte[4];
                for (var i = 0; i < 4; i++)
                {
                    var versionValue = Convert.ToInt32(versionHexString.Substring(i * 2, 2), 16);
                    versionBytes[i] = (byte)versionValue;
                    var variantVersionValue = Convert.ToInt32(variantVersionHexString.Substring(i * 2, 2), 16);
                    variantVersionBytes[i] = (byte)variantVersionValue;
                }
                var version = BitConverter.ToInt32(versionBytes, 0);
                var variantVersion = BitConverter.ToInt32(variantVersionBytes, 0);
                return (version, variantVersion);
            }
            catch (Exception ex)
            {
                logger.Error($"Failed to convert hex to decimal: {hexString} {ex}");
                return (0, 0); // it's cooked
            }
        }

        public string GetVRChatCacheLocation()
        {
            return Program.AppApiInstance.GetVRChatCacheLocation();
        }

        /// <summary>
        /// Gets the full location of the VRChat cache for a specific asset bundle.
        /// </summary>
        /// <param name="id">The ID of the asset bundle.</param>
        /// <param name="version">The version of the asset bundle.</param>
        /// <param name="variant">The variant of the asset bundle.</param>
        /// <param name="variantVersion">The version of the variant of the asset bundle.</param>
        /// <returns>The full location of the VRChat cache for the specified asset bundle.</returns>
        public string GetVRChatCacheFullLocation(string id, int version, string variant = "", int variantVersion = 0)
        {
            var cachePath = GetVRChatCacheLocation();
            var idHash = GetAssetId(id, variant);
            var topDir = Path.Join(cachePath, idHash);
            var versionLocation = GetAssetVersion(version, variantVersion);
            if (!Directory.Exists(topDir))
                return Path.Join(topDir, versionLocation);
            var versionSearchPattern = string.Concat("*", versionLocation.AsSpan(16));
            var dirs = Directory.GetDirectories(topDir, versionSearchPattern);
            if (dirs.Length > 0)
                return dirs.OrderByDescending(dir => ReverseHexToDecimal(Path.GetFileName(dir)).Item2).First();

            return Path.Join(topDir, versionLocation);
        }

        /// <summary>
        /// Checks the VRChat cache for a specific asset bundle.
        /// </summary>
        /// <param name="id">The ID of the asset bundle.</param>
        /// <param name="version">The version of the asset bundle.</param>
        /// <param name="variant">The variant of the asset bundle.</param>
        /// <param name="variantVersion">The version of the variant of the asset bundle.</param>
        /// <returns>A Tuple containing the file size, lock status and path of the asset bundle.</returns>
        public Tuple<long, bool, string> CheckVRChatCache(string id, int version, string variant, int variantVersion)
        {
            long fileSize = -1;
            var isLocked = false;
            var fullLocation = GetVRChatCacheFullLocation(id, version);
            if (!Directory.Exists(fullLocation))
                fullLocation = GetVRChatCacheFullLocation(id, version, variant, variantVersion);

            var fileLocation = Path.Join(fullLocation, "__data");
            var cachePath = string.Empty;
            if (File.Exists(fileLocation))
            {
                cachePath = fullLocation;
                var data = new FileInfo(fileLocation);
                fileSize = data.Length;
            }
            if (File.Exists(Path.Join(fullLocation, "__lock")))
            {
                isLocked = true;
            }
            return new Tuple<long, bool, string>(fileSize, isLocked, cachePath);
        }

        /// <summary>
        /// Deletes the cache directory for a specific asset bundle.
        /// </summary>
        /// <param name="id">The ID of the asset bundle to delete.</param>
        /// <param name="version">The version of the asset bundle to delete.</param>
        /// <param name="variant">The variant of the asset bundle to delete.</param>
        /// <param name="variantVersion">The version of the variant of the asset bundle to delete.</param>
        public void DeleteCache(string id, int version, string variant, int variantVersion)
        {
            var path = GetVRChatCacheFullLocation(id, version);
            if (Directory.Exists(path))
                Directory.Delete(path, true);

            path = GetVRChatCacheFullLocation(id, version, variant, variantVersion);
            if (Directory.Exists(path))
                Directory.Delete(path, true);
        }

        /// <summary>
        /// Deletes the entire VRChat cache directory.
        /// </summary>
        public void DeleteAllCache()
        {
            var cachePath = GetVRChatCacheLocation();
            if (Directory.Exists(cachePath))
            {
                // the avatar hider's placeholders are read-only, and Windows refuses to delete those with the folder
                foreach (var file in Directory.GetFiles(cachePath))
                    ClearReadOnly(file);
                Directory.Delete(cachePath, true);
                Directory.CreateDirectory(cachePath);
            }
        }

        /// <summary>
        /// Removes empty directories from the VRChat cache directory and deletes old versions of cached asset bundles.
        /// </summary>
        public List<string> SweepCache()
        {
            var output = new List<string>();
            var cachePath = GetVRChatCacheLocation();
            if (!Directory.Exists(cachePath))
                return output;
            var directories = new DirectoryInfo(cachePath);
            var cacheDirectories = directories.GetDirectories();
            foreach (var cacheDirectory in cacheDirectories)
            {
                // var versionDirectories = cacheDirectory.GetDirectories().OrderBy(d => ReverseHexToDecimal(d.Name)).ToArray();
                var versionDirectories =
                    cacheDirectory.GetDirectories().OrderBy(d => d.LastWriteTime).ToArray();
                for (var index = 0; index < versionDirectories.Length; index++)
                {
                    var versionDirectory = versionDirectories[index];
                    if (versionDirectory.GetDirectories().Length + versionDirectory.GetFiles().Length == 0)
                    {
                        versionDirectory.Delete(); // delete empty directory
                        continue;
                    }

                    if (index == versionDirectories.Length - 1)
                        continue; // skip last version

                    if (File.Exists(Path.Join(versionDirectory.FullName, "__lock")))
                        continue; // skip locked version

                    versionDirectory.Delete(true);
                    output.Add($"{cacheDirectory.Name}\\{versionDirectory.Name}");
                }

                if (cacheDirectory.GetDirectories().Length + cacheDirectory.GetFiles().Length == 0)
                    cacheDirectory.Delete(); // delete empty directory
            }

            return output;
        }

        /// <summary>
        /// Returns the size of the VRChat cache directory in bytes.
        /// </summary>
        /// <returns>The size of the VRChat cache directory in bytes.</returns>
        public long GetCacheSize()
        {
            var cachePath = GetVRChatCacheLocation();

            if (!Directory.Exists(cachePath)) return 0;

            return DirSize(new DirectoryInfo(cachePath));
        }


        /// <summary>
        /// Recursively calculates the size of a directory and all its subdirectories.
        /// </summary>
        /// <param name="d">The directory to calculate the size of.</param>
        /// <returns>The size of the directory and all its subdirectories in bytes.</returns>
        public long DirSize(DirectoryInfo d)
        {
            long size = 0;
            var files = d.GetFiles("*.*", SearchOption.AllDirectories);
            foreach (var file in files)
            {
                size += file.Length;
            }
            return size;
        }

        // ---------------------------------------------------------------
        // Avatar hider: lock cache entries so a file never gets created.
        // A blocked entry is a read-only FILE named like the cache folder,
        // so VRChat/Unity cannot create the folder (and bundle) there.
        // ---------------------------------------------------------------

        private static readonly System.Text.RegularExpressions.Regex HashRegex =
            new System.Text.RegularExpressions.Regex("^[0-9A-F]{16}$");

        private const string BlockMarker = "AURORA-BLOCKED";

        private static bool IsBlockedPlaceholder(string path)
        {
            try
            {
                var fi = new FileInfo(path);
                if (!fi.Exists || fi.Length > 64) return false;
                return File.ReadAllText(path).StartsWith(BlockMarker, StringComparison.Ordinal);
            }
            catch { return false; }
        }

        private static void ClearReadOnly(string path)
        {
            try { File.SetAttributes(path, FileAttributes.Normal); } catch { }
        }

        /// <summary>
        /// Lists top-level cache entries as JSON: hash, sizeBytes, lastWriteUtc (ISO), versionCount, blocked.
        /// </summary>
        public string ListCacheEntries()
        {
            var list = new List<Dictionary<string, object>>();
            var cachePath = GetVRChatCacheLocation();
            if (!Directory.Exists(cachePath)) return "[]";

            foreach (var entry in new DirectoryInfo(cachePath).GetFileSystemInfos())
            {
                var name = entry.Name.ToUpperInvariant();
                if (!HashRegex.IsMatch(name)) continue;
                try
                {
                    if (entry is DirectoryInfo dir)
                    {
                        long size = 0;
                        DateTime last = dir.LastWriteTimeUtc;
                        foreach (var f in dir.GetFiles("*", SearchOption.AllDirectories))
                        {
                            size += f.Length;
                            if (f.LastWriteTimeUtc > last) last = f.LastWriteTimeUtc;
                        }
                        list.Add(new Dictionary<string, object>
                        {
                            ["hash"] = name,
                            ["sizeBytes"] = size,
                            ["lastWriteUtc"] = last.ToString("o"),
                            ["versionCount"] = dir.GetDirectories().Length,
                            ["blocked"] = false
                        });
                    }
                    else if (IsBlockedPlaceholder(entry.FullName))
                    {
                        list.Add(new Dictionary<string, object>
                        {
                            ["hash"] = name,
                            ["sizeBytes"] = 0L,
                            ["lastWriteUtc"] = entry.LastWriteTimeUtc.ToString("o"),
                            ["versionCount"] = 0,
                            ["blocked"] = true
                        });
                    }
                }
                catch (Exception ex)
                {
                    logger.Warn(ex, "ListCacheEntries skipped {0}", name);
                }
            }
            return Newtonsoft.Json.JsonConvert.SerializeObject(list);
        }

        /// <summary>
        /// Deletes the cache folder for this hash (if any) and replaces it with a read-only placeholder file.
        /// Returns "ok", "ok-pending" (folder could not be fully removed yet), or "error: ...".
        /// </summary>
        public string BlockCacheEntry(string hash)
        {
            hash = (hash ?? "").ToUpperInvariant();
            if (!HashRegex.IsMatch(hash)) return "error: invalid hash";
            var cachePath = GetVRChatCacheLocation();
            if (!Directory.Exists(cachePath)) return "error: cache folder not found";
            var target = Path.Combine(cachePath, hash);

            try
            {
                if (File.Exists(target))
                {
                    if (IsBlockedPlaceholder(target)) return "ok";
                    return "error: unexpected file in the way";
                }

                if (Directory.Exists(target))
                {
                    // wipe everything that can be wiped, even while VRChat is running
                    try
                    {
                        foreach (var f in Directory.GetFiles(target, "*", SearchOption.AllDirectories))
                        {
                            ClearReadOnly(f);
                            try { File.Delete(f); } catch { }
                        }
                    }
                    catch { }

                    try
                    {
                        Directory.Delete(target, true);
                    }
                    catch
                    {
                        // still in use: move the whole folder out of the way so the name is free for the placeholder
                        var parked = target + ".aurora-old";
                        try
                        {
                            if (Directory.Exists(parked)) { try { Directory.Delete(parked, true); } catch { } }
                            if (Directory.Exists(parked)) parked = target + "." + DateTime.UtcNow.Ticks + ".aurora-old";
                            Directory.Move(target, parked);
                        }
                        catch (Exception ex)
                        {
                            logger.Warn(ex, "BlockCacheEntry: could not remove or move {0} (in use)", hash);
                            return "ok-pending";
                        }
                    }
                }

                File.WriteAllText(target, BlockMarker);
                File.SetAttributes(target, FileAttributes.ReadOnly | FileAttributes.Hidden);
                return "ok";
            }
            catch (Exception ex)
            {
                logger.Error(ex, "BlockCacheEntry failed for {0}", hash);
                return "error: " + ex.Message;
            }
        }

        /// <summary>
        /// Removes our placeholder for this hash. Never touches a real cache folder.
        /// </summary>
        public string UnblockCacheEntry(string hash)
        {
            hash = (hash ?? "").ToUpperInvariant();
            if (!HashRegex.IsMatch(hash)) return "error: invalid hash";
            var target = Path.Combine(GetVRChatCacheLocation(), hash);
            try
            {
                if (File.Exists(target) && IsBlockedPlaceholder(target))
                {
                    ClearReadOnly(target);
                    File.Delete(target);
                }
                return "ok";
            }
            catch (Exception ex)
            {
                return "error: " + ex.Message;
            }
        }

        /// <summary>Deletes folders that were moved aside by BlockCacheEntry once nothing uses them anymore.</summary>
        private void CleanParkedFolders()
        {
            try
            {
                var cachePath = GetVRChatCacheLocation();
                if (!Directory.Exists(cachePath)) return;
                foreach (var dir in Directory.GetDirectories(cachePath, "*.aurora-old"))
                {
                    try
                    {
                        foreach (var f in Directory.GetFiles(dir, "*", SearchOption.AllDirectories)) ClearReadOnly(f);
                        Directory.Delete(dir, true);
                    }
                    catch { }
                }
            }
            catch { }
        }

        /// <summary>
        /// Reports whether each hash is really locked right now. JSON object hash -> "active" (placeholder in place),
        /// "pending" (a real cache folder is still there, usually because VRChat is using it) or "none".
        /// </summary>
        public string GetBlockStates(string hashesJson)
        {
            var states = new Dictionary<string, string>();
            try
            {
                var cachePath = GetVRChatCacheLocation();
                var hashes = Newtonsoft.Json.JsonConvert.DeserializeObject<List<string>>(hashesJson) ?? new List<string>();
                foreach (var h in hashes)
                {
                    var hash = (h ?? "").ToUpperInvariant();
                    if (!HashRegex.IsMatch(hash)) continue;
                    var target = Path.Combine(cachePath, hash);
                    if (File.Exists(target) && IsBlockedPlaceholder(target)) states[hash] = "active";
                    else if (Directory.Exists(target)) states[hash] = "pending";
                    else states[hash] = "none";
                }
            }
            catch (Exception ex)
            {
                logger.Error(ex, "GetBlockStates failed");
            }
            return Newtonsoft.Json.JsonConvert.SerializeObject(states);
        }

        /// <summary>
        /// Guard: makes sure every hash in the JSON array has a placeholder. Returns JSON {locked, pending, errors}.
        /// </summary>
        public string EnsureBlocked(string hashesJson)
        {
            int locked = 0, pending = 0, errors = 0;
            try
            {
                CleanParkedFolders();
                var hashes = Newtonsoft.Json.JsonConvert.DeserializeObject<List<string>>(hashesJson) ?? new List<string>();
                foreach (var h in hashes)
                {
                    var r = BlockCacheEntry(h);
                    if (r == "ok") locked++;
                    else if (r == "ok-pending") pending++;
                    else errors++;
                }
            }
            catch (Exception ex)
            {
                logger.Error(ex, "EnsureBlocked failed");
                errors++;
            }
            return Newtonsoft.Json.JsonConvert.SerializeObject(new { locked, pending, errors });
        }

        /// <summary>
        /// Batch-computes cache folder names. Input JSON: [{"id":"file_...","variant":""}]. Output: [{"id","variant","hash"}].
        /// </summary>
        public string GetAssetIds(string itemsJson)
        {
            var result = new List<Dictionary<string, string>>();
            try
            {
                var items = Newtonsoft.Json.JsonConvert.DeserializeObject<List<Dictionary<string, string>>>(itemsJson)
                            ?? new List<Dictionary<string, string>>();
                foreach (var it in items)
                {
                    it.TryGetValue("id", out var id);
                    it.TryGetValue("variant", out var variant);
                    if (string.IsNullOrEmpty(id)) continue;
                    result.Add(new Dictionary<string, string>
                    {
                        ["id"] = id,
                        ["variant"] = variant ?? "",
                        ["hash"] = GetAssetId(id, variant ?? "")
                    });
                }
            }
            catch (Exception ex)
            {
                logger.Error(ex, "GetAssetIds failed");
            }
            return Newtonsoft.Json.JsonConvert.SerializeObject(result);
        }
    }
}
