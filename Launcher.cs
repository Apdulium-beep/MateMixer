using System.Diagnostics;
static class Launcher {
    static string Link(string name) {
        foreach(var folder in new[]{Environment.SpecialFolder.Programs, Environment.SpecialFolder.CommonPrograms}) {
            var path=Path.Combine(Environment.GetFolderPath(folder),name+".lnk");
            if(File.Exists(path))return path;
        }
        throw new FileNotFoundException();
    }
    public static string Target(string id)=>id switch {
        _ when id.StartsWith("pc_",StringComparison.Ordinal)=>Program.Deck.Resolve(id),
        "music"=>Link("Яндекс Музыка"), "discord"=>Link(@"Discord Inc\Discord"),
        "island"=>Link("Island"), "clash"=>Link("Clash Verge"),
        "code"=>Link(@"Visual Studio Code\Visual Studio Code"), "steam"=>Link(@"Steam\Steam"),
        "chrome"=>Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),@"Google\Chrome\Application\chrome.exe"),
        "files"=>"explorer.exe",
        "chat"=>"shell:AppsFolder\\OpenAI.Codex_2p2nqsd0c76g0!App",
        "telegram"=>"shell:AppsFolder\\TelegramMessengerLLP.TelegramDesktop_t4vj0pshhgkwm!Telegram.TelegramDesktop.Store",
        "spotify"=>"shell:AppsFolder\\SpotifyAB.SpotifyMusic_zpdnekdrzrea0!Spotify",
        "obsidian"=>Link("Obsidian"),
        "sound"=>"ms-settings:sound","settings"=>"ms-settings:","calc"=>"calc.exe","notes"=>"notepad.exe",
        _=>throw new ArgumentException()
    };
    public static void Open(string id) {
        var path=Target(id);
        using var process=Process.Start(path.StartsWith("shell:") ?
            new ProcessStartInfo("explorer.exe",path){UseShellExecute=true} :
            new ProcessStartInfo(path){UseShellExecute=true});
    }
}
