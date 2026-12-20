using Microsoft.Win32;
using Windows.UI.Notifications;
using Windows.UI.Notifications.Management;

enum NoticeMode { Off, Apps, Preview }
sealed record PanelNotice(uint Id,long Time,string App,string Title,string Body);
sealed record InboxSnapshot(string State,PanelNotice[] Items);

// Only the PC user can opt in. Never persist notification contents or ask
// the OS for consent from a request handler. The API has no write operations.
sealed class WindowsInbox(Connections access) {
    static volatile bool locked;
    readonly SemaphoreSlim reading=new(1,1);
    public static void OnSessionSwitch(SessionSwitchReason reason){
        if(reason is SessionSwitchReason.SessionLock or SessionSwitchReason.ConsoleDisconnect or SessionSwitchReason.RemoteDisconnect)
            locked=true;
        if(reason is SessionSwitchReason.SessionUnlock or SessionSwitchReason.ConsoleConnect or SessionSwitchReason.RemoteConnect)
            locked=false;
    }

    static string Clean(string? value,int limit){
        if(string.IsNullOrWhiteSpace(value))return "";
        var text=value.Replace('\r',' ').Replace('\n',' ').Trim();
        if(text.Length<=limit)return text;
        return text[..(char.IsHighSurrogate(text[limit-1])?limit-1:limit)]+"…";
    }
    internal static PanelNotice Format(uint id,long time,string? app,IEnumerable<string> lines,bool preview){
        var name=Clean(app,72);
        if(!preview)return new(id,time,name,"","");
        var parts=lines.Select(x=>Clean(x,420)).Where(x=>x.Length>0).Distinct().Take(5).ToArray();
        return new(id,time,name,Clean(parts.FirstOrDefault(),140),Clean(string.Join(" · ",parts.Skip(1)),420));
    }
    static PanelNotice FromWindows(UserNotification item,bool preview){
        string? name=null;
        // A sender can disappear or have no registered display name.
        try{name=item.AppInfo?.DisplayInfo?.DisplayName;}catch{}
        IEnumerable<string> lines=[];
        if(preview){
            var visual=item.Notification.Visual;
            var binding=visual.GetBinding(KnownNotificationBindings.ToastGeneric)??visual.Bindings.FirstOrDefault();
            if(binding!=null)lines=binding.GetTextElements().Select(part=>part.Text);
        }
        return Format(item.Id,item.CreationTime.ToUnixTimeMilliseconds(),name,lines,preview);
    }
    public async Task<InboxSnapshot> Read(bool preview,CancellationToken cancel){
        var mode=access.Options.Notices;
        if(mode is not (NoticeMode.Apps or NoticeMode.Preview))return new("off",[]);
        if(locked)return new("locked",[]);
        if(!await reading.WaitAsync(1000,cancel))return new("busy",[]);
        try{
            if(access.Options.Notices!=mode||locked)return new("off",[]);
            var listener=UserNotificationListener.Current;
            if(listener.GetAccessStatus()!=UserNotificationListenerAccessStatus.Allowed)return new("denied",[]);
            using var timeout=CancellationTokenSource.CreateLinkedTokenSource(cancel);
            timeout.CancelAfter(3500);
            var active=await listener.GetNotificationsAsync(NotificationKinds.Toast).AsTask(timeout.Token);
            var list=new List<PanelNotice>();
            foreach(var item in active){
                try{list.Add(FromWindows(item,preview&&mode==NoticeMode.Preview));}
                catch{ /* One malformed banner must not block other senders. */ }
            }
            if(access.Options.Notices!=mode||locked)return new("off",[]);
            if(listener.GetAccessStatus()!=UserNotificationListenerAccessStatus.Allowed)return new("denied",[]);
            return new(mode==NoticeMode.Apps?"apps":"ready",list.OrderByDescending(x=>x.Time).Take(20).ToArray());
        }catch(UnauthorizedAccessException){return new("denied",[]);}
        catch(Exception){return new("unavailable",[]);}
        finally{reading.Release();}
    }

    public static void Configure(Form owner,Connections access){
        using var form=new Form{Text="MateMixer  •  Уведомления",ClientSize=new(522,386),
            FormBorderStyle=FormBorderStyle.FixedDialog,MaximizeBox=false,MinimizeBox=false,
            StartPosition=FormStartPosition.CenterParent,Font=owner.Font};
        var mode=new ComboBox{Left=20,Top=55,Width=480,DropDownStyle=ComboBoxStyle.DropDownList};
        mode.Items.AddRange(["Выключено","Только названия приложений и время","Приложения, заголовки и текст уведомлений"]);
        mode.SelectedIndex=Math.Clamp((int)access.Options.Notices,0,2);
        var save=new Button{Left=242,Top=326,Width=124,Height=40,Text="Сохранить"};
        var cancel=new Button{Left=376,Top=326,Width=124,Height=40,Text="Отмена",DialogResult=DialogResult.Cancel};
        var status=new Label{Left=20,Top=241,Width=480,Height=78};
        try{
            var package=Windows.ApplicationModel.Package.Current.Id;
            status.Text="Регистрация Windows  •  "+package.Name+"\nДля показа уведомлений выберите режим и нажмите «Сохранить».";
        }catch{
            status.Text="Приложение запущено без регистрации. Если уведомления не появляются, см. раздел «Уведомления Windows» в README.ru.md.";
        }
        form.Controls.AddRange([
            new Label{Text="Что показывать из центра уведомлений Windows",Left=20,Top=18,Width=482,Height=30},
            mode,new Label{Left=20,Top=102,Width=480,Height=130,Text=
                "Уведомления будут доступны всем, у кого есть действующая ссылка на эту панель. В тексте могут быть личные сообщения и коды. Соединение по Wi-Fi не зашифровано. Используйте USB или доверенную сеть.\n\nУведомления планшета включаются в самом APK."},
            status,save,cancel]);
        form.AcceptButton=save;form.CancelButton=cancel;
        save.Click+=async (_,_)=>{
            var next=(NoticeMode)mode.SelectedIndex;
            save.Enabled=mode.Enabled=false;
            try{
                if(next!=NoticeMode.Off){
                    var result=await UserNotificationListener.Current.RequestAccessAsync();
                    if(form.IsDisposed||!form.Visible)return;
                    if(result!=UserNotificationListenerAccessStatus.Allowed){
                        status.Text="Нет разрешения. В параметрах Windows откройте «Конфиденциальность и защита» → «Уведомления» и проверьте доступ.";
                        return;
                    }
                }
                access.SaveNotices(next);
                form.DialogResult=DialogResult.OK;
            }catch(Exception e){
                if(!form.IsDisposed)status.Text=e is IOException or System.Security.Cryptography.CryptographicException
                    ?"Не удалось сохранить настройки."
                    :"Проверьте доступ в Windows и регистрацию MateMixer. См. раздел «Уведомления Windows» в README.ru.md.";
            }finally{if(!form.IsDisposed)save.Enabled=mode.Enabled=true;}
        };
        form.ShowDialog(owner);
    }
}
