using System;
using System.IO;
using System.Text;
using Newtonsoft.Json;
using NLog;

namespace VRCX
{
    public static class JsonFileSerializer
    {
        private static readonly Logger logger = LogManager.GetCurrentClassLogger();

        public static void Serialize<T>(string path, T obj)
        {
            try
            {
                // write next to it and swap, so a crash or a kill halfway never leaves an empty settings file
                var temp = path + ".tmp";
                using (var file = File.Open(temp, FileMode.Create, FileAccess.Write, FileShare.None))
                using (var stream = new StreamWriter(file, Encoding.UTF8))
                using (var writer = new JsonTextWriter(stream))
                {
                    var serializer = Newtonsoft.Json.JsonSerializer.CreateDefault();
                    serializer.Formatting = Formatting.Indented;
                    serializer.Serialize(writer, obj, typeof(T));
                }
                File.Move(temp, path, true);
            }
            catch (Exception ex)
            {
                logger.Error(ex, "Could not save {0}", path);
            }
        }

        public static bool Deserialize<T>(string path, ref T obj) where T : new()
        {
            try
            {
                using (var file = File.Open(path, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete))
                using (var stream = new StreamReader(file, Encoding.UTF8))
                using (var reader = new JsonTextReader(stream))
                {
                    var o = Newtonsoft.Json.JsonSerializer.CreateDefault().Deserialize<T>(reader);
                    if (o == null)
                    {
                        o = new T();
                    }
                    obj = o;
                    return true;
                }
            }
            catch
            {
            }
            return false;
        }
    }
}
