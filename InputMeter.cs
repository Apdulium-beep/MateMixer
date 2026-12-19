using NAudio.CoreAudioApi;
using NAudio.Wave;
using System.Runtime.InteropServices;

sealed class InputMeter : IDisposable
{
    MMDevice? device;
    WasapiCapture? capture;
    int peak;
    long last;
    public void Start(string id)
    {
        if (device?.ID == id && capture?.CaptureState == CaptureState.Capturing) return;
        Dispose();
        try {
            using var devices = new MMDeviceEnumerator();
            device = devices.GetDevice(id);
            capture = new WasapiCapture(device, true, 30);
            var format = capture.WaveFormat;
            capture.WaveFormat = WaveFormat.CreateIeeeFloatWaveFormat(format.SampleRate, format.Channels);
            capture.DataAvailable += (_, e) => {
                float max = 0;
                foreach (float sample in MemoryMarshal.Cast<byte,float>(e.Buffer.AsSpan(0,e.BytesRecorded)))
                    max = Math.Max(max, Math.Abs(sample));
                int value = (int)(Math.Clamp(max,0,1)*100000);
                int old;
                do { old = Volatile.Read(ref peak); }
                while (value > old && Interlocked.CompareExchange(ref peak,value,old)!=old);
                Interlocked.Exchange(ref last,Environment.TickCount64);
            };
            capture.StartRecording();
        } catch { Dispose(); }
    }
    public double? Read() {
        var value=Interlocked.Exchange(ref peak,0);
        return Environment.TickCount64-Interlocked.Read(ref last)<500 ? value/1000d : null;
    }
    public void Dispose() {
        capture?.Dispose(); capture=null;
        device?.Dispose(); device=null;
        peak=0; last=0;
    }
}
