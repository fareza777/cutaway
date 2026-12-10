param(
  [string]$Version = "0.24.0",
  [int]$VersionCode = 30,
  [string]$Alias = "cutaway-upload"
)

$ErrorActionPreference = "Stop"
$Root = Resolve-Path (Join-Path $PSScriptRoot "..")
$Unsigned = Join-Path $Root "dist\cutaway-$Version-unsigned.aab"
$Signed = Join-Path $Root "dist\cutaway-$Version-production.aab"
$Keystore = Join-Path $Root "android\cutaway-upload.keystore"
$Jarsigner = Join-Path $env:JAVA_HOME "bin\jarsigner.exe"
if (-not (Test-Path $Jarsigner)) { $Jarsigner = "C:\Program Files\Microsoft\jdk-21.0.11.10-hotspot\bin\jarsigner.exe" }

if (-not (Test-Path $Unsigned)) { throw "Unsigned AAB not found: $Unsigned" }
if (-not (Test-Path $Keystore)) { throw "Upload keystore not found: $Keystore" }

$securePass = Read-Host "Masukkan password cutaway-upload.keystore" -AsSecureString
$bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePass)
try {
  $pass = [Runtime.InteropServices.Marshal]::PtrToStringAuto($bstr)
  Copy-Item $Unsigned $Signed -Force
  & $Jarsigner -sigalg SHA256withRSA -digestalg SHA-256 -keystore $Keystore -storepass $pass -keypass $pass $Signed $Alias
  if ($LASTEXITCODE -ne 0) { throw "jarsigner gagal (periksa password / alias)." }
} finally {
  if ($bstr -ne [IntPtr]::Zero) { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr) }
  $pass = $null
}

& $Jarsigner -verify -strict $Signed
if ($LASTEXITCODE -ne 0) { throw "Verifikasi signature gagal." }

node (Join-Path $Root "tools\verify-release-bundle.mjs") $Signed $Version $VersionCode
if ($LASTEXITCODE -ne 0) { throw "verify-release-bundle.mjs gagal." }

Write-Host "`nSIAP UPLOAD KE PLAY CONSOLE PRODUCTION: $Signed" -ForegroundColor Green
