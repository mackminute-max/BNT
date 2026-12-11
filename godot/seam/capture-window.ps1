param([Parameter(Mandatory)][string]$Out)
# Saves a picture of the merged game's Godot window.
Add-Type -AssemblyName System.Drawing
Add-Type @"
using System; using System.Runtime.InteropServices;
public static class Win {
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L, T, R, B; }
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] public static extern bool PrintWindow(IntPtr h, IntPtr dc, uint flags);
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
}
"@
[void][Win]::SetProcessDPIAware()
$runtime = Join-Path (Split-Path $PSScriptRoot -Parent) 'runtime'
$window = Get-Process -Name 'Godot*' -ErrorAction SilentlyContinue | Where-Object {
    $_.Path -like "$runtime\*" -and $_.MainWindowHandle -ne 0 -and $_.MainWindowTitle -like 'Blood and Thunder*'
} | Select-Object -First 1
if (-not $window) { throw "No Blood and Thunder window found." }
$r = New-Object Win+RECT
[void][Win]::GetWindowRect($window.MainWindowHandle, [ref]$r)
$bitmap = New-Object Drawing.Bitmap ($r.R - $r.L), ($r.B - $r.T)
$g = [Drawing.Graphics]::FromImage($bitmap)
$dc = $g.GetHdc()
[void][Win]::PrintWindow($window.MainWindowHandle, $dc, 2)
$g.ReleaseHdc($dc)
$bitmap.Save($Out, [Drawing.Imaging.ImageFormat]::Png)
$g.Dispose(); $bitmap.Dispose()
"{0} x {1}" -f ($r.R - $r.L), ($r.B - $r.T)
