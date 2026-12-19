using NAudio.CoreAudioApi;
using NAudio.Dsp;
using NAudio.Wave;
using System.Net.WebSockets;

// One shared loopback reader for the visible visualizers. Only logarithmic
// band levels leave this process. No audio samples are stored on disk.
sealed class Spectrum : IDisposable
{
    internal const int Bands=32, Block=2048;
    readonly object gate=new();
    readonly byte[] levels=new byte[Bands];
    readonly Complex[] fft=new Complex[Block];
    readonly float[] window=Enumerable.Range(0,Block).Select(i=>(float)FastFourierTransform.HannWindow(i,Block)).ToArray();
    WasapiLoopbackCapture? capture;
    MMDevice? device;
    int position, clients;
    long lastFrame, nextCheck;
    bool stopped;

    internal static void Analyze(Complex[] data,int rate,Span<byte> result) {
        FastFourierTransform.FFT(true,11,data);
        int start=1;
        double limit=Math.Min(18000,rate/2);
        for(int i=0;i<result.Length;i++){
            int end=Math.Min(Block/2,Math.Max(start+1,(int)Math.Round(36*Math.Pow(limit/36,(i+1d)/result.Length)*Block/rate)));
            double peak=0;
            for(int j=start;j<end;j++){
                double p=data[j].X*data[j].X+data[j].Y*data[j].Y;
                if(double.IsFinite(p))peak=Math.Max(peak,p);
            }
            result[i]=(byte)Math.Clamp(Math.Round((10*Math.Log10(peak+1e-12)+82)*255/70),0,255);
            start=end;
        }
    }

    void Fill(object? source,WaveInEventArgs args){
        lock(gate){
            if(source!=capture||capture==null||stopped)return;
            var fmt=capture.WaveFormat;
            var samples=System.Runtime.InteropServices.MemoryMarshal.Cast<byte,float>(args.Buffer.AsSpan(0,args.BytesRecorded));
            for(int i=0;i+fmt.Channels<=samples.Length;i+=fmt.Channels){
                float sum=0;
                for(int channel=0;channel<fmt.Channels;channel++)sum+=samples[i+channel];
                fft[position].X=window[position]*sum/fmt.Channels;
                fft[position++].Y=0;
                if(position!=Block)continue;
                position=0;
                Analyze(fft,fmt.SampleRate,levels);
                lastFrame=Environment.TickCount64;
            }
        }
    }

    // Detach under the lock, dispose outside it because WASAPI can wait for
    // an outstanding DataAvailable callback during shutdown.
    void Update(){
        WasapiLoopbackCapture? old=null;
        MMDevice? prior=null, candidate=null;
        try{
            lock(gate){
                var now=Environment.TickCount64;
                if(!stopped&&clients>0){
                    if(now<nextCheck)return;
                    nextCheck=now+3000;
                    try{
                        using var enumerator=new MMDeviceEnumerator();
                        candidate=enumerator.GetDefaultAudioEndpoint(DataFlow.Render,Role.Multimedia);
                        if(capture?.CaptureState==CaptureState.Capturing && candidate.ID==device?.ID)return;
                    }catch{candidate?.Dispose();candidate=null;}
                }
                old=capture;prior=device;
                capture=null;device=null;position=0;lastFrame=0;
                Array.Clear(levels);
                if(candidate==null)return;
                device=candidate;candidate=null;
                capture=new WasapiLoopbackCapture(device);
                var fmt=capture.WaveFormat;
                capture.WaveFormat=WaveFormat.CreateIeeeFloatWaveFormat(fmt.SampleRate,fmt.Channels);
                capture.DataAvailable+=Fill;
                capture.StartRecording();
            }
        }catch(Exception e) when(e is not OutOfMemoryException){ /* retry on the next device check */ }
        finally{
            try{old?.Dispose();}catch{}
            prior?.Dispose();candidate?.Dispose();
        }
    }

    public async Task Stream(WebSocket socket,CancellationToken cancel,Func<bool> valid){
        lock(gate){if(stopped)return;if(++clients==1)nextCheck=0;}
        try{
            var payload=new byte[Bands];
            var stop=socket.ReceiveAsync(new ArraySegment<byte>(new byte[16]),cancel);
            while(!cancel.IsCancellationRequested&&!stop.IsCompleted&&socket.State==WebSocketState.Open&&valid()){
                Update();
                lock(gate){
                    if(stopped)break;
                    if(capture==null||Environment.TickCount64-lastFrame>190)Array.Clear(payload);
                    else levels.CopyTo(payload,0);
                }
                await socket.SendAsync(payload.AsMemory(),WebSocketMessageType.Binary,true,cancel);
                await Task.WhenAny(stop,Task.Delay(42,cancel));
            }
            if(stop.IsCompletedSuccessfully&&socket.State==WebSocketState.CloseReceived)
                await socket.CloseOutputAsync(WebSocketCloseStatus.NormalClosure,"",cancel);
        }catch(Exception ex) when(ex is WebSocketException or OperationCanceledException or IOException){}
        finally{
            lock(gate)clients--;
            Update();
        }
    }
    public void Dispose(){lock(gate)stopped=true;Update();}
}
