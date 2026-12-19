using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text.Json;

record MixValue(string Id,string Name,int Volume,bool Mute);
record AutoRule(string App,string Profile,bool Enabled,MixValue[] Mix);
record RuleChange(int Revision,AutoRule[] Rules);

// A profile is a snapshot of volume controls. Process names are only compared,
// never executed. Reapply just for newly opened sessions, not on every poll.
sealed class AutoMix : IDisposable {
    readonly object gate=new();
    readonly Mixer mixer;
    readonly string file;
    readonly System.Threading.Timer timer;
    readonly HashSet<string> applied=new(StringComparer.Ordinal);
    AutoRule[] rules=[];
    int active=-1,revision;
    bool closed;
    public AutoMix(Mixer mixer,string folder,bool start=true){
        this.mixer=mixer;
        file=Path.Combine(folder,"auto-profiles.json");
        try{
            var saved=JsonSerializer.Deserialize<AutoRule[]>(File.ReadAllText(file));
            if(Valid(saved))rules=saved!;
        }catch(Exception e) when(e is IOException or UnauthorizedAccessException or JsonException){}
        timer=new System.Threading.Timer(_=>Tick());
        if(start)timer.Change(750,1400);
    }
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr handle,out int processId);
    internal static int ForegroundId(){
        GetWindowThreadProcessId(GetForegroundWindow(),out var id);
        return id;
    }
    public static string ForegroundApp(){
        try{
            using var p=Process.GetProcessById(ForegroundId());
            return p.ProcessName;
        }catch{return "";}
    }

    static bool Valid(AutoRule[]? list)=>list is {Length:<=24} &&
        list.All(r=>r!=null && !string.IsNullOrWhiteSpace(r.App)&&r.App.Length<=128 &&
            r.App.Trim()==r.App && r.App.IndexOfAny(Path.GetInvalidFileNameChars())<0 &&
            r.Profile is "game" or "work" or "night" &&
            r.Mix is {Length:>0 and <=128} && r.Mix.All(c=>c!=null&&c.Id is {Length:>0 and <=64}
                &&c.Name is {Length:>0 and <=260}&&c.Volume is >=0 and <=100)) &&
        list.Select(r=>r.App).Distinct(StringComparer.OrdinalIgnoreCase).Count()==list.Length;

    internal static IEnumerable<Command> Compute(AutoRule rule,IEnumerable<Channel> channels,HashSet<string> handled) {
        var current=channels.ToList();
        handled.IntersectWith(current.Select(c=>c.Id));
        foreach(var c in current){
            if(!handled.Add(c.Id))continue;
            var saved=rule.Mix.FirstOrDefault(v=>v.Id==c.Id);
            if(saved==null&&c.Id is not ("mic" or "out"))
                saved=rule.Mix.FirstOrDefault(v=>v.Id is not ("mic" or "out")&&v.Name.Equals(c.Name,StringComparison.OrdinalIgnoreCase));
            if(saved==null)continue;
            if(c.Volume!=saved.Volume)yield return new(c.Id,"volume",saved.Volume);
            if(c.Mute!=saved.Mute&&(c.Id!="mic"||saved.Mute))yield return new(c.Id,"mute",saved.Mute?1:0);
        }
    }

    internal static int Choose(AutoRule[] rules,string focus,Func<string,bool> running){
        int index=Array.FindIndex(rules,r=>r.Enabled&&r.App.Equals(focus,StringComparison.OrdinalIgnoreCase));
        return index>=0?index:Array.FindIndex(rules,r=>r.Enabled&&running(r.App));
    }
    static bool Running(string name){
        var matches=Process.GetProcessesByName(name);
        foreach(var match in matches)match.Dispose();
        return matches.Length!=0;
    }
    void Tick(){
        if(!Monitor.TryEnter(gate))return;
        try{
            if(closed||!rules.Any(r=>r.Enabled))return;
            int index=Choose(rules,ForegroundApp(),Running);
            if(index!=active){active=index;applied.Clear();}
            if(index<0)return;
            foreach(var command in Compute(rules[index],mixer.State(),applied)){
                try{mixer.Apply(command);}
                catch{applied.Remove(command.Id);}
            }
        }catch{ /* A device or process can disappear during a tick. */ }
        finally{Monitor.Exit(gate);}
    }
    public IResult Get(){
        lock(gate)return Results.Json(new{revision,rules,active});
    }
    public IResult Put(RuleChange change){
        lock(gate){
            if(change.Revision!=revision)return Results.Conflict();
            if(!Valid(change.Rules))return Results.BadRequest();
            Directory.CreateDirectory(Path.GetDirectoryName(file)!);
            File.WriteAllText(file+".tmp",JsonSerializer.Serialize(change.Rules));
            File.Move(file+".tmp",file,true);
            rules=change.Rules;revision++;active=-1;applied.Clear();
            return Get();
        }
    }
    public void Dispose(){lock(gate){closed=true;timer.Dispose();}}
}
