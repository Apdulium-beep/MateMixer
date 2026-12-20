using System.Diagnostics;
using System.Net;
using System.Net.NetworkInformation;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text.Json;
using NAudio.CoreAudioApi;
using QRCoder;
using Microsoft.Win32;
using Application=System.Windows.Forms.Application;

class Program {
 const int Port=48731;
 static readonly string Folder=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"MateMixer");
 static readonly Connections Access=new(Folder);
 static AutoMix? profiles;
 static readonly Mixer mixer=new();
 internal static readonly DeckStore Deck=new(Folder);
 static WebApplication? server;
 static string Asset(string file){
 using var reader=new StreamReader(typeof(Program).Assembly.GetManifestResourceStream("MateMixer."+file)!);
 return reader.ReadToEnd();
 }
 static readonly JsonSerializerOptions json=new(JsonSerializerDefaults.Web);
 static WebApplication Start(string ip,bool test=false,DeckStore? testDeck=null,Connections? testAccess=null,AutoMix? testProfiles=null){
 var access=testAccess??Access;
 var rules=testProfiles??profiles!;
 var b=WebApplication.CreateSlimBuilder(new WebApplicationOptions{Args=[],ContentRootPath=AppContext.BaseDirectory});
 b.Logging.ClearProviders();
 b.WebHost.ConfigureKestrel(k=>{
 if(test){k.Listen(IPAddress.Loopback,0);return;}
 k.ListenLocalhost(Port);if(ip!="127.0.0.1")k.Listen(IPAddress.Parse(ip),Port);});
 var app=b.Build();
 app.UseWebSockets();
 void PanelFile(string path,string file,string type){
 var text=Asset(file);
 app.MapGet(path,(HttpContext ctx)=>{
 ctx.Response.Headers.CacheControl="no-store";
 return Results.Content(text,type+"; charset=utf-8");
 });
 }
 PanelFile("/","panel.html","text/html");
 PanelFile("/panel.css","panel.css","text/css");
 PanelFile("/deck.js","deck.js","text/javascript"); PanelFile("/panel.js","panel.js","text/javascript");
 PanelFile("/player.js","player.js","text/javascript");
 PanelFile("/controls.css","controls.css","text/css");
 PanelFile("/settings.js","settings.js","text/javascript");
 PanelFile("/languages.js","languages.js","text/javascript");
 PanelFile("/themes.css","themes.css","text/css");
 PanelFile("/home.js","home.js","text/javascript");
 PanelFile("/home.css","home.css","text/css");
 PanelFile("/studio.js","studio.js","text/javascript");
 PanelFile("/personal.js","personal.js","text/javascript");
 PanelFile("/locales.js","locales.js","text/javascript");
 PanelFile("/v2.css","v2.css","text/css");
 PanelFile("/motion.css","motion.css","text/css");
 PanelFile("/motion.js","motion.js","text/javascript");
 PanelFile("/dashboard.css","dashboard.css","text/css");
 PanelFile("/dashboard.js","dashboard.js","text/javascript");
 var inbox=new WindowsInbox(access);
 var media=new MediaBridge();
 var monitor=new PcMonitor();
 var obs=new ObsBridge(access);
 var spectrum=new Spectrum();
 app.Lifetime.ApplicationStopped.Register(spectrum.Dispose);
 app.Lifetime.ApplicationStopped.Register(obs.Dispose);
 app.Lifetime.ApplicationStopped.Register(monitor.Dispose);
 var store=testDeck??Deck;
 var api=app.MapGroup("/api");
 api.AddEndpointFilter(async (ctx,next)=>{
 var http=ctx.HttpContext;
 http.Response.Headers.CacheControl="no-store";
 if(!access.Valid(http.Request.Headers["X-MateMixer"].ToString()))return Results.Unauthorized();
 return await next(ctx);
 });
 api.MapGet("/deck",()=>store.Get());
 api.MapGet("/notifications",async (bool? preview,HttpContext http)=>{
 var snapshot=await inbox.Read(preview==true,http.RequestAborted);
 return access.Valid(http.Request.Headers["X-MateMixer"].ToString())?Results.Json(snapshot):Results.Unauthorized();
 });
 api.MapGet("/ping",()=>Results.Json(new{version=typeof(Program).Assembly.GetName().Version!.ToString(3),paired=access.Options.PairKey!=null}));
 api.MapGet("/profiles",()=>rules.Get());
 api.MapPut("/profiles",(RuleChange change)=>rules.Put(change));
 api.MapGet("/obs",(CancellationToken cancel)=>obs.Run(null,cancel));
 api.MapPost("/obs",(ObsAction cmd,HttpContext ctx)=>obs.Run(cmd,ctx.RequestAborted));
 api.MapGet("/monitor",()=>Results.Json(monitor.Read()));
 api.MapGet("/icon/{id}",(string id)=>AppIcons.Get(id,mixer.ProcessPath(id),store));
 api.MapPut("/deck",(DeckChange change)=>store.Put(change));
 api.MapGet("/media",async (string? source)=>{
 try{return Results.Json(new{song=await media.Read(preferred:source)});}
 catch{return Results.StatusCode(503);}
 });
 api.MapGet("/cover/{track}",(string track)=>media.Cover(track));
 api.MapPost("/media",async (Transport cmd)=>{
 try{return await media.Read(cmd)!=null ? Results.Ok() : Results.NotFound();}
 catch{return Results.Conflict();}
 });
 string? Protocol(HttpContext ctx)=>ctx.WebSockets.IsWebSocketRequest &&
 ctx.Request.Headers.Origin.ToString()=="http://"+ctx.Request.Host
 ?ctx.WebSockets.WebSocketRequestedProtocols.FirstOrDefault(access.Valid):null;
 app.MapGet("/spectrum",async (HttpContext ctx)=>{
 var key=Protocol(ctx);
 if(key==null){ctx.Response.StatusCode=403;return;}
 using var ws=await ctx.WebSockets.AcceptWebSocketAsync(key);
 await spectrum.Stream(ws,ctx.RequestAborted,()=>access.Valid(key));
 });
 app.MapGet("/live",async (HttpContext ctx)=>{
 var key=Protocol(ctx);
 if(key==null){ctx.Response.StatusCode=403;return;}
 using var ws=await ctx.WebSockets.AcceptWebSocketAsync(key);
 using var listener=mixer.Listen(); var buf=new byte[2048];
 var token=ctx.RequestAborted;
 var read=ws.ReceiveAsync(new ArraySegment<byte>(buf),token);
 string? error=null;
 while(!token.IsCancellationRequested&&access.Valid(key)){
 var bytes=JsonSerializer.SerializeToUtf8Bytes(new{channels=mixer.State(),error},json);
 error=null;
 await ws.SendAsync(bytes,System.Net.WebSockets.WebSocketMessageType.Text,true,token);
 if(await Task.WhenAny(read,Task.Delay(40,token))==read){
 var r=await read;
 if(!r.EndOfMessage||r.Count==0)return;
 try{mixer.Apply(JsonSerializer.Deserialize<Command>(buf.AsSpan(0,r.Count),json)!);}
 catch{error="Команда не выполнена. Проверьте устройство.";}
 read=ws.ReceiveAsync(new ArraySegment<byte>(buf),token);
 }
 }
 });
 app.Start();return app;
 }
 static async Task Test(){
 var temp=Directory.CreateTempSubdirectory("MateMixer-");
 var store=new DeckStore(temp.FullName);
 store.AddProgram(Environment.ProcessPath!);
 var testAccess=new Connections(temp.FullName);
 var key=testAccess.Session;
 using var testProfiles=new AutoMix(mixer,temp.FullName,false);
 await using var host=Start("127.0.0.1",true,store,testAccess,testProfiles);
 var origin=host.Urls.Single();
 using var http=new HttpClient();
 if(!(await http.GetStringAsync(origin)).Contains("MateMixer"))throw new Exception();
 foreach(var file in new[]{"panel.js","panel.css","deck.js","controls.css","player.js","home.js","home.css","settings.js","themes.css","languages.js","studio.js","personal.js","locales.js","v2.css","motion.js","motion.css","dashboard.js","dashboard.css"})
 if(await http.GetStringAsync(origin+"/"+file)!=Asset(file))throw new Exception(file);
 if((int)(await http.GetAsync(origin+"/live")).StatusCode!=403)throw new Exception();
 if((int)(await http.GetAsync(origin+"/spectrum")).StatusCode!=403)throw new Exception();
#if DEBUG
 await V2Tests.Run(origin,key);
#endif
 await ApiTest.Run(origin,key,temp.FullName);
 using var ws=new System.Net.WebSockets.ClientWebSocket();
 ws.Options.AddSubProtocol(key);ws.Options.SetRequestHeader("Origin",origin);
 await ws.ConnectAsync(new Uri(origin.Replace("http://","ws://")+"/live"),default);
 byte[] buf=new byte[65536];
 var stats=new Dictionary<string,(string Name,double? Max)>();
 using var timeout=new CancellationTokenSource(TimeSpan.FromSeconds(15));
 var clock=new Stopwatch();
 bool errorReceived=false;
 const int frames=100;
 for(int i=0;i<frames;i++){
 int count=0;
 System.Net.WebSockets.WebSocketReceiveResult result;
 do{
 result=await ws.ReceiveAsync(new ArraySegment<byte>(buf,count,buf.Length-count),timeout.Token);
 count+=result.Count;
 }while(!result.EndOfMessage);
 if(i==0)clock.Start();
 using var doc=JsonDocument.Parse(buf.AsMemory(0,count));
 var root=doc.RootElement;
 if(i==1)await ws.SendAsync("{}"u8.ToArray(),System.Net.WebSockets.WebSocketMessageType.Text,true,timeout.Token);
 if(root.GetProperty("error").ValueKind==JsonValueKind.String)errorReceived=true;
 foreach(var c in root.GetProperty("channels").Deserialize<Channel[]>(json)!){
 if(c.Peak is <0 or >100 || c.Volume is <0 or >100)throw new Exception("Invalid level");
 if(!stats.TryGetValue(c.Id,out var prior)||c.Peak>prior.Max||prior.Max==null)stats[c.Id]=(c.Name,c.Peak);
 }
 }
 if(!errorReceived)throw new Exception("Missing command error");
 Console.WriteLine($"{frames} frames, {(frames-1)/clock.Elapsed.TotalSeconds:F1} Hz");
 foreach(var channel in stats.Values)Console.WriteLine($"{channel.Name}  peak={channel.Max}%");
 await ws.CloseOutputAsync(System.Net.WebSockets.WebSocketCloseStatus.NormalClosure,"",timeout.Token);
 }
 [STAThread] static void Main(string[] args){
 if(args.Contains("--identity-test")){
 try{
 var identity=Windows.ApplicationModel.Package.Current.Id;
 Console.WriteLine(identity.FullName);
 Console.WriteLine("Notification access: "+Windows.UI.Notifications.Management.UserNotificationListener.Current.GetAccessStatus());
 if(identity.Name!="Apdulium.MateMixer")Environment.ExitCode=1;
 }catch{Console.WriteLine("No package identity or listener unavailable.");Environment.ExitCode=1;}
 return;
 }
#if TRANSPORT_TEST
 if(args.Contains("--transport-test")){Task.Run(TransportTest.Run).GetAwaiter().GetResult();return;}
#endif
 if(args.Contains("--media-test")){Task.Run(MediaBridge.Probe).GetAwaiter().GetResult();return;}
 if(args.Contains("--test")){
 Task.Run(Test).GetAwaiter().GetResult();return;}
 using var single=new Mutex(true,"Local\\MateMixer48731",out var first);
 if(!first){MessageBox.Show("MateMixer уже работает. Откройте значок в трее.");return;}
 ApplicationConfiguration.Initialize();
 using var autoProfiles=new AutoMix(mixer,Folder);
 profiles=autoProfiles;
 var f=new Form{Text=$"MateMixer {typeof(Program).Assembly.GetName().Version!.ToString(3)}  •  Подключение",ClientSize=new(512,585),FormBorderStyle=FormBorderStyle.FixedSingle,MaximizeBox=false,StartPosition=FormStartPosition.CenterScreen,Font=new Font("Segoe UI",10)};
 var addApp=new Button{Text="+  Добавить программу",Left=20,Top=525,Width=270,Height=40};
 var setup=new Button{Text="Android и OBS",Left=300,Top=525,Width=190,Height=40};
 f.Controls.Add(setup);
 void PickProgram(){
 using var picker=new OpenFileDialog{Title="Выберите программу для MateMixer",Filter="Программы и ярлыки|*.exe;*.lnk",DereferenceLinks=false};
 if(picker.ShowDialog()!=DialogResult.OK)return;
 try{Deck.AddProgram(picker.FileName);MessageBox.Show("На планшете откройте «Команды» → «Добавить». Выберите программу в списке действий.","MateMixer");}
 catch(Exception ex){MessageBox.Show(ex.Message,"MateMixer");}
 }
 addApp.Click+=(_,_)=>PickProgram();
 f.Controls.Add(addApp);
 var list=new ComboBox{Left=20,Top=49,Width=470,DropDownStyle=ComboBoxStyle.DropDownList};
 var qr=new PictureBox{Left=106,Top=87,Width=300,Height=300,SizeMode=PictureBoxSizeMode.Zoom};
 var url=new TextBox{Left=20,Top=394,Width=470,ReadOnly=true};
 var open=new Button{Text="Открыть на ПК",Left=20,Top=433,Width=147,Height=38};
 var copy=new Button{Text="Копировать",Left=177,Top=433,Width=140,Height=38};
 var refresh=new Button{Text="Обновить сети",Left=327,Top=433,Width=163,Height=38};
 using var run=Registry.CurrentUser.CreateSubKey(@"Software\Microsoft\Windows\CurrentVersion\Run");
 var auto=new CheckBox{Text="Запускать при входе в Windows",Left=20,Top=485,Width=270,Checked=run.GetValue("MateMixer")!=null};
 var notices=new Button{Text="Уведомления",Left=300,Top=479,Width=190,Height=38};
 notices.Click+=(_,_)=>WindowsInbox.Configure(f,Access);
 f.Controls.Add(notices);
 SystemEvents.SessionSwitch+=(_,e)=>WindowsInbox.OnSessionSwitch(e.Reason);
 auto.CheckedChanged+=(_,_)=>{if(auto.Checked)run.SetValue("MateMixer","\""+Environment.ProcessPath+"\" --tray");else run.DeleteValue("MateMixer",false);};
 f.Controls.AddRange([new Label{Text="Выберите USB или доверенную домашнюю сеть",Left=20,Top=15,AutoSize=true},list,qr,url,open,copy,refresh,auto]);
 void ShowLink(string ip){
 url.Text=$"http://{ip}:{Port}/#{Access.QrKey}";
 using var ms=new MemoryStream(PngByteQRCodeHelper.GetQRCode(url.Text,QRCodeGenerator.ECCLevel.M,8));
 using var img=Image.FromStream(ms);qr.Image?.Dispose();qr.Image=new Bitmap(img);
 }
 setup.Click+=(_,_)=>{
 if(list.SelectedIndex<0||url.TextLength==0)return;
 var ip=list.SelectedItem!.ToString()!.Split(' ')[0];
 if(Access.Configure(f,ip))ShowLink(ip);
 };
 void Reload(){
 list.Items.Clear();list.Items.Add("127.0.0.1   •   USB (ADB) / этот компьютер");
 foreach(var n in NetworkInterface.GetAllNetworkInterfaces().Where(n=>n.OperationalStatus==OperationalStatus.Up))
 foreach(var a in n.GetIPProperties().UnicastAddresses){
 var x=a.Address.GetAddressBytes();
 if(x.Length==4&&(x[0]==10||x[0]==192&&x[1]==168||x[0]==172&&x[1]>=16&&x[1]<=31))list.Items.Add(a.Address+"   •   "+n.Name);}
 list.SelectedIndex=0;}
 list.SelectedIndexChanged+=(_,_)=>{
 if(list.SelectedIndex<0)return;
 var ip=list.SelectedItem!.ToString()!.Split(' ')[0];
 url.Clear();qr.Image?.Dispose();qr.Image=null;
 try{
 if(server!=null)Task.Run(async()=>{await server.StopAsync(TimeSpan.FromSeconds(1));await server.DisposeAsync();}).GetAwaiter().GetResult();
 server=Task.Run(()=>Start(ip)).GetAwaiter().GetResult();
 ShowLink(ip);
 }catch(Exception e){MessageBox.Show(e.Message);}};
 refresh.Click+=(_,_)=>Reload();
 open.Click+=(_,_)=>Process.Start(new ProcessStartInfo($"http://127.0.0.1:{Port}/#{Access.QrKey}"){UseShellExecute=true});
 copy.Click+=(_,_)=>{if(url.TextLength>0)Clipboard.SetText(url.Text);};
 using var tray=new NotifyIcon{Icon=SystemIcons.Application,Text="MateMixer",Visible=true,ContextMenuStrip=new()};
 void Show(){f.Show();f.WindowState=FormWindowState.Normal;f.Activate();}
 tray.DoubleClick+=(_,_)=>Show();
 tray.ContextMenuStrip.Items.Add("Подключение",null,(_,_)=>Show());
 tray.ContextMenuStrip.Items.Add("Добавить программу…",null,(_,_)=>PickProgram());
 tray.ContextMenuStrip.Items.Add("Уведомления…",null,(_,_)=>{Show();notices.PerformClick();});
 tray.ContextMenuStrip.Items.Add("Выход",null,(_,_)=>Application.Exit());
 f.FormClosing+=(_,e)=>{if(e.CloseReason==CloseReason.UserClosing){e.Cancel=true;f.Hide();}};
 Reload();
 // Only restore an explicitly selected, locally available private address.
 var selected=args.FirstOrDefault(a=>a.StartsWith("--interface=",StringComparison.Ordinal))?.Split('=')[1]??Access.Options.Address;
 if(selected!=null)for(int i=1;i<list.Items.Count;i++)
 if(list.Items[i]!.ToString()!.Split(' ')[0]==selected){list.SelectedIndex=i;break;}
 if(!args.Contains("--tray"))Show();Application.Run();
 }
}
record Command(string Id,string Op,int Value);
record Channel(string Id,string Name,string Detail,int Volume,bool Mute,double? Peak);
class Mixer{
 readonly Lock gate=new();
 readonly List<IDisposable> resources=[];
 readonly List<(Func<Channel> get,Action<Command> set)> rows=[];
 readonly InputMeter input=new();
 readonly Dictionary<string,string> paths=[];
 public string? ProcessPath(string id){lock(gate)return paths.GetValueOrDefault(id);}
 int listeners;
 sealed class Lease(Action release):IDisposable{public void Dispose()=>release();}
 public IDisposable Listen(){
 lock(gate){if(++listeners==1) next=0;}
 return new Lease(()=>{lock(gate){if(--listeners==0)input.Dispose();}});
 }
 long next;
 static int Percent(float x)=>(int)Math.Round(x*100);
 // Preserve soft signals down to the display floor (-60 dBFS = 0.1%).
 // Some drivers expose the volume control but no peak meter.
 static double? Peak(AudioMeterInformation? meter){
 if(meter==null)return null;
 try{
 var value=meter.MasterPeakValue;
 return float.IsFinite(value)?Math.Round(Math.Clamp(value,0f,1f)*100d,3):null;
 }catch(COMException){return null;}
 }
 static AudioMeterInformation? Meter(Func<AudioMeterInformation> get){
 try{return get();}catch(COMException){return null;}catch(InvalidCastException){return null;}
 }
 void Refresh(){
 foreach(var item in resources.AsEnumerable().Reverse())try{item.Dispose();}catch{}
 resources.Clear();rows.Clear();paths.Clear();
 var devices=new MMDeviceEnumerator();resources.Add(devices);
 foreach(var flow in new[]{DataFlow.Render,DataFlow.Capture})try{
 var dev=devices.GetDefaultAudioEndpoint(flow,Role.Multimedia);resources.Add(dev);
 var v=dev.AudioEndpointVolume;
 var mic=flow==DataFlow.Capture;
 string name=dev.FriendlyName;
 if(mic&&listeners>0)input.Start(dev.ID);
 var deviceMeter=Meter(()=>dev.AudioMeterInformation);
 rows.Add((()=>new(mic?"mic":"out",mic?"Микрофон":"Общий",name,Percent(v.MasterVolumeLevelScalar),v.Mute,mic ? (v.Mute ? 0 : input.Read() ?? Peak(deviceMeter)) : Peak(deviceMeter)),
 c=>{if(c.Op=="volume")v.MasterVolumeLevelScalar=c.Value/100f;else v.Mute=c.Value!=0;}));
 if(mic)continue;
 var manager=dev.AudioSessionManager;manager.RefreshSessions();
 var sessions=manager.Sessions;
 for(int i=0;i<sessions.Count;i++)try{
 var s=sessions[i];resources.Add(s);
 if((int)s.State==2)continue;
 var pid=(int)s.GetProcessID;
 string title="Система";
 var id=Convert.ToHexString(SHA256.HashData(System.Text.Encoding.UTF8.GetBytes(s.GetSessionInstanceIdentifier)))[..16];
 if(pid!=0){
 using var process=Process.GetProcessById(pid);
 title=process.ProcessName;
 try{if(process.MainModule?.FileName is string path)paths[id]=path;}
 catch(System.ComponentModel.Win32Exception){}catch(InvalidOperationException){}
 }
 var sv=s.SimpleAudioVolume;
 var sessionMeter=Meter(()=>s.AudioMeterInformation);
 rows.Add((()=>new(id,title,"Приложение",Percent(sv.Volume),sv.Mute,Peak(sessionMeter)),
 c=>{if(c.Op=="volume")sv.Volume=c.Value/100f;else sv.Mute=c.Value!=0;}));
 }catch{}
 }catch{}
 next=Environment.TickCount64+3000;
 }
 public List<Channel> State(){
 lock(gate){
 if(Environment.TickCount64>=next)Refresh();
 List<Channel> result=[];
 foreach(var row in rows)try{result.Add(row.get());}catch{}
 return result.OrderBy(x=>x.Id=="out"?0:x.Id=="mic"?1:2).ToList();}
 }
 [DllImport("user32.dll")]static extern void keybd_event(byte key,byte scan,uint flags,nuint extra);
 public void Apply(Command c){
 lock(gate){
 if(c.Op=="media"&&c.Value is 176 or 177 or 178 or 179){keybd_event((byte)c.Value,0,0,0);keybd_event((byte)c.Value,0,2,0);return;}
 if(c.Op=="launch"){
 Launcher.Open(c.Id);return;} if(c.Op is not ("volume" or "mute")||c.Value is <0 or >100)throw new ArgumentException();
 rows.First(r=>r.get().Id==c.Id).set(c);
 }}
}






