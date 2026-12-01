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
