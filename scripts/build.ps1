param(
    [ValidateSet('All','Windows','Android','Web')]
    [string]$Platform = 'All',
    [switch]$Fetch,
    [string]$Sdk = "$env:LOCALAPPDATA\Android\Sdk",
    [string]$Jdk = "$env:ProgramFiles\Android\Android Studio\jbr",
    [string]$SigningKey,
    [string]$SigningPassword = $env:ESTRATO_SIGNING_PASSWORD,
    [string]$OutputDirectory
)

$ErrorActionPreference = 'Stop'
$repo = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$build = Join-Path $repo '.build'
$deps = Join-Path $build 'deps'
$dist = if (!$OutputDirectory) { Join-Path $repo 'dist' }
    elseif ([IO.Path]::IsPathRooted($OutputDirectory)) { [IO.Path]::GetFullPath($OutputDirectory) }
    else { [IO.Path]::GetFullPath((Join-Path $repo $OutputDirectory)) }
$web = Join-Path $build 'web'
$vendor = Join-Path $web 'vendor'
$nugetVersion = '1.0.4370.26'
$packages = @('sql.js@1.17.0','qrcode-generator@2.0.4','fflate@0.8.3','jspdf@4.2.1','jsqr@1.4.0','pdfjs-dist@4.10.38')

function Run([string]$exe, [string[]]$argv) {
    & $exe @argv
    if ($LASTEXITCODE -ne 0) { throw "$(Split-Path $exe -Leaf) retomou código $LASTEXITCODE." }
}
function EnsureDirectory([string]$path) {
    New-Item -ItemType Directory -Path $path -Force | Out-Null
}
function ExtractTar($archive, $subdir, $files) {
    $target = Join-Path $build $subdir
    EnsureDirectory $target
    Run 'tar.exe' (@('-xf',(Join-Path $deps $archive),'-C',$target) + $files)
    return $target
}

@($build,$deps,$dist,$web,$vendor) | ForEach-Object { EnsureDirectory $_ }
if ($Fetch) {
    Run 'npm.cmd' (@('--cache',(Join-Path $repo '.npm-cache'),'pack','--pack-destination',$deps) + $packages)
    if ($Platform -in @('All','Windows')) {
        $url = "https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/$nugetVersion/microsoft.web.webview2.$nugetVersion.nupkg"
        Invoke-WebRequest -UseBasicParsing $url -OutFile (Join-Path $deps 'webview2.zip')
    }
}
if (@('sql.js-1.17.0.tgz','qrcode-generator-2.0.4.tgz','fflate-0.8.3.tgz','jspdf-4.2.1.tgz','jsqr-1.4.0.tgz','pdfjs-dist-4.10.38.tgz') | Where-Object { !(Test-Path (Join-Path $deps $_)) }) {
    throw 'Dependências de compilação ausentes. Execute novamente com -Fetch.'
}
$sql = ExtractTar 'sql.js-1.17.0.tgz' 'sql' @('package/dist/sql-wasm-browser.js','package/dist/sql-wasm-browser.wasm','package/LICENSE')
$qr = ExtractTar 'qrcode-generator-2.0.4.tgz' 'qr' @('package/dist/qrcode.js')
$zip = ExtractTar 'fflate-0.8.3.tgz' 'fflate' @('package/umd/index.js','package/LICENSE')
$pdf = ExtractTar 'jspdf-4.2.1.tgz' 'jspdf' @('package/dist/jspdf.umd.min.js','package/LICENSE')
$scanner = ExtractTar 'jsqr-1.4.0.tgz' 'jsqr' @('package/dist/jsQR.js','package/LICENSE')
$fonts = ExtractTar 'pdfjs-dist-4.10.38.tgz' 'pdf-fonts' @('package/standard_fonts/LiberationSans-Regular.ttf',
    'package/standard_fonts/LiberationSans-Bold.ttf','package/standard_fonts/LICENSE_LIBERATION',
    'package/standard_fonts/FoxitFixed.pfb','package/standard_fonts/LICENSE_FOXIT',
    'package/legacy/build/pdf.min.mjs','package/legacy/build/pdf.worker.min.mjs','package/LICENSE')
