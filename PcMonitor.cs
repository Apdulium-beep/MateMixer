using System.Net.NetworkInformation;
using System.Runtime.InteropServices;
using System.Text;
using Microsoft.Win32;

record VideoSample(string Name, uint? Load, uint? Temperature, long? Used, long? Total, uint? Fan,double? Power);
record PcSample(long Time, string CpuName, int? Cpu, long? RamUsed, long? RamTotal,
    double? Down, double? Up, VideoSample? Gpu,double? CpuTemp,double? CpuPower,double? Fps);

/// Samples lazily, sharing one set of readings among connected panels.
sealed class PcMonitor : IDisposable
{
    const long MiB = 1024 * 1024;
    readonly Lock gate = new();
    readonly Nvidia nvidia = new();
    readonly System.Threading.Timer idleTimer;
    const int IdleMs=12000;
    bool disposed;
    readonly string cpuName;
    PcSample? current;
    ulong previousIdle, previousTotal;
    bool started;
    long lastTime;
    Dictionary<string,(long Rx,long Tx)> previousBytes = new();

    [DllImport("kernel32.dll")]
    static extern bool GetSystemTimes(out ulong idle, out ulong kernel, out ulong user);

    [StructLayout(LayoutKind.Sequential)]
    struct MemoryStatus {
        public uint Size, Load;
        public ulong Total, Available, TotalPage, AvailablePage, TotalVirtual, AvailableVirtual, Extended;
    }
    [DllImport("kernel32.dll")]
    static extern bool GlobalMemoryStatusEx(ref MemoryStatus status);

    public PcMonitor() {
        idleTimer=new System.Threading.Timer(ReleaseIdleGpu);
        cpuName="CPU";
        try {
            cpuName=(Registry.GetValue(@"HKEY_LOCAL_MACHINE\HARDWARE\DESCRIPTION\System\CentralProcessor\0",
                "ProcessorNameString",null) as string)?.Trim() ?? "CPU";
        } catch { }
    }

    int? Cpu() {
        if(!GetSystemTimes(out var idle,out var kernel,out var user))return null;
        ulong total=kernel+user;
        int? result=null;
        if(started && total>previousTotal && idle>=previousIdle)
            result=(int)Math.Clamp(Math.Round(100*(1-(double)(idle-previousIdle)/(total-previousTotal))),0,100);
        previousTotal=total;
        previousIdle=idle;
        started=true;
        return result;
    }

    (double? Down,double? Up) Traffic(double seconds) {
        var next=new Dictionary<string,(long Rx,long Tx)>();
        long rx=0,tx=0;
        bool measured=false;
        try {
            foreach(var nic in NetworkInterface.GetAllNetworkInterfaces()) {
                if(nic.OperationalStatus!=OperationalStatus.Up ||
                    nic.NetworkInterfaceType is not (NetworkInterfaceType.Ethernet or NetworkInterfaceType.Wireless80211 or NetworkInterfaceType.GigabitEthernet))
                    continue;
                try {
                    var bytes=nic.GetIPStatistics();
                    long r=bytes.BytesReceived, t=bytes.BytesSent;
                    next[nic.Id]=(r,t);
                    if(!previousBytes.TryGetValue(nic.Id,out var prior))continue;
                    rx+=Math.Max(0,r-prior.Rx);
                    tx+=Math.Max(0,t-prior.Tx);
                    measured=true;
                }catch(NetworkInformationException){}
            }
        } catch(NetworkInformationException){}
        previousBytes=next;
        if(!measured || seconds<=0)return (null,null);
        return (rx/seconds,tx/seconds);
    }

    public PcSample Read() {
        lock(gate) {
            ObjectDisposedException.ThrowIf(disposed,this);
            var now=Environment.TickCount64;
            if(current!=null && now-lastTime<800)return current;
            if(now-lastTime>5000){started=false;previousBytes.Clear();}
            var cpu=Cpu();
            var traffic=Traffic((now-lastTime)/1000d);
            lastTime=now;
            idleTimer.Change(IdleMs,Timeout.Infinite);
            var mem=new MemoryStatus{Size=(uint)Marshal.SizeOf<MemoryStatus>()};
            bool ok=GlobalMemoryStatusEx(ref mem);
            var sensors=ExternalSensors.Cpu();
            return current=new PcSample(DateTimeOffset.UtcNow.ToUnixTimeMilliseconds(),cpuName,cpu,
                ok?(long)(mem.Total-mem.Available)/MiB:null,ok?(long)mem.Total/MiB:null,
                traffic.Down,traffic.Up,nvidia.Read(),sensors.Temp,sensors.Power,ExternalSensors.Fps());
        }
    }

