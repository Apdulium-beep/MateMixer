using System.IO.MemoryMappedFiles;
using System.Net;
using System.Net.WebSockets;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using NAudio.Dsp;

// Debug-only. Commands go to a private fixture on a random loopback port.
static class V2Tests {
    static void Check(bool success,string what){if(!success)throw new Exception(what);}
    public static async Task Run(string origin,string key){
        VerifyInbox();
        VerifySpectrum();
        VerifyTelemetry();
        VerifyProfiles();
        await VerifyObsAndPairing();
    }
    static void VerifyInbox(){
        var names=WindowsInbox.Format(42,1234,"  Calendar ",["Private","hidden"],false);
        Check(names is {Id:42,Time:1234,App:"Calendar",Title:"",Body:""},"No message text in app-only mode");
        var full=WindowsInbox.Format(13,1234,null,["Heading","Heading","a\nb","",new string('c',500)],true);
        Check(full is {App:"",Title:"Heading"}&&full.Body.StartsWith("a b · ")&&full.Body.Length<=421,"Notification extraction");
        var clipped=WindowsInbox.Format(1,100,"App",[new string('A',139)+"🎧📬"],true);
        Check(clipped.Title.EndsWith("A…"),"Notification Unicode truncation");
        Console.WriteLine("Notification redaction, line cleanup and preview limits OK");
    }
    static void VerifySpectrum(){
        var block=new Complex[Spectrum.Block];
        var bands=new byte[Spectrum.Bands];
        int Tone(int bin){
            for(int i=0;i<block.Length;i++){
                block[i].Y=0;
                block[i].X=(float)(FastFourierTransform.HannWindow(i,block.Length)*Math.Sin(i*2*Math.PI*bin/block.Length));
            }
            Spectrum.Analyze(block,48000,bands);
            return Array.IndexOf(bands,bands.Max());
        }
        Tone(0);Check(bands.All(x=>x==0),"Silent spectrum");
        int bass=Tone(4),middle=Tone(43),high=Tone(420);
        Check(bass<middle&&middle<high&&bands.Max()>235,"Spectrum frequency order");
        Console.WriteLine($"FFT: silence, 94 Hz, 1008 Hz, 9844 Hz -> bins {bass}, {middle}, {high}");
    }
    static void VerifyTelemetry(){
        using var buffer=MemoryMappedFile.CreateNew(null,4096);
        using var v=buffer.CreateViewAccessor();
        const int time=1738600000;
        v.Write(0,0x53695748);v.Write(12,(long)time);
        v.Write(32,128);v.Write(36,320);v.Write(40,2);
        void Reading(int index,int type,string label,double value){
            int start=128+index*320;
            v.Write(start,type);
            var text=Encoding.ASCII.GetBytes(label);
            v.WriteArray(start+12,text,0,text.Length);
            v.Write(start+284,value);
        }
        Reading(0,1,"CPU Package",62.3);Reading(1,5,"CPU Package Power",44.7);
        Check(ExternalSensors.ReadCpu(v,time)==(62.3,44.7),"Temperature and power");
        Check(ExternalSensors.ReadCpu(v,time+40)==(null,null),"Ignore stale sensors");
        v.Write(40,int.MaxValue);
        Check(ExternalSensors.ReadCpu(v,time)==(null,null),"Bounded sensor table");
        v.Write(0,0x52545353);v.Write(4,0x20007);v.Write(8,400);v.Write(12,64);v.Write(16,1);
        v.Write(64,123);v.Write(64+268,5100);v.Write(64+272,6100);v.Write(64+276,144);
        Check(ExternalSensors.ReadFps(v,123,6200)==144,"FPS");
        Check(ExternalSensors.ReadFps(v,124,6200)==null&&ExternalSensors.ReadFps(v,123,13000)==null,"Inactive FPS");
        Console.WriteLine("Sensor fixtures: RTSS FPS, HWiNFO power and temperature, stale data and bounds OK");
    }
    static void VerifyProfiles(){
        var rule=new AutoRule("Game","game",true,[
            new("out","Master",60,false),new("mic","Mic",40,false),new("old","Music",12,false)]);
        var channels=new List<Channel>{new("out","Master","",64,false,null),new("mic","Mic","",40,true,null)};
        var known=new HashSet<string>();
        var commands=AutoMix.Compute(rule,channels,known).ToArray();
        Check(commands.Length==1&&commands[0]==new Command("out","volume",60),"No mic unmute");
        Check(!AutoMix.Compute(rule,channels,known).Any(),"Manual changes stay");
        channels.Add(new("new","MUSIC","",88,false,null));
        Check(AutoMix.Compute(rule,channels,known).Single()==new Command("new","volume",12),"Late session");
        Check(AutoMix.Choose([rule,rule with{App="Studio"}],"studio",_=>true)==1,"Foreground priority");
        Check(AutoMix.Choose([rule with{Enabled=false}],"Game",_=>true)<0,"Disabled rule");
        Console.WriteLine("Profile precedence, late sessions, manual changes and mic protection OK");
    }

