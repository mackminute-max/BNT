param([string]$Venue)

$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$previousEnvironment = @{
    APPDATA = $env:APPDATA
    LOCALAPPDATA = $env:LOCALAPPDATA
    TEMP = $env:TEMP
    TMP = $env:TMP
}
Push-Location -LiteralPath $projectRoot
try {
    $env:APPDATA = Join-Path $projectRoot '.local-user'
    $env:LOCALAPPDATA = $env:APPDATA
    $stage = Join-Path $env:APPDATA 'venue-review'
    New-Item -ItemType Directory -Force -Path $stage | Out-Null
    $env:TEMP = $stage
    $env:TMP = $stage
    $godot = '.\runtime\Godot_v4.7.2-stable_win64_console.exe'
    & $godot --headless --script res://venue/review_geometry.gd -- $Venue
    if ($LASTEXITCODE -ne 0) { throw 'Godot could not export the review geometry.' }
    Add-Type -Path (Join-Path $PSScriptRoot 'ReviewRasterizer.cs') -ReferencedAssemblies System.Drawing
    $rendered = Get-ChildItem $stage -File -Filter 'N*.bin' | Sort-Object Name
    foreach ($entry in $rendered) {
        if ($Venue -and $entry.BaseName -ne $Venue) { continue }
        $destination = Join-Path $projectRoot "review/venues/$($entry.BaseName).png"
        [VenueReviewRasterizer]::Render($entry.FullName, $destination)
    }
    if (-not $Venue -and $rendered.Count -eq 30) {
        [VenueReviewRasterizer]::Sheet((Join-Path $projectRoot 'review/venues'), [string[]]$rendered.BaseName)
    }
} finally {
    Pop-Location
    foreach ($name in $previousEnvironment.Keys) {
        [Environment]::SetEnvironmentVariable($name, $previousEnvironment[$name], 'Process')
    }
}
