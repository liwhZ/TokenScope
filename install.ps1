# TokenScope portable installer. Windows PowerShell 5.1 and PowerShell 7+.
# Keep this file ASCII so either shell can read it via Invoke-RestMethod.
& {
    $ErrorActionPreference = 'Stop'
    $ProgressPreference = 'SilentlyContinue'
    if ($env:OS -ne 'Windows_NT' -or !$env:LOCALAPPDATA) {
        throw 'TokenScope requires Windows.'
    }
    $cpu = $env:PROCESSOR_ARCHITEW6432
    if (!$cpu) { $cpu = $env:PROCESSOR_ARCHITECTURE }
    $arch = switch ($cpu) {
        'AMD64' { 'x64' }
        'ARM64' { 'arm64' }
        default { throw "Unsupported Windows architecture: $cpu. Use x64 or ARM64 Windows." }
    }
    $version = 'v1.0.0'
    $checksums = @{
        x64   = '74ea19bc6668e95b8b713bf6330a3bb662233495cdc4ab5495b4e72647936ca6'
        arm64 = '9baeaea1788a6343a7548d296b0a9de3b12d887de255b873de29fee9699b3940'
    }
    $root = Join-Path $env:LOCALAPPDATA 'TokenScope'
    if (!(Test-Path -LiteralPath $root)) {
        $work = Join-Path $env:LOCALAPPDATA ('TokenScope.setup-' + [guid]::NewGuid().ToString('N'))
        $zip = Join-Path $work 'portable.zip'
        $stage = Join-Path $work 'app'
        $uri = "https://github.com/liwhZ/TokenScope/releases/download/$version/TokenScope-windows-$arch.zip"
        [void][IO.Directory]::CreateDirectory($work)
        try {
            Write-Host "Downloading TokenScope $version for Windows $arch..."
            Invoke-WebRequest -UseBasicParsing -Uri $uri -OutFile $zip -TimeoutSec 300
            $sha = [Security.Cryptography.SHA256]::Create()
            $inputFile = [IO.File]::OpenRead($zip)
            try { $digest = [BitConverter]::ToString($sha.ComputeHash($inputFile)).Replace('-','') }
            finally { $inputFile.Dispose(); $sha.Dispose() }
            if ($digest -ne $checksums[$arch]) {
                throw 'Download did not match the release checksum. Nothing was installed.'
            }
            Add-Type -AssemblyName System.IO.Compression.FileSystem
            [IO.Compression.ZipFile]::ExtractToDirectory($zip,$stage,[Text.Encoding]::UTF8)
            [IO.Directory]::Move($stage,$root)
        } finally {
            if (Test-Path -LiteralPath $work) {
                Remove-Item -LiteralPath $work -Force -Recurse -ErrorAction SilentlyContinue
            }
        }
    }
    $marker = Join-Path $root 'version.txt'
    $runtime = Join-Path $root 'runtime\node.exe'
    $launcher = Join-Path $root 'launcher.cjs'
    if (!(Test-Path -LiteralPath $marker -PathType Leaf) -or
        [IO.File]::ReadAllText($marker) -ne "TokenScope $version $arch" -or
        !(Test-Path -LiteralPath $runtime -PathType Leaf) -or
        !(Test-Path -LiteralPath $launcher -PathType Leaf)) {
        throw "Existing folder left unchanged: $root. Stop the old version and back up your data before moving it."
    }
    Write-Host "TokenScope $version | $root"
    & $runtime $launcher
    if ($LASTEXITCODE -ne 0) { throw 'TokenScope could not start. Check the local port and try again.' }
}
