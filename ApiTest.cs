using System.Net;
using System.Text.Json;

static class ApiTest {
    public static async Task Run(string origin,string key,string folder) {
        using var client=new HttpClient{BaseAddress=new Uri(origin+"/api/")};
        static void Check(bool success,string what){if(!success)throw new Exception(what);}
        foreach(var path in new[]{"media","deck","cover/test","monitor","icon/files","ping","obs","profiles","notifications?preview=true"})
            Check((await client.GetAsync(path)).StatusCode==HttpStatusCode.Unauthorized,"Authorization "+path);
        client.DefaultRequestHeaders.Add("X-MateMixer",key);
        var ping=await client.GetFromJsonAsync<JsonElement>("ping");
        Check(ping.GetProperty("version").GetString()=="2.2.0"&&!ping.GetProperty("paired").GetBoolean(),"App ping");
        var notices=await client.GetAsync("notifications?preview=true");
        var inbox=await notices.Content.ReadFromJsonAsync<InboxSnapshot>();
        Check(inbox is {State:"off",Items.Length:0}&&notices.Headers.CacheControl?.NoStore==true,"Notifications default private");
        Check((await client.PostAsync("notifications",null)).StatusCode==HttpStatusCode.MethodNotAllowed,"Read-only notifications");
        Check((await client.GetAsync("obs")).StatusCode==HttpStatusCode.Conflict,"OBS opt-in");
        using(var equalizer=new System.Net.WebSockets.ClientWebSocket()){
            equalizer.Options.AddSubProtocol(key);
            equalizer.Options.SetRequestHeader("Origin",origin);
            using var timeout=new CancellationTokenSource(9000);
            await equalizer.ConnectAsync(new Uri(origin.Replace("http://","ws://")+"/spectrum"),timeout.Token);
            var sample=new byte[100];
            int peak=0;
            for(int i=0;i<20;i++){
                var frame=await equalizer.ReceiveAsync(new ArraySegment<byte>(sample),timeout.Token);
                Check(frame.Count==Spectrum.Bands&&frame.MessageType==System.Net.WebSockets.WebSocketMessageType.Binary,"Spectrum size");
                peak=Math.Max(peak,sample.Max());
            }
            await equalizer.CloseAsync(System.Net.WebSockets.WebSocketCloseStatus.NormalClosure,"",timeout.Token);
            Console.WriteLine($"Loopback spectrum: 20 frames of {Spectrum.Bands} bands, peak {peak}/255");
        }
        _=await client.GetFromJsonAsync<PcSample>("monitor");
        foreach(var id in new[]{"files","chrome","music","telegram","spotify","discord","code","chat","steam","unregistered"}){
            var response=await client.GetAsync("icon/"+id);
            if(id=="unregistered")Check(response.StatusCode==HttpStatusCode.NotFound,"Unknown icon");
            if(!response.IsSuccessStatusCode){Console.WriteLine("No icon: "+id);continue;}
            using var png=new MemoryStream(await response.Content.ReadAsByteArrayAsync());
            using var image=new Bitmap(png);
            int visible=0;
            for(int y=0;y<image.Height;y++)for(int x=0;x<image.Width;x++)
                if(image.GetPixel(x,y).A>20)visible++;
            Console.WriteLine($"Icon {id}: {image.Width}px, {visible} visible pixels");
            Check(visible>0,"Empty image");
#if DEBUG
            // Optional public app glyphs for local demo captures; never export
            // process names, active artwork, custom shortcuts or live metrics.
            if(Environment.GetEnvironmentVariable("MATEMIXER_GALLERY")=="1"){
                Directory.CreateDirectory("tests/results/icons");
                File.WriteAllBytes("tests/results/icons/"+id+".png",png.ToArray());
            }
#endif
        }
        await Task.Delay(1000);
        var pc=await client.GetFromJsonAsync<PcSample>("monitor");
        Check(pc?.Cpu is >=0 and <=100 && pc.RamTotal>0 && pc.RamUsed<=pc.RamTotal,"CPU and RAM");
        Console.WriteLine($"Optional sensors: GPU watts {pc!.Gpu?.Power}, CPU °C {pc.CpuTemp}, watts {pc.CpuPower}, FPS {pc.Fps}");
        Console.WriteLine($"CPU {pc!.Cpu}% RAM {pc.RamUsed}/{pc.RamTotal} MiB, GPU {pc.Gpu?.Load}% {pc.Gpu?.Temperature} C, VRAM {pc.Gpu?.Used}/{pc.Gpu?.Total}, RX {pc.Down:F0}, TX {pc.Up:F0}");
        var deck=await client.GetFromJsonAsync<JsonElement>("deck");
        var app=deck.GetProperty("programs")[0].GetProperty("id").GetString()!;
        Check(!deck.ToString().Contains(Environment.ProcessPath!),"Local path leaked");
        using var icon=await client.GetAsync("icon/"+app);
        Check(icon.IsSuccessStatusCode && icon.Content.Headers.ContentType?.MediaType=="image/png","Saved program icon");
        Check((await client.GetAsync("icon/pc_unknown")).StatusCode==HttpStatusCode.NotFound,"Unknown saved program");
        DeckButton valid=new("Пример",app,"files","#123456","🎧");
        var request=new DeckChange(0,[valid]);
        Check((await client.PutAsJsonAsync("deck",request with{Buttons=[valid with{Action="unknown.exe"}]})).StatusCode==HttpStatusCode.BadRequest,"Action validation");
        Check((await client.PutAsJsonAsync("deck",request)).IsSuccessStatusCode,"Save");
        Check((await client.PutAsJsonAsync("deck",request)).StatusCode==HttpStatusCode.Conflict,"Stale edit");
        var updated=await client.GetFromJsonAsync<JsonElement>("deck");
        Check(updated.GetProperty("buttons")[0].Deserialize<DeckButton>(JsonSerializerOptions.Web)==valid,"Roundtrip");
        Check(new DeckStore(folder).Resolve(app)==Environment.ProcessPath,"Program persistence");
        Check(JsonSerializer.Deserialize<DeckButton[]>(File.ReadAllText(Path.Combine(folder,"layout.json")))![0]==valid,"Layout persistence");
        Check((await client.PutAsJsonAsync("deck",new DeckChange(1,null))).IsSuccessStatusCode,"Reset");
        var multi=valid with {Action="macro",Icon="macro",Steps=[new("volumeDown"),new(app,200),new("obsScene",0,"Studio")]};
        foreach(var bad in new DeckStep[][]{[new("macro"),new("next")],[new("unknown.exe"),new("next")],
            [new("next")],[new("next",-1),new("prev")],[new("obsScene"),new("next")],Enumerable.Repeat(new DeckStep("prev",5000),5).ToArray()})
            Check((await client.PutAsJsonAsync("deck",new DeckChange(2,[multi with {Steps=bad}]))).StatusCode==HttpStatusCode.BadRequest,"Macro validation");
        Check((await client.PutAsJsonAsync("deck",new DeckChange(2,[multi]))).IsSuccessStatusCode,"Save macro");
        var macro=await client.GetFromJsonAsync<JsonElement>("deck");
        Check(macro.GetProperty("buttons")[0].GetProperty("steps")[2].GetProperty("scene").GetString()=="Studio","Macro roundtrip");
        Check((await client.PutAsJsonAsync("deck",new DeckChange(3,null))).IsSuccessStatusCode,"Reset macro");
        var rule=new AutoRule("Music","work",true,[new MixValue("out","Master",44,false)]);
        Check((await client.PutAsJsonAsync("profiles",new RuleChange(0,[rule with{App="folder/file"}]))).StatusCode==HttpStatusCode.BadRequest,"Reject path");
        Check((await client.PutAsJsonAsync("profiles",new RuleChange(0,[rule]))).IsSuccessStatusCode,"Add rule");
        Check((await client.PutAsJsonAsync("profiles",new RuleChange(0,[]))).StatusCode==HttpStatusCode.Conflict,"Rule revision");
        Check((await client.PutAsJsonAsync("profiles",new RuleChange(1,[]))).IsSuccessStatusCode,"Remove rule");
        File.Delete(Path.Combine(folder,"auto-profiles.json"));
        Console.WriteLine("Ping, OBS opt-in, profiles, macro validation and roundtrip OK");
        File.Delete(Path.Combine(folder,"layout.json"));File.Delete(Path.Combine(folder,"programs.json"));Directory.Delete(folder);
        Console.WriteLine("Deck: authentication, save, revision, validation, reset OK");
        Check(MediaBridge.ClampPosition(59,10,1,60)==60 && MediaBridge.ClampPosition(1,2,1.5,60)==4,"Position");
        async Task<Playing?> Read(string source="") {
            var json=await client.GetFromJsonAsync<JsonElement>("media?source="+source);
            return json.GetProperty("song").Deserialize<Playing>(JsonSerializerOptions.Web);
        }
        var state=await Read();
        foreach(var source in state?.Sources??[]) {
            for(int i=0;i<3;i++){
                var selected=await Read(source.Id);
                Check(selected?.SourceId==source.Id,"Source");
                if(selected!.HasCover){
                    var data=await client.GetByteArrayAsync("cover/"+selected.Track);
                    Check(data.Length>100&&data[0]==255&&data[1]==216,"Cover JPEG");
                }
                if(i==0)Console.WriteLine($"{source.Name} cover={selected.HasCover} seek={selected.CanSeek} duration={selected.Duration:F1}");
            }
        }
        var stale=await client.PostAsJsonAsync("media",new Transport("stale","seek",1));
        Check(stale.StatusCode is HttpStatusCode.Conflict or HttpStatusCode.NotFound,"Stale track");
        Console.WriteLine("Media: position, sources and stale command OK");
    }
}
