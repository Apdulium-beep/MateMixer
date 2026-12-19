using System.Net;
using System.Text.Json;

static class ApiTest {
    public static async Task Run(string origin,string key,string folder) {
        using var client=new HttpClient{BaseAddress=new Uri(origin+"/api/")};
        static void Check(bool success,string what){if(!success)throw new Exception(what);}
        foreach(var path in new[]{"media","deck","cover/test","monitor","icon/files"})
            Check((await client.GetAsync(path)).StatusCode==HttpStatusCode.Unauthorized,"Authorization "+path);
        client.DefaultRequestHeaders.Add("X-MateMixer",key);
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
