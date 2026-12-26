using CefSharp;

namespace Neon
{
    public static class JavascriptBindings
    {
        public static void ApplyAppJavascriptBindings(IJavascriptObjectRepository repository)
        {
            repository.NameConverter = null;
            repository.Register("AppApi", Program.AppApiInstance);
            repository.Register("WebApi", WebApi.Instance);
            repository.Register("NeonStorage", NeonStorage.Instance);
            repository.Register("SQLite", SQLite.Instance);
            repository.Register("LogWatcher", LogWatcher.Instance);
            repository.Register("Discord", Discord.Instance);
            repository.Register("AssetBundleManager", AssetBundleManager.Instance);
        }
    }
}
