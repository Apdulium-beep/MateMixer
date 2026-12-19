using System.IO.MemoryMappedFiles;
using System.Text;

// Optional read-only integrations with published shared-memory layouts.
// We never enable third-party services, open a process or inject an overlay.
static class ExternalSensors {
    public static (double? Temp,double? Power) Cpu(){
        try{
            using var map=MemoryMappedFile.OpenExisting(@"Global\HWiNFO_SENS_SM2",MemoryMappedFileRights.Read);
            using var view=map.CreateViewAccessor(0,0,MemoryMappedFileAccess.Read);
            return ReadCpu(view,DateTimeOffset.UtcNow.ToUnixTimeSeconds());
        }catch(Exception e) when(e is IOException or UnauthorizedAccessException or ArgumentException){return (null,null);}
    }
    static bool Section(long capacity,uint start,uint stride,uint count,int minStride)=>
        start>=32 && stride>=minStride && stride<=65536 && count<=16384 && start+(long)stride*count<=capacity;

    internal static (double? Temp,double? Power) ReadCpu(MemoryMappedViewAccessor view,long now){
        if(view.Capacity<44 ||view.ReadUInt32(0)!=0x53695748)return (null,null);
        var poll=view.ReadInt64(12);
        if(poll<now-15||poll>now+5)return (null,null);
        uint start=view.ReadUInt32(32),stride=view.ReadUInt32(36),count=view.ReadUInt32(40);
        if(!Section(view.Capacity,start,stride,count,292))return (null,null);
        double? temp=null, watts=null;
        byte[] text=new byte[128];
        for(int i=0;i<count;i++){
            long pos=start+(long)i*stride;
            uint kind=view.ReadUInt32(pos);
            if(kind is not (1 or 5))continue;
            view.ReadArray(pos+12,text,0,128);
            var label=Encoding.ASCII.GetString(text).Split('\0')[0].Trim();
            var value=view.ReadDouble(pos+284);
            if(!double.IsFinite(value))continue;
            if(kind==1 && value is >-30 and <155 &&
                label is "CPU Package" or "CPU (Tctl/Tdie)" or "CPU Die (average)" or "CPU Package Temperature")
                temp??=Math.Round(value,1);
            if(kind==5 && value is >=0 and <2000 &&
                label is "CPU Package Power" or "CPU Package Power (SMU)" or "CPU PPT")
                watts??=Math.Round(value,1);
            if(temp!=null&&watts!=null)break;
        }
        return (temp,watts);
    }
    public static double? Fps(){
        try{
            using var map=MemoryMappedFile.OpenExisting("RTSSSharedMemoryV2",MemoryMappedFileRights.Read);
            using var view=map.CreateViewAccessor(0,0,MemoryMappedFileAccess.Read);
            return ReadFps(view,AutoMix.ForegroundId(),unchecked((uint)Environment.TickCount));
        }catch(Exception e) when(e is IOException or UnauthorizedAccessException or ArgumentException){return null;}
    }
    internal static double? ReadFps(MemoryMappedViewAccessor view,int pid,uint now){
        if(pid<=0||view.Capacity<36||view.ReadUInt32(0)!=0x52545353||view.ReadUInt32(4)>>16!=2)return null;
        uint stride=view.ReadUInt32(8),start=view.ReadUInt32(12),count=view.ReadUInt32(16);
        if(!Section(view.Capacity,start,stride,count,284))return null;
        for(int i=0;i<count;i++){
            long pos=start+(long)i*stride;
            if(view.ReadInt32(pos)!=pid)continue;
            uint t0=view.ReadUInt32(pos+268),t1=view.ReadUInt32(pos+272),frames=view.ReadUInt32(pos+276);
            uint delta=unchecked(t1-t0);
            if(t0==0||delta is 0 or >10000||unchecked(now-t1)>5000)return null;
            double fps=1000d*frames/delta;
            if(fps<=5000)return Math.Round(fps,1);
        }
        return null;
    }
}
