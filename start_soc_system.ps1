<#
.SYNOPSIS
    One-click launcher for the DPI/IDS/IPS full stack: FastAPI backend with the embedded
    packet pipeline, plus the React SOC frontend.
.DESCRIPTION
    Starts the backend on http://127.0.0.1:8000 and the Vite frontend on http://127.0.0.1:5173
    in separate PowerShell windows. The backend runs the DPI/IDS/IPS pipeline in-process and
    feeds the dashboard from it.

    Packet source (pick one):
      -Pcap <file>       replay a PCAP/PCAPNG file (default: sample_vpn_traffic.pcap)
      -Interface <n>     live capture on an interface number or name (needs Npcap + admin)
      -Tunnel            live capture on the WireGuard/Wintun tunnel adapter
      -ApiOnly           no packet source (dashboard will show no traffic)

    Secrets: if ADMIN_API_KEY / DASHBOARD_WS_TOKEN are not already set in the environment,
    random per-run values are generated. The read-only DASHBOARD_WS_TOKEN is passed to the
    frontend as VITE_WS_TOKEN; ADMIN_API_KEY is only printed here for pasting into Settings.
.EXAMPLE
    .\start_soc_system.ps1
    .\start_soc_system.ps1 -Pcap .\captures\office.pcapng -PcapRate realtime
    .\start_soc_system.ps1 -Interface 3
#>
[CmdletBinding(DefaultParameterSetName = "Pcap")]
param(
    [Parameter(ParameterSetName = "Pcap")][string]$Pcap = "sample_vpn_traffic.pcap",
    [Parameter(ParameterSetName = "Pcap")][ValidateSet("fastest", "realtime")][string]$PcapRate = "fastest",
    [Parameter(ParameterSetName = "Live")][string]$Interface,
    [Parameter(ParameterSetName = "Tunnel")][switch]$Tunnel,
    [Parameter(ParameterSetName = "ApiOnly")][switch]$ApiOnly,
    [switch]$IpsActive
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$Python = Join-Path $Root ".venv\Scripts\python.exe"
if (-not (Test-Path $Python)) {
    Write-Host "Python venv not found at $Python" -ForegroundColor Red
    Write-Host "Create it first:  python -m venv .venv ; .\.venv\Scripts\python -m pip install -r requirements.txt" -ForegroundColor Yellow
    exit 1
}
if (-not (Test-Path (Join-Path $Root "frontend\node_modules"))) {
    Write-Host "Frontend dependencies missing. Run:  cd frontend ; npm ci" -ForegroundColor Red
    exit 1
}

function New-RandomToken {
    $bytes = New-Object byte[] 32
    [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
    return [Convert]::ToBase64String($bytes).TrimEnd("=").Replace("+", "-").Replace("/", "_")
}

if (-not $env:ADMIN_API_KEY) { $env:ADMIN_API_KEY = New-RandomToken }
if (-not $env:DASHBOARD_WS_TOKEN) { $env:DASHBOARD_WS_TOKEN = New-RandomToken }
$env:VITE_WS_TOKEN = $env:DASHBOARD_WS_TOKEN
$env:PYTHONPATH = $Root

# Packet source for the embedded pipeline (child windows inherit these variables)
$env:DPI_PCAP_PATH = ""; $env:DPI_INTERFACE = ""; $env:DPI_TUNNEL = ""
switch ($PSCmdlet.ParameterSetName) {
    "Pcap" {
        $PcapFull = if ([System.IO.Path]::IsPathRooted($Pcap)) { $Pcap } else { Join-Path $Root $Pcap }
        if (-not (Test-Path $PcapFull)) { Write-Host "PCAP not found: $PcapFull" -ForegroundColor Red; exit 1 }
        $env:DPI_PCAP_PATH = $PcapFull
        $env:DPI_PCAP_RATE = $PcapRate
        $SourceDesc = "PCAP replay: $PcapFull ($PcapRate)"
    }
    "Live" { $env:DPI_INTERFACE = $Interface; $SourceDesc = "Live capture: interface $Interface" }
    "Tunnel" { $env:DPI_TUNNEL = "true"; $SourceDesc = "Live capture: WireGuard tunnel adapter" }
    "ApiOnly" { $SourceDesc = "API-only (no packet source)" }
}
$env:DPI_IPS_ACTIVE = if ($IpsActive) { "true" } else { "false" }

Write-Host "============================================================" -ForegroundColor Cyan
Write-Host " DPI/IDS/IPS SOC Full-Stack Launch Script" -ForegroundColor Green
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host " Packet source: $SourceDesc" -ForegroundColor White

Write-Host "[1/2] Launching FastAPI backend + embedded pipeline on port 8000..." -ForegroundColor Yellow
Start-Process powershell -WorkingDirectory $Root -ArgumentList @(
    "-NoExit", "-Command",
    "& '$Python' -m uvicorn backend.api.main:create_app --factory --host 127.0.0.1 --port 8000"
)

Write-Host "[2/2] Launching React Vite SOC frontend on port 5173..." -ForegroundColor Yellow
Start-Process powershell -WorkingDirectory (Join-Path $Root "frontend") -ArgumentList @(
    "-NoExit", "-Command", "npm run dev"
)

Write-Host "============================================================" -ForegroundColor Cyan
Write-Host " Backend API:   http://127.0.0.1:8000/api/v1/health" -ForegroundColor White
Write-Host " WebSocket:     ws://127.0.0.1:8000/ws/monitor" -ForegroundColor White
Write-Host " SOC Dashboard: http://127.0.0.1:5173" -ForegroundColor White
Write-Host " Admin API key (paste in Settings for firewall actions): $env:ADMIN_API_KEY" -ForegroundColor Magenta
Write-Host "============================================================" -ForegroundColor Cyan
