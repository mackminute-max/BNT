# Brings the management window forward, hands keyboard focus to Godot and takes it back,
# reading which native window Windows says is focused at each step.
$d = Split-Path -Parent $MyInvocation.MyCommand.Path
Add-Type @"
using System; using System.Runtime.InteropServices; using System.Text;
public static class Focus {
  [StructLayout(LayoutKind.Sequential)] struct RECT { public int L, T, R, B; }
  [StructLayout(LayoutKind.Sequential)] struct GUI { public int size, flags; public IntPtr active, focus, capture, menu, move, caret; public RECT rc; }
  [DllImport("user32.dll")] static extern bool GetGUIThreadInfo(uint thread, ref GUI info);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
  public static string Focused(IntPtr main) {
    uint pid; var info = new GUI(); info.size = Marshal.SizeOf(typeof(GUI));
    GetGUIThreadInfo(GetWindowThreadProcessId(main, out pid), ref info);
    var s = new StringBuilder(128); GetClassName(info.focus, s, 128); return s.ToString();
  }
}
"@
$ids = (Get-CimInstance Win32_Process -Filter "Name like 'Godot%'" | Where-Object {
    $_.ExecutablePath -like "$(Split-Path $PSScriptRoot -Parent)\runtime\*" -and $_.CommandLine -like '*res://shell.tscn*'
}).ProcessId
$window = Get-Process -Name 'Godot*' -ErrorAction SilentlyContinue | Where-Object {
    $_.Id -in $ids -and $_.MainWindowHandle -ne 0 -and $_.MainWindowTitle -like 'Blood and Thunder*'
} | Select-Object -First 1
if (-not $window) { throw "No Blood and Thunder management window found." }
$shell = New-Object -ComObject WScript.Shell
function Show-Focus($when) { Start-Sleep -Milliseconds 700; "{0,-34} focused window: {1}" -f $when, [Focus]::Focused($window.MainWindowHandle) }
"window brought forward: " + $shell.AppActivate($window.Id)
Show-Focus "start"
node "$d\playthrough.mjs" eval "window.__bntSeam.tellShell({type:'focus-page'}); 'asked Godot to focus the page'"
Show-Focus "after Godot focuses the page"
node "$d\playthrough.mjs" eval "window.__bntSeam.tellShell({type:'focus-godot'}); 'page asked to hand over'"
Show-Focus "after handing to Godot"
node "$d\playthrough.mjs" eval "window.__bntSeam.tellShell({type:'focus-page'}); 'asked Godot to take it back'"
Show-Focus "after returning to the page"
