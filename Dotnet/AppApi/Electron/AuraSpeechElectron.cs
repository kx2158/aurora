namespace VRCX
{
    public partial class AppApi
    {
        /// <summary>Speech to text is only available in the Windows build.</summary>
        public string SttStatus()
        {
            return "{}";
        }

        public void SttDownloadModel()
        {
        }

        public string SttDevices()
        {
            return "[]";
        }

        public void SttSetModel(string id)
        {
        }

        public void SttSetSensitivity(string level)
        {
        }

        public void SttSetPause(double seconds)
        {
        }

        public void SttOpenRecordings()
        {
        }

        public void SttSetBoost(bool on)
        {
        }

        public void SttSetDevice(string name)
        {
        }

        public void SttSetCapture(string mode)
        {
        }

        public void SttStart()
        {
        }

        public void SttStop(bool transcribe)
        {
        }

        public void SttUnload()
        {
        }
    }
}
