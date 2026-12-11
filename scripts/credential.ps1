param(
  [Parameter(Mandatory)][ValidateSet('set','delete')][string]$Action,
  [Parameter(Mandatory)][guid]$ProfileId,
  [switch]$Practice
)
$ErrorActionPreference = 'Stop'
if ($env:OS -ne 'Windows_NT') { throw 'Windows user protection is required.' }
Add-Type -AssemblyName System.Security
$root = if ($Practice) { Join-Path $PSScriptRoot '..\.data\phase-1.3-practice' } elseif ($env:TAVERN_DATA_ROOT) { [IO.Path]::GetFullPath($env:TAVERN_DATA_ROOT) } else { Join-Path $PSScriptRoot '..\.data' }
$data = Get-Content -LiteralPath (Join-Path $root 'connections.json') -Raw -Encoding UTF8 | ConvertFrom-Json
$p = @($data.profiles | Where-Object { $_.id -ceq $ProfileId.ToString() })
if ($p.Count -ne 1) { throw 'Unknown profile' }
$base = $p[0].base
if ($base -cnotmatch '^https://[a-z0-9.-]+(/[A-Za-z0-9_-]+)*$') { throw 'Remote HTTPS profiles only' }
$binding = '["' + $ProfileId.ToString() + '","' + $base + '"]'
$bytes = [Text.Encoding]::UTF8.GetBytes($binding)
$ref = [BitConverter]::ToString([Security.Cryptography.SHA256]::Create().ComputeHash($bytes)).Replace('-','').ToLowerInvariant()
$file = Join-Path $root ($ref + '.dpapi')
Write-Host "Profile $ProfileId  $base"
if ((Read-Host "Type $Action to confirm this destination") -cne $Action) { throw 'Cancelled' }
if ($Action -eq 'delete') { [IO.File]::Delete($file); return }
$secret = Read-Host 'API credential' -AsSecureString
if ($secret.Length -lt 8 -or $secret.Length -gt 1024) { throw 'Invalid credential length' }
$ptr = [Runtime.InteropServices.Marshal]::SecureStringToGlobalAllocUnicode($secret)
try {
  $plain = New-Object byte[] ($secret.Length * 2)
  [Runtime.InteropServices.Marshal]::Copy($ptr,$plain,0,$plain.Length)
  $cipher = [Security.Cryptography.ProtectedData]::Protect($plain,$bytes,'CurrentUser')
  $tmp = $file + '.' + [guid]::NewGuid()
  [IO.File]::WriteAllBytes($tmp,$cipher)
  if ([IO.File]::Exists($file)) { [IO.File]::Replace($tmp,$file,[System.Management.Automation.Language.NullString]::Value) }
  else { [IO.File]::Move($tmp,$file) }
} finally {
  if ($plain) { [Array]::Clear($plain,0,$plain.Length) }
  [Runtime.InteropServices.Marshal]::ZeroFreeGlobalAllocUnicode($ptr)
  $secret.Dispose()
}