Copy-Item (Join-Path $repo 'app\*') $web -Force
Copy-Item (Join-Path $sql 'package\dist\sql-wasm-browser.*') $vendor -Force
Copy-Item (Join-Path $qr 'package\dist\qrcode.js') $vendor -Force
Copy-Item (Join-Path $zip 'package\umd\index.js') (Join-Path $vendor 'fflate.js') -Force
Copy-Item (Join-Path $pdf 'package\dist\jspdf.umd.min.js') $vendor -Force
Copy-Item (Join-Path $scanner 'package\dist\jsQR.js') $vendor -Force
Copy-Item (Join-Path $fonts 'package\standard_fonts\LiberationSans-*.ttf') $vendor -Force
Copy-Item (Join-Path $fonts 'package\standard_fonts\FoxitFixed.pfb') $vendor -Force
Copy-Item (Join-Path $fonts 'package\standard_fonts\LICENSE_FOXIT') (Join-Path $vendor 'LICENSE-Foxit.txt') -Force
Copy-Item (Join-Path $fonts 'package\legacy\build\pdf.min.mjs') (Join-Path $vendor 'pdf-renderer.js') -Force
Copy-Item (Join-Path $fonts 'package\legacy\build\pdf.worker.min.mjs') (Join-Path $vendor 'pdf-renderer.worker.js') -Force
Copy-Item (Join-Path $fonts 'package\LICENSE') (Join-Path $vendor 'LICENSE-pdfjs.txt') -Force
Copy-Item (Join-Path $sql 'package\LICENSE') (Join-Path $vendor 'LICENSE-sql.js.txt') -Force
Copy-Item (Join-Path $repo 'platform\LICENSE-qrcode.txt') (Join-Path $vendor 'LICENSE-qrcode.txt') -Force
Copy-Item (Join-Path $zip 'package\LICENSE') (Join-Path $vendor 'LICENSE-fflate.txt') -Force
Copy-Item (Join-Path $pdf 'package\LICENSE') (Join-Path $vendor 'LICENSE-jspdf.txt') -Force
Copy-Item (Join-Path $scanner 'package\LICENSE') (Join-Path $vendor 'LICENSE-jsqr.txt') -Force
Copy-Item (Join-Path $fonts 'package\standard_fonts\LICENSE_LIBERATION') (Join-Path $vendor 'LICENSE-Liberation.txt') -Force

if ($Platform -in @('All','Windows')) {
    $win = Join-Path $dist 'Windows-x64'
    $wv = Join-Path $build 'webview2'
    EnsureDirectory $win
    EnsureDirectory $wv
    if (!(Test-Path (Join-Path $deps 'webview2.zip'))) { throw 'Pacote WebView2 ausente. Use -Fetch.' }
    Run 'tar.exe' @('-xf',(Join-Path $deps 'webview2.zip'),'-C',$wv,
        'lib/net462/Microsoft.Web.WebView2.Core.dll','lib/net462/Microsoft.Web.WebView2.WinForms.dll',
        'runtimes/win-x64/native/WebView2Loader.dll','LICENSE.txt','NOTICE.txt')
    $core = Join-Path $wv 'lib\net462\Microsoft.Web.WebView2.Core.dll'
    $hostForms = Join-Path $wv 'lib\net462\Microsoft.Web.WebView2.WinForms.dll'
    Copy-Item $core,$hostForms,(Join-Path $wv 'runtimes\win-x64\native\WebView2Loader.dll') $win -Force
    Copy-Item (Join-Path $wv 'LICENSE.txt') (Join-Path $win 'LICENSE-WebView2.txt') -Force
    Copy-Item (Join-Path $wv 'NOTICE.txt') (Join-Path $win 'NOTICE-WebView2.txt') -Force
    $assets = Join-Path $build 'web.zip'
    Compress-Archive -Path (Join-Path $web '*') -DestinationPath $assets -Force
    $csc = Join-Path $env:windir 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
    $exe = Join-Path $win 'EstratoLIMS.exe'
    Run $csc @('/nologo','/target:winexe','/platform:x64','/optimize+','/codepage:65001',"/out:$exe",
        "/resource:$assets,estrato-assets","/reference:$core","/reference:$hostForms",'/reference:System.Windows.Forms.dll',
        '/reference:System.Drawing.dll','/reference:System.Security.dll','/reference:System.Web.Extensions.dll',
        '/reference:System.IO.Compression.dll','/reference:System.IO.Compression.FileSystem.dll',
        (Join-Path $repo 'platform\windows\Program.cs'))
    Copy-Item (Join-Path $repo 'README.md') $win -Force
    EnsureDirectory (Join-Path $win 'docs')
    Copy-Item (Join-Path $repo 'docs\*') (Join-Path $win 'docs') -Force
    Compress-Archive -Path (Join-Path $win '*') -DestinationPath (Join-Path $dist 'Estrato-LIMS-Windows-x64.zip') -Force
    Write-Output "Windows: $exe"
}