    static async Task VerifyObsAndPairing(){
        var b=WebApplication.CreateSlimBuilder();
        b.Logging.ClearProviders();
        b.WebHost.ConfigureKestrel(k=>k.Listen(IPAddress.Loopback,0));
        await using var mock=b.Build();
        mock.UseWebSockets();
        var called=new List<string>();
        string password=Guid.NewGuid().ToString();
        static string Hash(string s)=>Convert.ToBase64String(SHA256.HashData(Encoding.UTF8.GetBytes(s)));
        mock.MapGet("/",async (HttpContext ctx)=>{
            using var socket=await ctx.WebSockets.AcceptWebSocketAsync();
            var token=ctx.RequestAborted;
            Task Send(object obj)=>socket.SendAsync(new ArraySegment<byte>(JsonSerializer.SerializeToUtf8Bytes(obj)),WebSocketMessageType.Text,true,token);
            async Task<JsonElement> Receive(){
                var bytes=new byte[4096];
                var frame=await socket.ReceiveAsync(new ArraySegment<byte>(bytes),token);
                return JsonSerializer.Deserialize<JsonElement>(bytes.AsSpan(0,frame.Count)).GetProperty("d");
            }
            await Send(new{op=0,d=new{rpcVersion=1,authentication=new{salt="salt",challenge="challenge"}}});
            var login=await Receive();
            if(login.GetProperty("authentication").GetString()!=Hash(Hash(password+"salt")+"challenge")){
                await socket.CloseOutputAsync((WebSocketCloseStatus)4009,"Invalid",token);return;
            }
            await Send(new{op=2,d=new{negotiatedRpcVersion=1}});
            for(int i=0;i<10;i++){
                var req=await Receive();
                string type=req.GetProperty("requestType").GetString()!;
                called.Add(type);
                object response=type switch{
                    "GetSceneList"=>new{currentProgramSceneName="Mix",scenes=new[]{new{sceneName="Mix"},new{sceneName="Desk"}}},
                    "GetStreamStatus"=>new{outputActive=false},
                    "GetRecordStatus"=>new{outputActive=true,outputPaused=true},
                    _=>new{}
                };
                if(type=="SetCurrentProgramScene")Check(req.GetProperty("requestData").GetProperty("sceneName").GetString()=="Desk","Scene name");
                await Send(new{op=7,d=new{requestId=req.GetProperty("requestId").GetString(),requestStatus=new{result=true},responseData=response}});
            }
        });
        await mock.StartAsync();
        int port=new Uri(mock.Urls.Single()).Port;
        var folder=Directory.CreateTempSubdirectory("MateMixerTest-");
        try{
            var config=new Connections(folder.FullName);
            config.Save(true,"127.0.0.1",true,port,password);
            var old=config.QrKey;
            var reload=new Connections(folder.FullName);
            Check(reload.Valid(old)&&!reload.Valid(config.Session)&&reload.Options.ObsPassword==password,"DPAPI and reconnect");
            Check(reload.Options.Notices==NoticeMode.Off,"Sharing should start disabled");
            config.SaveNotices(NoticeMode.Apps);
            Check(config.Valid(old)&&config.Options.ObsPassword==password,"Notifications preserve QR and OBS");
            config.Save(true,"127.0.0.1",true,port,"invalid",true);
            Check(new Connections(folder.FullName).Options.Notices==NoticeMode.Apps,"Stored notification choice survives setup");
            Check(!config.Valid(old)&&config.Valid(config.QrKey),"Key rotation");
            using var obs=new ObsBridge(config);
            Check((await obs.Run(null,default) as IStatusCodeHttpResult)?.StatusCode==403,"Mock OBS rejects wrong password");
            config.Save(false,"127.0.0.1",true,port,password);
            var status=(await obs.Run(null,default) as IValueHttpResult)?.Value as ObsStatus;
            Check(status is {Recording:true,Paused:true,Streaming:false,Current:"Mix"} &&status.Scenes.Length==2,"Mock status");
            Check((await obs.Run(new("notPermitted"),default) as IStatusCodeHttpResult)?.StatusCode==400,"Restricted operation");
            foreach(string action in new[]{"recordStart","recordPause","recordResume","recordStop","streamStart","streamStop","scene"}){
                var result=await obs.Run(new(action,"Desk"),default);
                Check((result as IStatusCodeHttpResult)?.StatusCode==200,action);
            }
            Check(called.SequenceEqual(new[]{"GetSceneList","GetRecordStatus","GetStreamStatus","StartRecord","PauseRecord","ResumeRecord","StopRecord","StartStream","StopStream","SetCurrentProgramScene"}),"RPC sequence");
            Console.WriteLine("Mock OBS 5: authentication, status and 7 control operations OK. Pairing reload and revocation OK");
        }finally{
            await mock.StopAsync();
            File.Delete(Path.Combine(folder.FullName,"connections.bin"));
            folder.Delete();
        }
    }
}
