$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$autoplay = '--autoplay' -in $args
Add-Type -AssemblyName System.Windows.Forms
function Show-LaunchMessage($message) {
    [void][System.Windows.Forms.MessageBox]::Show($message, 'Blood and Thunder')
}

$mutex = [System.Threading.Mutex]::new($false, 'Local\BloodAndThunder.Desktop')
$ownsMutex = $false
try {
    try { $ownsMutex = $mutex.WaitOne(0) }
    catch [System.Threading.AbandonedMutexException] { $ownsMutex = $true }
    if (!$ownsMutex) {
        Show-LaunchMessage 'Blood and Thunder is already running. Use Alt+Tab to return to the game window.'
        exit
    }

    $node = Join-Path $root 'node\node.exe'
    if (!(Test-Path -LiteralPath $node -PathType Leaf)) {
        $installedNode = Get-Command node.exe -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
        if (!$installedNode) { throw 'Node.js was not found. Put node.exe in the game node folder or install Node.js on PATH.' }
        $node = $installedNode.Source
    }

    $clients = @(
        'HKLM:\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients',
        'HKLM:\SOFTWARE\Microsoft\EdgeUpdate\Clients',
        'HKCU:\SOFTWARE\Microsoft\EdgeUpdate\Clients'
    )
    $runtime = foreach ($key in $clients) {
        Get-ChildItem -LiteralPath $key -ErrorAction SilentlyContinue | Get-ItemProperty |
            Where-Object { $_.name -eq 'Microsoft Edge WebView2 Runtime' -and $_.pv -and $_.pv -ne '0.0.0.0' }
    }
    if (!$runtime) {
        throw 'The stable needs the Microsoft Edge WebView2 Evergreen Runtime. Install it from Microsoft, then open Blood and Thunder again.'
    }

    $logDirectory = Join-Path $env:APPDATA 'BloodAndThunder\logs'
    if ($autoplay) { $logDirectory = Join-Path $env:APPDATA 'BloodAndThunder\test-logs' }
    if ($env:BNT_LOG_DIR) { $logDirectory = $env:BNT_LOG_DIR }
    [void](New-Item -ItemType Directory -Path $logDirectory -Force)
    $log = Join-Path $logDirectory 'desktop.log'
    if (Test-Path -LiteralPath $log) {
        Move-Item -LiteralPath $log -Destination (Join-Path $logDirectory 'desktop.previous.log') -Force
    }
    $env:BNT_DESKTOP_LOG = $log
    $env:BNT_PROTOCOL_NODE = $node
    $supervisor = Join-Path $PSScriptRoot 'supervisor.mjs'
    & $node $supervisor @args
    if ($LASTEXITCODE -ne 0) { throw "The game closed unexpectedly. Open this log for details: $log" }
} catch {
    Show-LaunchMessage $_.Exception.Message
} finally {
    if ($ownsMutex) { $mutex.ReleaseMutex() }
    $mutex.Dispose()
}