if ($Platform -in @('All','Android')) {
    $android = Join-Path $repo 'platform\android'
    $tools = Join-Path $Sdk 'build-tools\36.0.0'
    $jar = Join-Path $Sdk 'platforms\android-36\android.jar'
    $temp = Join-Path $build 'android'
    $classes = Join-Path $temp 'classes'
    $dex = Join-Path $temp 'dex'
    $appAssets = Join-Path $temp 'assets'
    @($temp,$classes,$dex,$appAssets,(Join-Path $appAssets 'web')) | ForEach-Object { EnsureDirectory $_ }
    Copy-Item (Join-Path $web '*') (Join-Path $appAssets 'web') -Recurse -Force
    if (!(Test-Path $jar)) { throw 'Instale a plataforma Android SDK 36 e Build Tools 36.0.0.' }
    $env:JAVA_HOME = $Jdk
    $res = Join-Path $temp 'res.zip'
    $unsigned = Join-Path $temp 'unsigned.apk'
    $aligned = Join-Path $temp 'aligned.apk'
    $apk = Join-Path $dist 'Estrato-LIMS-Android.apk'
    Run (Join-Path $tools 'aapt2.exe') @('compile','--dir',(Join-Path $android 'res'),'-o',$res)
    Run (Join-Path $tools 'aapt2.exe') @('link','-I',$jar,'--manifest',(Join-Path $android 'AndroidManifest.xml'),
        '-o',$unsigned,$res)
    Run (Join-Path $Jdk 'bin\javac.exe') @('--release','8','-encoding','UTF-8','-classpath',$jar,'-d',$classes,
        (Join-Path $android 'MainActivity.java'))
    $classFiles = @(Get-ChildItem -LiteralPath $classes -Recurse -Filter '*.class' | Select-Object -ExpandProperty FullName)
    Run (Join-Path $tools 'd8.bat') (@('--release','--min-api','26','--lib',$jar,'--output',$dex) + $classFiles)
    Run (Join-Path $Jdk 'bin\jar.exe') @('uf',$unsigned,'-C',$dex,'classes.dex','-C',$temp,'assets')
    $entries = & (Join-Path $Jdk 'bin\jar.exe') tf $unsigned
    if ($LASTEXITCODE -ne 0 -or 'assets/web/index.html' -cnotin $entries -or 'assets/web/vendor/sql-wasm-browser.wasm' -cnotin $entries) {
        throw 'O APK não contém os recursos locais nos caminhos esperados.'
    }
    Run (Join-Path $tools 'zipalign.exe') @('-f','4',$unsigned,$aligned)
    if (!$SigningKey) {
        $SigningKey = Join-Path $build 'estrato-release.p12'
        $passwordPath = Join-Path $build 'estrato-release.password'
        if (!(Test-Path $passwordPath)) {
            $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
            $entropy = New-Object byte[] 32
            try { $rng.GetBytes($entropy) } finally { $rng.Dispose() }
            [IO.File]::WriteAllText($passwordPath,[Convert]::ToBase64String($entropy))
        }
        $SigningPassword = [IO.File]::ReadAllText($passwordPath).Trim()
        if (!(Test-Path $SigningKey)) {
            $env:ESTRATO_KEY_PASS = $SigningPassword
            try {
                Run (Join-Path $Jdk 'bin\keytool.exe') @('-genkeypair','-keystore',$SigningKey,'-storetype','PKCS12',
                    '-storepass:env','ESTRATO_KEY_PASS','-alias','estrato','-dname','CN=Estrato LIMS','-keyalg','RSA','-keysize','3072','-validity','10000')
            } finally { Remove-Item Env:ESTRATO_KEY_PASS -ErrorAction SilentlyContinue }
        }
    }
    if (!$SigningPassword) { throw 'Defina ESTRATO_SIGNING_PASSWORD para a chave escolhida.' }
    $env:ESTRATO_KEY_PASS = $SigningPassword
    try {
        Run (Join-Path $tools 'apksigner.bat') @('sign','--v4-signing-enabled','false','--ks',$SigningKey,'--ks-key-alias','estrato',
            '--ks-pass','env:ESTRATO_KEY_PASS','--out',$apk,$aligned)
    } finally { Remove-Item Env:ESTRATO_KEY_PASS -ErrorAction SilentlyContinue }
    Run (Join-Path $tools 'apksigner.bat') @('verify','--verbose',$apk)
    Write-Output "Android: $apk"
}
Write-Output "Web local: $web"
