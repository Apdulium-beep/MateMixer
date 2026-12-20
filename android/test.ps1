$ErrorActionPreference='Stop'
$root=(Resolve-Path "$PSScriptRoot/..").Path
$base="$root/bin/android"
$lib="$base/core-3.5.3.jar"
$classes="$base/tests"
New-Item -ItemType Directory -Force -Path $classes | Out-Null
& javac -encoding UTF-8 --release 11 -cp $lib -d $classes "$PSScriptRoot/src/Pairing.java" "$PSScriptRoot/tests/PairingTest.java" "$PSScriptRoot/src/PanelPolicy.java" "$PSScriptRoot/tests/PanelPolicyTest.java"
if($LASTEXITCODE){exit $LASTEXITCODE}
& java -cp "$lib;$classes" io.github.apdulium.matemixer.PanelPolicyTest
if($LASTEXITCODE){exit $LASTEXITCODE}
& java -cp "$lib;$classes" io.github.apdulium.matemixer.PairingTest
exit $LASTEXITCODE
