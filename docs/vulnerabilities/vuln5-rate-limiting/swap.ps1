param([Parameter(Mandatory=$true)][ValidateSet('vulnerable','secure')][string]$To)
$root = Join-Path $PSScriptRoot '..\..\..' | Resolve-Path
$gw   = Join-Path $root 'gateway\src\index.js'
$auth = Join-Path $root 'services\auth\src\routes.js'
$suffix = if ($To -eq 'vulnerable') { 'VULNERABLE' } else { 'SECURE' }
Copy-Item -Path (Join-Path $PSScriptRoot "gateway-index.$suffix.js") -Destination $gw -Force
Copy-Item -Path (Join-Path $PSScriptRoot "auth-routes.$suffix.js") -Destination $auth -Force
Write-Host "Switched gateway + auth to the $To version."
Write-Host "Now run: docker compose up -d --build gateway auth"
