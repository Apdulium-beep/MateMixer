using System.Net;
using System.Text.Json;

static class ApiTest {
    public static async Task Run(string origin,string key,string folder) {
        using var client=new HttpClient{BaseAddress=new Uri(origin+"/api/")};
        static void Check(bool success,string what){if(!success)throw new Exception(what);}
        foreach(var path in new[]{"media","deck","cover/test"})
            Check((await client.GetAsync(path)).StatusCode==HttpStatusCode.Unauthorized,"Authorization "+path);
        client.DefaultRequestHeaders.Add("X-MateMixer",key);
        var deck=await client.GetFromJsonAsync<JsonElement>("deck");
        var app=deck.GetProperty("programs")[0].GetProperty("id").GetString()!;
        Check(!deck.ToString().Contains(Environment.ProcessPath!),"Local path leaked");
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
