# Windows · PowerShell 7, JDK 17+, Android platform 36 and build-tools 36.0.0
param(
    [string]$Sdk = $(if($env:ANDROID_SDK_ROOT){$env:ANDROID_SDK_ROOT}elseif($env:ANDROID_HOME){$env:ANDROID_HOME}else{'C:\Program Files (x86)\Android\android-sdk'}),
    [string]$Jdk = $env:JAVA_HOME
)
$ErrorActionPreference='Stop'
$root=(Resolve-Path "$PSScriptRoot/..").Path
$work=Join-Path $root 'bin/android'
$private=Join-Path $root '.private'
$tools=Join-Path $Sdk 'build-tools/36.0.0'
$android=Join-Path $Sdk 'platforms/android-36/android.jar'
if(!$Jdk){$Jdk=Split-Path (Split-Path (Get-Command javac).Source)}
if(!(Test-Path $android) -or !(Test-Path "$tools/aapt2.exe") -or !(Test-Path "$Jdk/bin/javac.exe")){throw 'Missing Android platform 36, build-tools 36.0.0 or JDK'}
function Invoke-BuildTool([string]$File,[string[]]$Arguments){
    & $File @Arguments
    if($LASTEXITCODE){throw "Tool failed: $File ($LASTEXITCODE)"}
}
$build=Join-Path $work ([Guid]::NewGuid().ToString('N'))
$classes="$build/classes"
$dex="$build/dex"
$lib="$work/core-3.5.3.jar"
$unsigned="$build/unsigned.apk"
$output="$work/MateMixer-v2.2.0-android.apk"
$store="$private/matemixer.p12"
$secret="$private/android-password.dpapi"
New-Item -ItemType Directory -Force -Path $work,$classes,$dex,$private | Out-Null
if(!(Test-Path $lib)){
    Invoke-WebRequest 'https://repo.maven.apache.org/maven2/com/google/zxing/core/3.5.3/core-3.5.3.jar' -OutFile $lib -TimeoutSec 90
}
if((Get-FileHash $lib).Hash -ne '8D8064C1636FDAEF7189DD9055C7D59950A8940A12F2293956446EC3C109FD82'){throw 'ZXing checksum mismatch'}
$java="$Jdk/bin/java.exe"
Invoke-BuildTool "$tools/aapt2.exe" @('compile','--dir',"$PSScriptRoot/res",'-o',"$build/resources.zip")
# Only scripts from the signed APK may access the tablet notification bridge.
$assets=New-Item -ItemType Directory -Path "$build/assets/panel" -Force
[xml]$project=Get-Content -Raw -LiteralPath "$root/MateMixer.csproj"
foreach($group in $project.SelectNodes('//EmbeddedResource')){
    foreach($name in $group.Include.Split(';')){
        if($name -notmatch '^[a-z0-9-]+\.(js|css|html)$'){throw "Unexpected panel file $name"}
        Copy-Item -LiteralPath "$root/$name" -Destination $assets.FullName
    }
}
Invoke-BuildTool "$tools/aapt2.exe" @('link','-o',$unsigned,'-I',$android,'--manifest',"$PSScriptRoot/AndroidManifest.xml",'-A',"$PSScriptRoot/notices","$build/resources.zip")
$src=Get-ChildItem "$PSScriptRoot/src" -Filter '*.java' -File | ForEach-Object FullName
Invoke-BuildTool "$Jdk/bin/javac.exe" (@('-encoding','UTF-8','--release','11','-classpath',"$android;$lib",'-d',$classes)+$src)
Invoke-BuildTool "$Jdk/bin/jar.exe" @('cf',"$build/client.jar",'-C',$classes,'.')
Invoke-BuildTool $java @('-Xmx768m','-cp',"$tools/lib/d8.jar",'com.android.tools.r8.D8','--min-api','26','--release','--output',$dex,'--lib',$android,"$build/client.jar",$lib)
# Use jar for nested paths. Some Windows versions of aapt2 insert a
# backslash in assets/panel/... which AssetManager cannot open on Android.
Invoke-BuildTool "$Jdk/bin/jar.exe" @('uf',$unsigned,'-C',$dex,'classes.dex','-C',$build,'assets/panel')
Invoke-BuildTool "$tools/zipalign.exe" @('-f','4',$unsigned,"$build/aligned.apk")
try{
    # Never regenerate a lost key silently. The key stays outside the APK,
    # and its password is protected for the current Windows user with DPAPI.
    if(!(Test-Path $store) -and !(Test-Path $secret)){
        $env:MM_SIGNING_PASS=[Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(36))
        Invoke-BuildTool "$Jdk/bin/keytool.exe" @('-genkeypair','-keystore',$store,'-storetype','PKCS12','-storepass:env','MM_SIGNING_PASS','-keypass:env','MM_SIGNING_PASS','-alias','matemixer','-keyalg','RSA','-keysize','3072','-validity','10950','-dname','CN=MateMixer Android')
        ConvertTo-SecureString $env:MM_SIGNING_PASS -AsPlainText -Force | ConvertFrom-SecureString | Set-Content -LiteralPath $secret
    }else{
        if(!(Test-Path $store) -or !(Test-Path $secret)){throw 'Restore the Android signing files before building'}
        $env:MM_SIGNING_PASS=Get-Content -LiteralPath $secret | ConvertTo-SecureString | ConvertFrom-SecureString -AsPlainText
    }
    Invoke-BuildTool $java @('-jar',"$tools/lib/apksigner.jar",'sign','--ks',$store,'--ks-key-alias','matemixer','--ks-pass','env:MM_SIGNING_PASS','--out',$output,"$build/aligned.apk")
}finally{Remove-Item Env:\MM_SIGNING_PASS -ErrorAction SilentlyContinue}
Invoke-BuildTool $java @('-jar',"$tools/lib/apksigner.jar",'verify','--verbose','--print-certs',$output)
Invoke-BuildTool "$tools/zipalign.exe" @('-c','4',$output)
$apk=[IO.Compression.ZipFile]::OpenRead($output)
try{
    foreach($asset in Get-ChildItem -LiteralPath $assets.FullName -File){
        $entry=$apk.GetEntry("assets/panel/"+$asset.Name)
        if(!$entry){throw "Missing panel asset $asset"}
        $stream=$entry.Open()
        try{
            if((Get-FileHash -InputStream $stream).Hash -ne (Get-FileHash $asset.FullName).Hash){throw "Incorrect panel asset $asset"}
        }finally{$stream.Dispose()}
    }
    'Panel assets verified'
}finally{$apk.Dispose()}
Get-FileHash -LiteralPath $output | Format-List Path,Hash
