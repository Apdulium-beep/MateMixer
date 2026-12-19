using Windows.Media.Control;
using Windows.Storage.Streams;
using System.Security.Cryptography;
using System.Text;
using Session = Windows.Media.Control.GlobalSystemMediaTransportControlsSession;
using Manager = Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager;
using Status = Windows.Media.Control.GlobalSystemMediaTransportControlsSessionPlaybackStatus;

sealed record Transport(string Track, string Action, double Seconds = 0, string? SourceId=null);
sealed record MediaSourceChoice(string Id,string Name);
sealed record Playing(string Track, string Title, string Artist, string Album, string Source,
    bool PlayingNow, double Position, double Duration, bool CanSeek, double Min, double Max,
    bool HasCover, double Rate, string SourceId, MediaSourceChoice[] Sources);

sealed class MediaBridge
{
    readonly SemaphoreSlim gate = new(1,1);
    Manager? manager;
    string? coverId;
    byte[]? cover;
    long retryArt;
    static string SourceName(string id) {
        if(id.Contains("yandex",StringComparison.OrdinalIgnoreCase)||id.Contains("Яндекс"))return "Яндекс Музыка";
        if(id.Contains("Spotify",StringComparison.OrdinalIgnoreCase))return "Spotify";
        return Path.GetFileNameWithoutExtension(id.Split('!')[0].Split('_')[0]);
    }

    async Task<(Session? session,string sourceId,MediaSourceChoice[] sources)> Current(string? preferred) {
        manager ??= await Manager.RequestAsync();
        var current = manager.GetCurrentSession();
        var sessions=manager.GetSessions().ToList();
        if(sessions.Count==0 && current!=null)sessions.Add(current);
        var sources=sessions.Select((s,i)=>{
            var name=SourceName(s.SourceAppUserModelId);
            int num=sessions.Take(i).Count(x=>x.SourceAppUserModelId==s.SourceAppUserModelId)+1;
            var sid=Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(s.SourceAppUserModelId+"#"+num)))[..16];
            return new MediaSourceChoice(sid,num==1?name:name+" "+num);
        }).ToArray();
        int index=Array.FindIndex(sources,s=>s.Id==preferred);
        if(index<0 && current?.GetPlaybackInfo()?.PlaybackStatus==Status.Playing)
            index=sessions.FindIndex(s=>s.SourceAppUserModelId==current.SourceAppUserModelId && s.GetPlaybackInfo()?.PlaybackStatus==Status.Playing);
        if(index<0)index=sessions.FindIndex(s=>s.GetPlaybackInfo()?.PlaybackStatus==Status.Playing);
        if(index<0)index=sessions.FindIndex(s=>s.SourceAppUserModelId==current?.SourceAppUserModelId);
        if(index<0)index=0;
        if(sessions.Count==0)return (null,"",sources);
        return (sessions[index],sources[index].Id,sources);
    }

    static async Task<byte[]?> Art(IRandomAccessStreamReference? thumb) {
        if(thumb==null)return null;
        using var stream=await thumb.OpenReadAsync();
        if(stream.Size==0 || stream.Size>12*1024*1024)return null;
        using var reader=new DataReader(stream.GetInputStreamAt(0));
        var data=new byte[await reader.LoadAsync((uint)stream.Size)];
        reader.ReadBytes(data);
        using var source=new MemoryStream(data);
        using var image=System.Drawing.Image.FromStream(source);
        double scale=Math.Min(1,720d/Math.Max(image.Width,image.Height));
        using var resized=new Bitmap(image,Math.Max(1,(int)(image.Width*scale)),Math.Max(1,(int)(image.Height*scale)));
        using var jpeg=new MemoryStream();
        resized.Save(jpeg,System.Drawing.Imaging.ImageFormat.Jpeg);
        return jpeg.ToArray();
    }

    public static double ClampPosition(double position,double elapsed,double rate,double duration) =>
        Math.Clamp(position + Math.Max(0,elapsed)*rate,0,duration>0?duration:TimeSpan.MaxValue.TotalSeconds);

    public async Task<Playing?> Read(Transport? command=null,string? preferred=null) {
        await gate.WaitAsync();
        try {
            var (session,sourceId,sources)=await Current(command?.SourceId??preferred);
            if(session==null){coverId=null;cover=null;return null;}
            var meta=await Task.Run(async ()=>await session.TryGetMediaPropertiesAsync());
            var playback=session.GetPlaybackInfo();
            var time=session.GetTimelineProperties();
            var source=session.SourceAppUserModelId;
            var id=Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(
                string.Join("\n",sourceId,meta.Title,meta.Artist,meta.AlbumTitle,meta.TrackNumber))))[..24];
            var start=time.StartTime.TotalSeconds;
            var duration=Math.Max(0,time.EndTime.TotalSeconds-start);
            var min=Math.Clamp(time.MinSeekTime.TotalSeconds-start,0,duration);
            var max=time.MaxSeekTime>time.MinSeekTime ? Math.Clamp(time.MaxSeekTime.TotalSeconds-start,min,duration) : duration;
            var canSeek=playback.Controls.IsPlaybackPositionEnabled && max>min;
            var playing=playback.PlaybackStatus==Status.Playing;
            var rate=playing ? playback.PlaybackRate ?? 1 : 0;
            var age=time.LastUpdatedTime.Year>2000 ? (DateTimeOffset.UtcNow-time.LastUpdatedTime).TotalSeconds : 0;
            var position=ClampPosition(time.Position.TotalSeconds-start,age,rate,duration);
            if(command!=null) {
                if(command.Track!=id)throw new InvalidOperationException();
                bool accepted=command.Action switch {
                    "toggle"=>await session.TryTogglePlayPauseAsync(),
                    "next"=>await session.TrySkipNextAsync(),
                    "prev"=>await session.TrySkipPreviousAsync(),
                    "stop"=>await session.TryStopAsync(),
                    "seek" when canSeek && double.IsFinite(command.Seconds)=>
                        await session.TryChangePlaybackPositionAsync(TimeSpan.FromSeconds(start+Math.Clamp(command.Seconds,min,max)).Ticks),
                    _=>false
                };
                if(!accepted)throw new InvalidOperationException();
            } else if(coverId!=id || (cover==null && Environment.TickCount64>=retryArt)) {
                cover=null;coverId=id;
                try{cover=await Art(meta.Thumbnail);}catch{ /* metadata still usable */ }
                retryArt=Environment.TickCount64+4000;
            }
            return new(id,meta.Title,meta.Artist,meta.AlbumTitle,SourceName(source),playing,position,duration,
                canSeek,min,max,cover!=null && coverId==id,rate,sourceId,sources);
        } catch { manager=null;throw; }
        finally {gate.Release();}
    }

    public async Task<IResult> Cover(string track) {
        await gate.WaitAsync();
        try {return track==coverId && cover!=null ? Results.Bytes(cover,"image/jpeg") : Results.NotFound();}
        finally {gate.Release();}
    }

    public static async Task Probe(){
        var media=new MediaBridge();
        var first=await media.Read();
        foreach(var choice in first?.Sources ?? [new("","")]){
        Playing? state; try{state=await media.Read(preferred:choice.Id);}catch(Exception e){Console.WriteLine(choice.Name+" "+e);continue;}
        Console.WriteLine(state==null ? "No active Windows media session" :
            $"Source={state.Source}, title={!string.IsNullOrEmpty(state.Title)}, art={state.HasCover}, playing={state.PlayingNow}, position={state.Position:F1}/{state.Duration:F1}, seek={state.CanSeek}");
        }
    }
}

