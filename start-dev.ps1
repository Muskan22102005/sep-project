<#
Start both backend and frontend dev servers in separate PowerShell windows.

Usage:
  - Right-click -> Run with PowerShell
  - Or from an elevated PowerShell prompt:
      & "D:\.venv\start-dev.ps1"

Options:
  -OpenBrowser:$true  (default)  -- opens the frontend URL in your default browser
  -BackendPort 5000 (default)    -- port the backend binds to
  -FrontendPort 3010 (default)   -- port the frontend dev server binds to

Notes:
  - Requires Python launcher (py) on PATH and npm available for frontend.
  - The script opens two new PowerShell windows so you can see logs independently.
#>

param(
    [bool]$OpenBrowser = $true,
    [int]$BackendPort = 5000,
    [int]$FrontendPort = 3010
)

Set-StrictMode -Version Latest

try { $scriptRoot = Split-Path -Parent $MyInvocation.MyCommand.Definition } catch { $scriptRoot = Get-Location }

$backendDir  = Join-Path $scriptRoot 'backend'
$frontendDir = Join-Path $scriptRoot 'frontend'

Write-Host "Starting frontend from: $frontendDir" -ForegroundColor Cyan

# Start the frontend in a new PowerShell window so logs are separate
$frontendArgs = @(
    '-NoExit',
    '-Command',
    "Set-Location -LiteralPath '$frontendDir'; npm run dev"
)
Start-Process -FilePath powershell -ArgumentList $frontendArgs -WorkingDirectory $frontendDir -WindowStyle Normal

# Give the frontend a moment to initialize
Start-Sleep -Seconds 1

if ($OpenBrowser) {
    Start-Sleep -Seconds 2
    $url = "http://localhost:$FrontendPort"
    Write-Host "Opening browser to $url" -ForegroundColor Green
    Start-Process $url
}

Write-Host "Preparing to start backend (Flask) inline in this terminal..." -ForegroundColor Yellow

Set-Location -LiteralPath $backendDir

# Try to activate a virtualenv if present
$venvCandidates = @('venv', '.venv', 'env', '.env')
$activatedVenv = $null

foreach ($cand in $venvCandidates) {
    $maybe = Join-Path $backendDir $cand
    if (Test-Path $maybe) {
        $activate = Join-Path $maybe 'Scripts\Activate.ps1'
        if (Test-Path $activate) {
            Write-Host "Activating virtualenv from: $maybe"
            try { . $activate; $activatedVenv = $maybe; break } catch { $err = $_; Write-Warning ("Failed to activate {0}: {1}" -f $activate, $err) }
        }
    }
}

if (-not $activatedVenv -and $env:VIRTUAL_ENV) {
    $maybe = $env:VIRTUAL_ENV
    $activate = Join-Path $maybe 'Scripts\Activate.ps1'
    if (Test-Path $activate) {
        Write-Host "Activating virtualenv from VIRTUAL_ENV: $maybe"
    try { . $activate; $activatedVenv = $maybe } catch { $err = $_; Write-Warning ("Failed to activate {0}: {1}" -f $activate, $err) }
    }
}

# Determine python executable
$pythonCmd = $null
try { $pythonCmd = (Get-Command python -ErrorAction SilentlyContinue).Path } catch {}
if (-not $pythonCmd) { try { $pythonCmd = (Get-Command python3 -ErrorAction SilentlyContinue).Path } catch {} }
if (-not $pythonCmd) { Write-Error "Python not found in PATH and no virtualenv activated. Please install Python or create/activate a virtualenv."; exit 1 }

Write-Host "Using Python: $pythonCmd" -ForegroundColor Cyan

Write-Host "Running backend: $pythonCmd run.py (press Ctrl+C to stop)" -ForegroundColor Cyan
& $pythonCmd (Join-Path $backendDir 'run.py')
