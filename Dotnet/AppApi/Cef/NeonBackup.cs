using System;
using System.Globalization;
using System.IO;
using System.Linq;

namespace Neon
{
    public partial class AppApi
    {
        /// <summary>
        /// Folder for the automatic database backups (Documents\Neon-backups\auto). Creates it and
        /// keeps only the newest files, so history (time together, online times) can never be lost for good.
        /// </summary>
        public string GetNeonBackupFolder(int keep)
        {
            try
            {
                var docs = Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments);
                var oldRoot = Path.Join(docs, "Aurora-backups");
                var newRoot = Path.Join(docs, "Neon-backups");
                // the app was called Aurora before: move its backups over once
                if (Directory.Exists(oldRoot) && !Directory.Exists(newRoot))
                {
                    try { Directory.Move(oldRoot, newRoot); } catch { }
                }
                var dir = Path.Join(newRoot, "auto");
                Directory.CreateDirectory(dir);
                // the installer makes Neon-backups itself, so most of the time both exist: move what is missing
                if (Directory.Exists(oldRoot))
                    MoveMissing(oldRoot, newRoot);
                foreach (var oldFile in new DirectoryInfo(dir).GetFiles("Aurora-*.sqlite3"))
                {
                    try { oldFile.MoveTo(Path.Join(dir, "Neon-" + oldFile.Name.Substring(7))); } catch { }
                }
                var files = new DirectoryInfo(dir).GetFiles("Neon-*.sqlite3").OrderByDescending(f => f.Name).ToList();
                foreach (var old in files.Skip(Math.Max(3, keep)))
                {
                    try { old.Delete(); } catch { }
                }
                return dir;
            }
            catch
            {
                return "";
            }
        }

        private static string BackupFile(string day) =>
            Path.Join(Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments), "Neon-backups", "auto", $"Neon-{day}.sqlite3");

        /// <summary>
        /// Where to write the copy of this day, or "" when that day already has one. The copy is made under another name first:
        /// a copy that was cut short (Neon closed, disk full) must never pass for a backup.
        /// </summary>
        public string StartNeonBackup(string day)
        {
            if (!DateTime.TryParseExact(day, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out _))
                throw new ArgumentException("not a day: " + day);
            var file = BackupFile(day);
            if (File.Exists(file))
                return "";
            File.Delete(file + ".partial"); // left by a copy that never finished
            return file + ".partial";
        }

        /// <summary>Gives the finished copy its real name. An existing backup is never replaced.</summary>
        public bool FinishNeonBackup(string day)
        {
            var file = BackupFile(day);
            var made = new FileInfo(file + ".partial");
            if (!made.Exists || made.Length == 0 || File.Exists(file))
                return false;
            made.MoveTo(file);
            return true;
        }

        private static void MoveMissing(string from, string to)
        {
            try
            {
                foreach (var file in Directory.GetFiles(from))
                {
                    var target = Path.Join(to, Path.GetFileName(file));
                    if (!File.Exists(target)) File.Move(file, target);
                }
                foreach (var folder in Directory.GetDirectories(from))
                {
                    var target = Path.Join(to, Path.GetFileName(folder));
                    if (Directory.Exists(target)) MoveMissing(folder, target);
                    else Directory.Move(folder, target);
                }
                if (!Directory.EnumerateFileSystemEntries(from).Any()) Directory.Delete(from);
            }
            catch (Exception ex)
            {
                logger.Warn(ex, "Could not move the old backups");
            }
        }
    }
}
