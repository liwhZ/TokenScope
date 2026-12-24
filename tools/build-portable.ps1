#requires -Version 7.0
# Run on Windows: pwsh -File tools/build-portable.ps1
param([string]$OutDir = (Join-Path $PSScriptRoot '../dist'))
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$root = Split-Path -Parent $PSScriptRoot
$release = 'v1.0.0'
$node = 'v24.24.0'
# https://nodejs.org/dist/v24.24.0/SHASUMS256.txt
$archives = @{
    x64   = '97cde0e6f2bfc44422cdb37ea507ca06f257b8bd70852ee532d44684e46561fc'
    arm64 = 'e182bd1026a6811c5ef22d8380dcc0bbb78006f752ee911f830f9b418e0da22f'
}
$files = @(
    'README.md','docs/preview.png','启动看板.cmd','停止看板.cmd',
    'experiments.cjs','launcher.cjs','reader.cjs','server.cjs','tracking.cjs',
    'web/app.js','web/index.html','web/logo.svg','web/monitor.js','web/monitor.css','web/style.css',
    'tokenizer/LICENSE','tokenizer/o200k_base.json','tokenizer/tiktoken.cjs',
    'tokenizer/tiktoken_bg.cjs','tokenizer/tiktoken_bg.wasm'
)
$dir = [IO.Directory]::CreateDirectory($ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($OutDir)).FullName
$cache = [IO.Directory]::CreateDirectory((Join-Path $dir 'cache')).FullName
$checksums = foreach ($arch in 'x64','arm64') {
    $base = "node-$node-win-$arch"
    $archive = Join-Path $cache "$base.zip"
    if (!(Test-Path -LiteralPath $archive)) {
        Invoke-WebRequest "https://nodejs.org/dist/$node/$base.zip" -OutFile $archive
    }
    if ((Get-FileHash -LiteralPath $archive).Hash -ne $archives[$arch]) {
        throw "Invalid official Node.js archive for $arch"
    }
    $runtime = Join-Path $cache $base
    [void][IO.Directory]::CreateDirectory($runtime)
    $zip = [IO.Compression.ZipFile]::OpenRead($archive)
    try {
        foreach ($file in 'node.exe','LICENSE') {
            [IO.Compression.ZipFileExtensions]::ExtractToFile(
                $zip.GetEntry("$base/$file"),(Join-Path $runtime $file),$true)
        }
    } finally { $zip.Dispose() }
    $sig = Get-AuthenticodeSignature -FilePath (Join-Path $runtime 'node.exe')
    if ($sig.Status -ne 'Valid' -or $sig.SignerCertificate.Subject -notmatch 'OpenJS Foundation') {
        throw "Unexpected Node.js signature for $arch"
    }
    $marker = Join-Path $cache "version-$arch.txt"
    [IO.File]::WriteAllText($marker,"TokenScope $release $arch")
    $name = "TokenScope-windows-$arch.zip"
    $output = Join-Path $dir $name
    $items = [ordered]@{}
    foreach ($file in $files) { $items[$file] = Join-Path $root $file }
    foreach ($file in 'node.exe','LICENSE') { $items["runtime/$file"] = Join-Path $runtime $file }
    $items['version.txt'] = $marker
    $stream = [IO.File]::Create($output)
    try {
        $bundle = [IO.Compression.ZipArchive]::new($stream,'Create',$true,[Text.Encoding]::UTF8)
        try {
            foreach ($item in $items.GetEnumerator()) {
                $entry = $bundle.CreateEntry($item.Key,'Optimal')
                $entry.LastWriteTime = [DateTimeOffset]::new(2000,1,1,0,0,0,[TimeSpan]::Zero)
                $source = [IO.File]::OpenRead($item.Value)
                try {
                    $target = $entry.Open()
                    try { $source.CopyTo($target) } finally { $target.Dispose() }
                } finally { $source.Dispose() }
            }
        } finally { $bundle.Dispose() }
    } finally { $stream.Dispose() }
    (Get-FileHash -LiteralPath $output).Hash.ToLowerInvariant() + '  ' + $name
}
$checksums | Set-Content -LiteralPath (Join-Path $dir 'SHA256SUMS.txt') -Encoding ascii
$checksums
