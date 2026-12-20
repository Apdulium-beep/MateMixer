# PowerShell 7 on Windows. Creates a sparse identity for the external EXE.
# Does not touch the certificate store, install the package or request access.
param([string]$Sdk="C:\Program Files (x86)\Windows Kits\10\bin\10.0.26100.0\x64")
$ErrorActionPreference='Stop'
$root=(Resolve-Path "$PSScriptRoot/..").Path
$work=New-Item -ItemType Directory -Force -Path "$root/bin/identity/$([Guid]::NewGuid().ToString('N'))"
$folder=New-Item -ItemType Directory -Path "$work/package"
$logos=New-Item -ItemType Directory -Path "$folder/Assets"
$publish=New-Item -ItemType Directory -Path "$work/Notifications"
Copy-Item -LiteralPath "$PSScriptRoot/AppxManifest.xml" -Destination $folder
[xml]$manifest=Get-Content -Raw -LiteralPath "$folder/AppxManifest.xml"
[xml]$app=Get-Content -Raw -LiteralPath "$PSScriptRoot/app.manifest"
if($app.assembly.msix.packageName -cne $manifest.Package.Identity.Name -or
   $app.assembly.msix.publisher -cne $manifest.Package.Identity.Publisher -or
   $app.assembly.msix.applicationId -cne $manifest.Package.Applications.Application.Id){throw 'Inconsistent identity'}
Add-Type -AssemblyName System.Drawing
foreach($size in 44,50,150){
    $bitmap=[Drawing.Bitmap]::new($size,$size)
    $g=[Drawing.Graphics]::FromImage($bitmap)
    $pen=[Drawing.Pen]::new([Drawing.ColorTranslator]::FromHtml('#72ECD1'),5)
    $fill=[Drawing.SolidBrush]::new([Drawing.ColorTranslator]::FromHtml('#101D37'))
    try{
        $g.SmoothingMode=[Drawing.Drawing2D.SmoothingMode]::AntiAlias
        $g.ScaleTransform($size/96,$size/96)
        $g.FillEllipse($fill,0,0,96,96)
        foreach($i in 0,1,2){
            $x=26+22*$i
            $y=@(34,52,28)[$i]
            $g.DrawLine($pen,$x,21,$x,75)
            $g.FillRectangle($fill,$x-7,$y,14,11)
            $g.DrawRectangle($pen,$x-7,$y,14,11)
        }
        $bitmap.Save("$logos/Logo$size.png",[Drawing.Imaging.ImageFormat]::Png)
    }finally{$g.Dispose();$bitmap.Dispose();$pen.Dispose();$fill.Dispose()}
}
$msix="$publish/MateMixer.Identity.msix"
$cer="$publish/MateMixer.Identity.cer"
# A sparse package references a binary outside the package.
& "$Sdk/MakeAppx.exe" pack /o /d $folder.FullName /nv /p $msix
if($LASTEXITCODE){throw 'Identity packaging failed'}

# Dedicated, single-use, non-CA certificate restricted to code signing.
# The transient PFX is password protected. Only public files go in the ZIP.
$key=[Security.Cryptography.RSA]::Create(3072)
$pfx=Join-Path $work.FullName 'oneshot.pfx'
$cert=$null
try{
    $req=[Security.Cryptography.X509Certificates.CertificateRequest]::new(
        $manifest.Package.Identity.Publisher,$key,[Security.Cryptography.HashAlgorithmName]::SHA256,
        [Security.Cryptography.RSASignaturePadding]::Pkcs1)
    $codes=[Security.Cryptography.OidCollection]::new()
    [void]$codes.Add([Security.Cryptography.Oid]::new('1.3.6.1.5.5.7.3.3'))
    $req.CertificateExtensions.Add([Security.Cryptography.X509Certificates.X509EnhancedKeyUsageExtension]::new($codes,$true))
    $req.CertificateExtensions.Add([Security.Cryptography.X509Certificates.X509KeyUsageExtension]::new('DigitalSignature',$true))
    $req.CertificateExtensions.Add([Security.Cryptography.X509Certificates.X509BasicConstraintsExtension]::new($false,$false,0,$true))
    $now=[DateTimeOffset]::UtcNow
    $cert=$req.CreateSelfSigned($now.AddMinutes(-10),$now.AddYears(5))
    $secret=[Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
    [IO.File]::WriteAllBytes($pfx,$cert.Export('Pfx',$secret))
    [IO.File]::WriteAllBytes($cer,$cert.Export('Cert'))
    & "$Sdk/signtool.exe" sign /fd SHA256 /f $pfx /p $secret $msix
    if($LASTEXITCODE){throw 'Signing failed'}
    if((Get-AuthenticodeSignature -LiteralPath $msix).SignerCertificate.Thumbprint -ne $cert.Thumbprint){throw 'Signer mismatch'}
}finally{
    if(Test-Path -LiteralPath $pfx){Remove-Item -LiteralPath $pfx -Force}
    if($cert){$cert.Dispose()}
    $key.Dispose()
    $secret=$null
}
$publish.FullName
Get-FileHash -LiteralPath $msix,$cer | Format-List Path,Hash
