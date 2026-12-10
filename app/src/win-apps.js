// Windows helpers for other apps' notifications, run through PowerShell (built into Windows):
//  - appNames(): the names Windows shows for each app ID, so a notification says "Firefox",
//    not "308046B0AF4A39CB".
//  - openToast(): open the app that sent a notification the way clicking the toast would,
//    so the app can go straight to that message.
//
// Scripts are passed with -EncodedCommand, so the PC's script execution policy doesn't block them,
// and the app ID and launch argument travel in environment variables, never on a command line.

const { execFile } = require('child_process');

const PS = 'powershell.exe';
const encode = (script) => Buffer.from(script, 'utf16le').toString('base64');

function runPs(script, env = {}, timeout = 20000) {
  return new Promise((resolve) => {
    if (process.platform !== 'win32') return resolve({ code: -1, out: '' });
    execFile(PS, ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', encode(script)],
      { windowsHide: true, timeout, maxBuffer: 4 * 1024 * 1024, env: { ...process.env, ...env } },
      (err, stdout) => resolve({ code: err ? (typeof err.code === 'number' ? err.code : 1) : 0, out: String(stdout || '') }));
  });
}

// ---------- app names ----------
const NAMES_PS = `
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$m = @{}
try { Get-StartApps | ForEach-Object { if ($_.AppID -and $_.Name) { $m[$_.AppID] = $_.Name } } } catch {}
foreach ($root in 'HKCU:', 'HKLM:') {
  try {
    Get-ChildItem "$root\\Software\\Classes\\AppUserModelId" -ErrorAction Stop | ForEach-Object {
      $d = $_.GetValue('DisplayName')
      if ($d -and -not $d.StartsWith('@') -and -not $d.StartsWith('ms-resource') -and -not $m.ContainsKey($_.PSChildName)) { $m[$_.PSChildName] = $d }
    }
  } catch {}
}
$m | ConvertTo-Json -Compress
`;

// -> Map of lower-case app ID -> display name (empty off Windows or on failure)
async function appNames() {
  const { out } = await runPs(NAMES_PS);
  const map = new Map();
  try {
    const obj = JSON.parse(out.trim() || '{}');
    for (const [id, name] of Object.entries(obj)) {
      if (id && typeof name === 'string' && name.trim()) map.set(id.toLowerCase(), name.trim().slice(0, 60));
    }
  } catch {}
  return map;
}

// ---------- opening a notification ----------
// 1. Find the app's toast activator: the COM object Windows calls when you click one of its toasts
//    (registry CustomActivator, the Start menu shortcut's ToastActivatorCLSID, or a Store app's manifest).
// 2. Call it with the toast's launch argument, exactly as Windows does on a click.
//    Chrome, Edge, Teams, Outlook and most modern apps open the exact message this way.
// 3. No activator but a Store app: launch it with the argument (many apps read it).
// Exit 0 = done; anything else = the caller just opens the app.
const OPEN_PS = `
$ErrorActionPreference = 'Stop'
$aumid = $env:JINXIE_AUMID
$launch = [string]$env:JINXIE_LAUNCH
if (-not $aumid) { exit 3 }
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
[StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
public struct JinxieInputData { [MarshalAs(UnmanagedType.LPWStr)] public string Key; [MarshalAs(UnmanagedType.LPWStr)] public string Value; }
[ComImport, Guid("53E31837-6600-4A81-9395-75CFFE746F94"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface IJinxieToastCallback {
  void Activate([MarshalAs(UnmanagedType.LPWStr)] string appUserModelId, [MarshalAs(UnmanagedType.LPWStr)] string invokedArgs,
    [MarshalAs(UnmanagedType.LPArray, SizeParamIndex = 3)] JinxieInputData[] data, uint count);
}
[ComImport, Guid("2e941141-7f97-4756-ba1d-9decde894a3d"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface IJinxieAppActivation {
  [PreserveSig] int ActivateApplication([MarshalAs(UnmanagedType.LPWStr)] string appUserModelId, [MarshalAs(UnmanagedType.LPWStr)] string arguments, int options, out uint processId);
}
public static class JinxieOpen {
  [DllImport("user32.dll")] static extern bool AllowSetForegroundWindow(int pid);
  public static void Toast(string clsid, string aumid, string args) {
    AllowSetForegroundWindow(-1);
    Type t = Type.GetTypeFromCLSID(new Guid(clsid), true);
    object o = Activator.CreateInstance(t);
    try { ((IJinxieToastCallback)o).Activate(aumid, args, new JinxieInputData[0], 0); }
    finally { Marshal.ReleaseComObject(o); }
  }
  public static void Launch(string aumid, string args) {
    AllowSetForegroundWindow(-1);
    Type t = Type.GetTypeFromCLSID(new Guid("45BA127D-10A8-46EA-8AB7-56EA9078943C"), true);
    object o = Activator.CreateInstance(t);
    try { uint pid; int hr = ((IJinxieAppActivation)o).ActivateApplication(aumid, args, 0, out pid); if (hr < 0) Marshal.ThrowExceptionForHR(hr); }
    finally { Marshal.ReleaseComObject(o); }
  }
}
'@
function Find-Activator {
  foreach ($root in 'HKCU:', 'HKLM:') {
    try {
      $v = (Get-ItemProperty -LiteralPath "$root\\Software\\Classes\\AppUserModelId\\$aumid" -Name CustomActivator -ErrorAction Stop).CustomActivator
      if ($v) { return [string]$v }
    } catch {}
  }
  try {
    $apps = (New-Object -ComObject Shell.Application).NameSpace('shell:AppsFolder')
    foreach ($i in $apps.Items()) {
      if ($i.Path -eq $aumid) {
        $v = $i.ExtendedProperty('System.AppUserModel.ToastActivatorCLSID')
        if ($v -and ([string]$v) -notmatch '^\\{?0{8}-') { return [string]$v }
        break
      }
    }
  } catch {}
  if ($aumid -like '*!*') {
    try {
      $pfn = $aumid.Split('!')[0]
      $pkg = Get-AppxPackage | Where-Object { $_.PackageFamilyName -eq $pfn } | Select-Object -First 1
      if ($pkg) {
        $xml = Get-Content -Raw -LiteralPath (Join-Path $pkg.InstallLocation 'AppxManifest.xml')
        if ($xml -match 'ToastActivatorCLSID="([^"]+)"') { return $Matches[1] }
      }
    } catch {}
  }
  return $null
}
$clsid = Find-Activator
if ($clsid) {
  try { [JinxieOpen]::Toast($clsid, $aumid, $launch); 'toast'; exit 0 } catch { Write-Error $_ }
}
if ($aumid -like '*!*') {
  try { [JinxieOpen]::Launch($aumid, $launch); 'launch'; exit 0 } catch { Write-Error $_ }
}
exit 2
`;

// -> 'toast' (opened like a click on the toast), 'launch' (app launched with the toast's argument), or null
async function openToast(aumid, launch) {
  if (!aumid || !/^[\w.\-!{}]+$/.test(aumid)) return null;
  const { code, out } = await runPs(OPEN_PS, { JINXIE_AUMID: aumid, JINXIE_LAUNCH: String(launch || '') }, 20000);
  if (code !== 0) return null;
  const how = out.trim().split(/\r?\n/).pop();
  return how === 'toast' || how === 'launch' ? how : null;
}

module.exports = { appNames, openToast, runPs, NAMES_PS, OPEN_PS };
