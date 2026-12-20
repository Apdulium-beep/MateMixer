using System.Security.Cryptography;
using System.Text.Json;

sealed record PcOptions(string? PairKey=null,string? Address=null,bool ObsEnabled=false,int ObsPort=4455,string ObsPassword="",NoticeMode Notices=NoticeMode.Off);

sealed class Connections {
    readonly string file;
    volatile PcOptions options=new();
    public PcOptions Options=>options;
    public string Session {get;}=NewKey();
    public string QrKey=>options.PairKey??Session;
    static string NewKey()=>Convert.ToHexString(RandomNumberGenerator.GetBytes(24));
    public Connections(string folder){
        file=Path.Combine(folder,"connections.bin");
        try{
            var json=ProtectedData.Unprotect(File.ReadAllBytes(file),null,DataProtectionScope.CurrentUser);
            options=JsonSerializer.Deserialize<PcOptions>(json)??new();
        }catch(Exception e) when(e is IOException or UnauthorizedAccessException or CryptographicException or JsonException){}
    }
    public bool Valid(string? key)=>key is {Length:48}&&(key==Session||key==options.PairKey);
    public void Save(bool remember,string address,bool obs,int port,string password,bool rotate=false){
        Write(new PcOptions(remember?(rotate?NewKey():options.PairKey??NewKey()):null,
            remember?address:null,obs,port,obs?password:"",options.Notices));
    }
    public void SaveNotices(NoticeMode mode)=>Write(options with {Notices=mode});
    private void Write(PcOptions updated){
        Directory.CreateDirectory(Path.GetDirectoryName(file)!);
        File.WriteAllBytes(file+".tmp",ProtectedData.Protect(JsonSerializer.SerializeToUtf8Bytes(updated),null,DataProtectionScope.CurrentUser));
        File.Move(file+".tmp",file,true);
        options=updated;
    }
    public bool Configure(Form owner,string address){
        var current=options;
        using var form=new Form{Text="MateMixer  •  Android и OBS",ClientSize=new(522,430),
            FormBorderStyle=FormBorderStyle.FixedDialog,MaximizeBox=false,MinimizeBox=false,
            StartPosition=FormStartPosition.CenterParent,Font=owner.Font};
        var pair=new CheckBox{Left=20,Top=15,Width=480,Height=32,Text="Постоянный QR-код и автоподключение к этому ПК",
            Checked=current.PairKey!=null};
        var rotate=new CheckBox{Left=20,Top=123,Width=480,Height=30,Text="Отозвать прежний постоянный ключ и создать новый",Enabled=pair.Checked};
        pair.CheckedChanged+=(_,_)=>rotate.Enabled=pair.Checked;
        var obs=new CheckBox{Left=20,Top=169,Width=480,Height=28,Text="Управлять OBS Studio с планшета",Checked=current.ObsEnabled};
        var port=new NumericUpDown{Left=20,Top=237,Width=110,Minimum=1,Maximum=65535,Value=Math.Clamp(current.ObsPort,1,65535)};
        var password=new TextBox{Left=146,Top=237,Width=347,UseSystemPasswordChar=true,MaxLength=512,Text=current.ObsPassword};
        void Enabled()=>port.Enabled=password.Enabled=obs.Checked;
        obs.CheckedChanged+=(_,_)=>Enabled();Enabled();
        var save=new Button{Left=246,Top=370,Width=124,Height=40,Text="Сохранить",DialogResult=DialogResult.OK};
        var cancel=new Button{Left=380,Top=370,Width=115,Height=40,Text="Отмена",DialogResult=DialogResult.Cancel};
        form.Controls.AddRange([pair,
            new Label{Left=20,Top=51,Width=482,Height=72,Text="Адрес "+address+" сохранится. После перезапуска постоянная ссылка продолжит работать. Используйте её только в доверенной сети или по USB. Чтобы отозвать доступ, снимите галочку."},
            rotate,obs,new Label{Left=20,Top=210,Width=470,Height=25,Text="Порт OBS                 Пароль WebSocket"},
            port,password,new Label{Left=20,Top=279,Width=475,Height=84,Text="В OBS откройте «Инструменты» → «Настройки сервера WebSocket». Включите сервер и введите его пароль здесь. Подключение только к этому ПК. Ключ и пароль защищены средствами Windows."},
            save,cancel]);
        form.AcceptButton=save;form.CancelButton=cancel;
        if(form.ShowDialog(owner)!=DialogResult.OK)return false;
        try{
            Save(pair.Checked,address,obs.Checked,(int)port.Value,password.Text,rotate.Checked);
            return true;
        }catch(Exception e){MessageBox.Show(owner,e.Message,"MateMixer");return false;}
    }
}
