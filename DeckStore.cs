using System.Text.Json;
using System.Text.RegularExpressions;

record DeckButton(string Label,string Action,string Icon,string Color,string Symbol);
record DeckChange(int Revision,DeckButton[]? Buttons);

sealed class DeckStore
{
    readonly Lock gate=new();
    readonly string folder;
    int revision;
    Dictionary<string,string> programs;
    DeckButton[]? buttons;

    public DeckStore(string folder) {
        this.folder=folder;
        programs=Read<Dictionary<string,string>>("programs")??new();
        buttons=Read<DeckButton[]>("layout");
    }

    T? Read<T>(string name) where T:class {
        try{return JsonSerializer.Deserialize<T>(File.ReadAllText(Path.Combine(folder,name+".json")));}
        catch(Exception ex) when(ex is IOException or JsonException or UnauthorizedAccessException){return null;}
    }
    void Save<T>(string name,T data) {
        Directory.CreateDirectory(folder);
        var file=Path.Combine(folder,name+".json");
        File.WriteAllText(file+".tmp",JsonSerializer.Serialize(data));
        File.Move(file+".tmp",file,true);
    }
    public static readonly string[] BuiltIn=[
        "music","chrome","chat","telegram","discord","steam","spotify","island","code","obsidian",
        "clash","files","sound","settings","calc","notes","toggle","next","prev","stop","volumeUp",
        "volumeDown","mute","micMute"
    ];

    public void AddProgram(string file){
        if(!File.Exists(file) || !new[]{".exe",".lnk"}.Contains(Path.GetExtension(file),StringComparer.OrdinalIgnoreCase))
            throw new ArgumentException("Выберите программу EXE или ярлык LNK.");
        lock(gate){
            if(programs.Values.Contains(file,StringComparer.OrdinalIgnoreCase))return;
            var updated=new Dictionary<string,string>(programs){["pc_"+Guid.NewGuid().ToString("N")]=file};
            Save("programs",updated);
            programs=updated;
        }
    }
    public string Resolve(string id){
        lock(gate)return programs.TryGetValue(id,out var path) ? path : throw new ArgumentException();
    }
    public IResult Get(){
        lock(gate)return Results.Json(new{revision,buttons,programs=programs.Select(p=>new{id=p.Key,label=Path.GetFileNameWithoutExtension(p.Value)}).ToArray()});
    }
    public IResult Put(DeckChange change) {
        lock(gate) {
            if(change.Revision!=revision)return Results.Conflict();
            if(change.Buttons is { } next && (next.Length>128 || next.Any(b=>b==null ||
                string.IsNullOrWhiteSpace(b.Label)|| b.Label.Length>48 ||
                b.Symbol==null || b.Symbol.Length>12 || b.Color==null || !Regex.IsMatch(b.Color,@"^#[a-fA-F0-9]{6}$") ||
                !BuiltIn.Contains(b.Icon) || string.IsNullOrEmpty(b.Action) ||
                !(BuiltIn.Contains(b.Action)||programs.ContainsKey(b.Action)))))return Results.BadRequest();
            Save("layout",change.Buttons);
            buttons=change.Buttons;
            revision++;
            return Get();
        }
    }
}