    // Let a discrete laptop GPU sleep after the last visible graph closes.
    void ReleaseIdleGpu(object? _) {
        lock(gate){
            if(disposed)return;
            var remaining=IdleMs-(Environment.TickCount64-lastTime);
            if(remaining>0)idleTimer.Change((int)remaining,Timeout.Infinite);
            else nvidia.Dispose();
        }
    }

    public void Dispose(){
        lock(gate){
            if(disposed)return;
            disposed=true;
            idleTimer.Dispose();
            nvidia.Dispose();
        }
    }

    // NVML is optional and ships with the NVIDIA driver. Never load a local DLL.
    sealed class Nvidia : IDisposable {
        [StructLayout(LayoutKind.Sequential)] struct Util {public uint Gpu, Memory;}
        [StructLayout(LayoutKind.Sequential)] struct Memory {public ulong Total, Free, Used;}
        const string Lib="nvml.dll";
        [DllImport(Lib),DefaultDllImportSearchPaths(DllImportSearchPath.System32)]
        static extern int nvmlInit_v2();
        [DllImport(Lib),DefaultDllImportSearchPaths(DllImportSearchPath.System32)]
        static extern int nvmlShutdown();
        [DllImport(Lib),DefaultDllImportSearchPaths(DllImportSearchPath.System32)]
        static extern int nvmlDeviceGetHandleByIndex_v2(uint i,out IntPtr device);
        [DllImport(Lib),DefaultDllImportSearchPaths(DllImportSearchPath.System32)]
        static extern int nvmlDeviceGetName(IntPtr device,StringBuilder name,uint length);
        [DllImport(Lib),DefaultDllImportSearchPaths(DllImportSearchPath.System32)]
        static extern int nvmlDeviceGetUtilizationRates(IntPtr device,out Util util);
        [DllImport(Lib),DefaultDllImportSearchPaths(DllImportSearchPath.System32)]
        static extern int nvmlDeviceGetMemoryInfo(IntPtr device,out Memory mem);
        [DllImport(Lib),DefaultDllImportSearchPaths(DllImportSearchPath.System32)]
        static extern int nvmlDeviceGetTemperature(IntPtr device,uint sensor,out uint temp);
        [DllImport(Lib),DefaultDllImportSearchPaths(DllImportSearchPath.System32)]
        static extern int nvmlDeviceGetFanSpeed(IntPtr device,out uint speed);
        [DllImport(Lib),DefaultDllImportSearchPaths(DllImportSearchPath.System32)]
        static extern int nvmlDeviceGetPowerUsage(IntPtr device,out uint milliwatts);
        bool initialized;
        IntPtr device;
        string name="NVIDIA";
        long retry;
        public VideoSample? Read(){
            if(Environment.TickCount64<retry)return null;
            try {
                if(!initialized){
                    if(nvmlInit_v2()!=0){retry=Environment.TickCount64+60000;return null;}
                    initialized=true;
                }
                if(device==IntPtr.Zero){
                    if(nvmlDeviceGetHandleByIndex_v2(0,out device)!=0){retry=Environment.TickCount64+30000;return null;}
                    var buffer=new StringBuilder(128);
                    if(nvmlDeviceGetName(device,buffer,128)==0)name=buffer.ToString();
                }
                var hasMemory=nvmlDeviceGetMemoryInfo(device,out var mem)==0;
                var load=nvmlDeviceGetUtilizationRates(device,out var util)==0 ? util.Gpu : (uint?)null;
                var temp=nvmlDeviceGetTemperature(device,0,out var degrees)==0 ? degrees : (uint?)null;
                var fan=nvmlDeviceGetFanSpeed(device,out var speed)==0 ? speed : (uint?)null;
                if(!hasMemory && load==null && temp==null){device=IntPtr.Zero;retry=Environment.TickCount64+30000;}
                double? watts=null;
                try{if(nvmlDeviceGetPowerUsage(device,out var mw)==0)watts=Math.Round(mw/1000d,1);}
                catch(EntryPointNotFoundException){}
                return new(name,load,temp,hasMemory?(long)mem.Used/MiB:null,hasMemory?(long)mem.Total/MiB:null,fan,watts);
            } catch(Exception e) when(e is DllNotFoundException or EntryPointNotFoundException or BadImageFormatException) {
                retry=long.MaxValue;
                return null;
            }
        }
        public void Dispose(){
            if(!initialized)return;
            try{nvmlShutdown();}
            catch(Exception e) when(e is DllNotFoundException or EntryPointNotFoundException or BadImageFormatException){}
            initialized=false;device=IntPtr.Zero;
        }
    }
}
