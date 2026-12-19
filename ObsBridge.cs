using System.Net.WebSockets;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

record ObsAction(string Action,string? Scene=null);
record ObsStatus(bool Streaming,bool Recording,bool Paused,string? Current,string[] Scenes);

// OBS WebSocket protocol 5, RPC version 1. Only the PC can select a port or
// supply a password. The tablet never sends an endpoint or a raw RPC name.
sealed class ObsBridge(Connections access) : IDisposable {
    readonly SemaphoreSlim mutex=new(1,1);
    ClientWebSocket? ws;
    PcOptions? current;
    int serial;
    const int MaxReply=1024*1024;
    internal static string? Operation(ObsAction cmd)=>cmd.Action switch{
        "recordStart"=>"StartRecord","recordStop"=>"StopRecord",
        "recordPause"=>"PauseRecord","recordResume"=>"ResumeRecord",
        "streamStart"=>"StartStream","streamStop"=>"StopStream",
        "scene" when !string.IsNullOrWhiteSpace(cmd.Scene)&&cmd.Scene.Length<=256=>"SetCurrentProgramScene",
        _=>null
    };
    public async Task<IResult> Run(ObsAction? command,CancellationToken cancel){
        if(!access.Options.ObsEnabled)return Results.Json(new{error="disabled"},statusCode:409);
        if(command!=null&&Operation(command)==null)return Results.BadRequest();
        using var cts=CancellationTokenSource.CreateLinkedTokenSource(cancel);
        cts.CancelAfter(TimeSpan.FromSeconds(4));
        var token=cts.Token;
        try{await mutex.WaitAsync(token);}
        catch(OperationCanceledException){return Results.StatusCode(503);}
        try{
            var options=access.Options;
            if(!options.ObsEnabled)return Results.Conflict();
            if(ws?.State!=WebSocketState.Open||current!=options)await Connect(options,token);
            if(command!=null){
                await Call(Operation(command)!,command.Action=="scene"?new{sceneName=command.Scene}:new{},token);
                return Results.Ok();
            }
            var scene=await Call("GetSceneList",new{},token);
            var record=await Call("GetRecordStatus",new{},token);
            var stream=await Call("GetStreamStatus",new{},token);
            return Results.Json(new ObsStatus(stream.GetProperty("outputActive").GetBoolean(),
                record.GetProperty("outputActive").GetBoolean(),record.GetProperty("outputPaused").GetBoolean(),
                scene.GetProperty("currentProgramSceneName").GetString(),
                scene.GetProperty("scenes").EnumerateArray().Select(s=>s.GetProperty("sceneName").GetString()??"").ToArray()));
        }catch(UnauthorizedAccessException){
            Disconnect();return Results.Json(new{error="auth"},statusCode:403);
        }catch(InvalidOperationException){
            Disconnect();return Results.Json(new{error="rejected"},statusCode:422);
        }catch(Exception e) when(e is not OutOfMemoryException){
            Disconnect();return Results.Json(new{error="offline"},statusCode:503);
        }finally{mutex.Release();}
    }

    async Task Connect(PcOptions options,CancellationToken token){
        Disconnect();
        ws=new ClientWebSocket();
        ws.Options.Proxy=null;
        await ws.ConnectAsync(new Uri($"ws://127.0.0.1:{options.ObsPort}/"),token);
        var hello=await Read(0,token);
        var login=new Dictionary<string,object>{{"rpcVersion",1},{"eventSubscriptions",0}};
        if(hello.TryGetProperty("authentication",out var auth)){
            static string Digest(string s)=>Convert.ToBase64String(SHA256.HashData(Encoding.UTF8.GetBytes(s)));
            var secret=Digest(options.ObsPassword+auth.GetProperty("salt").GetString());
            login.Add("authentication",Digest(secret+auth.GetProperty("challenge").GetString()));
        }
        await Send(new{op=1,d=login},token);
        await Read(2,token);
        current=options;
    }
    async Task<JsonElement> Call(string name,object data,CancellationToken token){
        string id=(++serial).ToString();
        await Send(new{op=6,d=new{requestType=name,requestId=id,requestData=data}},token);
        var result=await Read(7,token);
        if(result.GetProperty("requestId").GetString()!=id||!result.GetProperty("requestStatus").GetProperty("result").GetBoolean())
            throw new InvalidOperationException();
        return result.TryGetProperty("responseData",out var response)?response:default;
    }
    Task Send(object value,CancellationToken token)=>ws!.SendAsync(new ArraySegment<byte>(JsonSerializer.SerializeToUtf8Bytes(value)),
        WebSocketMessageType.Text,true,token);
    async Task<JsonElement> Read(int op,CancellationToken token){
        var bytes=new byte[8192];
        using var ms=new MemoryStream();
        while(true){
            var frame=await ws!.ReceiveAsync(new ArraySegment<byte>(bytes),token);
            if((int?)frame.CloseStatus==4009)throw new UnauthorizedAccessException();
            if(frame.MessageType!=WebSocketMessageType.Text||ms.Length+frame.Count>MaxReply)throw new IOException();
            ms.Write(bytes,0,frame.Count);
            if(!frame.EndOfMessage)continue;
            using var json=JsonDocument.Parse(ms.ToArray());
            if(json.RootElement.GetProperty("op").GetInt32()!=op)throw new IOException();
            return json.RootElement.GetProperty("d").Clone();
        }
    }
    void Disconnect(){ws?.Dispose();ws=null;current=null;}
    public void Dispose()=>Disconnect();
}
