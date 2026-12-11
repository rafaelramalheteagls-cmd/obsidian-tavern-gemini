param(
  [Parameter(Mandatory = $true)][ValidateSet('A','B','C','D','F')][string]$Scenario,
  [Parameter(Mandatory = $true)][string]$Reference,
  [switch]$ConfirmedFree,
  [switch]$ConfirmedOwnerUse
)

$ErrorActionPreference = 'Stop'
if (-not ($ConfirmedFree -and $ConfirmedOwnerUse)) {
  throw 'Confirm current free access and provider permission for this owner-operated trial before launching.'
}

$source = (Resolve-Path -LiteralPath $Reference).Path
$priorRoot = $env:TAVERN_DATA_ROOT
Push-Location (Split-Path $PSScriptRoot -Parent)
try {
  $node = '.\.tools\node_modules\node-win-x64\bin\node.exe'
  $trialRoot = & $node --import tsx scripts/prepare-reliability-trial.mts $Scenario $source --confirmed-free --confirmed-owner-use
  if ($LASTEXITCODE -ne 0) { throw 'Trial preparation failed before launching.' }
  $env:TAVERN_DATA_ROOT = $trialRoot
  Write-Host 'Synthetic trial only. The app requires a protected key, explicit review and one manual send.'
  .\tavern.cmd start open
} finally {
  $env:TAVERN_DATA_ROOT = $priorRoot
  Pop-Location
}
