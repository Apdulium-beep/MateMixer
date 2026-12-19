using System.Drawing.Imaging;
using System.Runtime.InteropServices;

static class AppIcons {
    [ComImport, Guid("bcc18b79-ba16-442f-80c4-8a59c30c463b"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IImageFactory {
        [PreserveSig] int GetImage(Size size,uint flags,out IntPtr bitmap);
    }

    [DllImport("shell32.dll",CharSet=CharSet.Unicode,ExactSpelling=true)]
    static extern int SHCreateItemFromParsingName(string path,IntPtr bind,in Guid id,
        [MarshalAs(UnmanagedType.Interface)] out IImageFactory factory);
    [DllImport("gdi32.dll")] static extern bool DeleteObject(IntPtr handle);

    static byte[]? ShellPng(string path) {
        if(SHCreateItemFromParsingName(path,IntPtr.Zero,typeof(IImageFactory).GUID,out var factory)!=0)return null;
        IntPtr handle=IntPtr.Zero;
        try {
            // SIIGBF_ICONONLY: do not request thumbnails of user documents.
            if(factory.GetImage(new Size(64,64),4,out handle)!=0 || handle==IntPtr.Zero)return null;
            using var image=Image.FromHbitmap(handle);
            var area=new Rectangle(0,0,image.Width,image.Height);
            var bits=image.LockBits(area,ImageLockMode.ReadOnly,PixelFormat.Format32bppRgb);
            try {
                using var alpha=new Bitmap(area.Width,area.Height,bits.Stride,PixelFormat.Format32bppPArgb,bits.Scan0);
                using var output=new MemoryStream();
                alpha.Save(output,ImageFormat.Png);
                return output.ToArray();
            } finally {image.UnlockBits(bits);}
        } finally {
            if(handle!=IntPtr.Zero)DeleteObject(handle);
            Marshal.ReleaseComObject(factory);
        }
    }

    static readonly Lock gate=new();
    static readonly Dictionary<string,byte[]?> cache=new(StringComparer.OrdinalIgnoreCase);
    public static IResult Get(string key,string? processPath,DeckStore store){
        try {
            // Resolve identifiers only from live audio sessions and the launcher's allowlist.
            var path=processPath??(key.StartsWith("pc_",StringComparison.Ordinal) ? store.Resolve(key) : Launcher.Target(key));
            if(path=="explorer.exe")path=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Windows),path);
            if(path.StartsWith("ms-settings:",StringComparison.Ordinal))return Results.NotFound();
            if(!path.StartsWith("shell:AppsFolder\\",StringComparison.OrdinalIgnoreCase)){
                if(!Path.IsPathRooted(path))path=Path.Combine(Environment.SystemDirectory,path);
                if(!Path.IsPathFullyQualified(path)||path.StartsWith(@"\\") || !File.Exists(path))return Results.NotFound();
            }
            lock(gate){
                if(!cache.TryGetValue(path,out var data)){
                    if(cache.Count>=256)cache.Clear();
                    data=ShellPng(path);
                    if(data==null && !path.StartsWith("shell:")){
                        using var icon=Icon.ExtractAssociatedIcon(path);
                        using var bitmap=icon?.ToBitmap();
                        if(bitmap!=null){
                            using var output=new MemoryStream();
                            bitmap.Save(output,ImageFormat.Png);
                            data=output.ToArray();
                        }
                    }
                    cache[path]=data;
                }
                return data==null ? Results.NotFound():Results.Bytes(data,"image/png");
            }
        } catch {return Results.NotFound();}
    }
}
