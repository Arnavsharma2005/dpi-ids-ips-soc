# Deep Packet Inspection (DPI) & Network IDS/IPS Platform with React SOC Dashboard

A Python deep-packet-inspection engine that decodes traffic, reassembles TCP streams, runs signature and ML detection, and decides whether to allow, alert on or block each packet. A FastAPI backend serves the results, and a React console shows them live.

![Overview: 7 packets inspected, split by verdict](docs/screenshots/overview.png)

The Overview leads with every inspected packet split by the engine's final verdict. Blocks are drawn hatched while blocking is off (the default), because the engine only records what it *would* block and the packet still goes through. All numbers on these screenshots come from replaying the bundled `sample_vpn_traffic.pcap` (7 packets) through the real pipeline.

| Alerts | Packets |
|---|---|
| ![Alerts table with severity, category and verdict](docs/screenshots/alerts.png) | ![Packet header summaries with per-packet decisions](docs/screenshots/packets.png) |
| Every signature and model hit, filterable by address, severity and category. | Header summaries of recent packets with each packet's decision. Raw payloads are not sent through the API. |

---

## 1. Architecture Overview

- **Packet Capture & Dispatching**: Scapy/Npcap socket ingestion and PCAP replay with L2-L4 protocol decoding (Ethernet, VLAN, IPv4, IPv6, TCP, UDP, ICMP, ARP).
- **Stream Reassembly & DPI**: TCP stream reassembly, out-of-order buffer tracking, and L7 protocol inspection (HTTP, DNS, TLS SNI).
- **Intrusion Detection**: Heuristic signature detectors (SQL injection, XSS, Path traversal, Command injection, Port scanning, SYN flood, DNS tunneling/DGA) and Threat Intelligence IOC reputation matching.
- **Machine Learning**: Asynchronous dual-engine runtime combining supervised attack classification (Random Forest) and unsupervised behavioral anomaly detection (Isolation Forest).
- **Mitigation & IPS**: Stateful IP blocking enforcer supporting safe simulation mode and Windows Defender Firewall (`netsh advfirewall`) integration within a restricted laboratory subnet (`10.10.0.0/24`).
- **REST & Real-Time APIs**: Centralized Python FastAPI backend providing REST endpoints and WebSocket live event streaming (`WS /ws/monitor`).
- **SOC Frontend**: A light, low-decoration console built with React 19, TypeScript, Vite, Tailwind CSS v4, Lucide icons and Recharts. Pages: Overview, Live traffic, Alerts, Flows, Packets, ML detection, Firewall, Email alerts, Settings. Figures come from the REST API or the live WebSocket feed.

---

## 2. Requirements & Prerequisites

### System Requirements
- **OS**: Windows 10/11 (or Linux)
- **Python**: Python 3.12 (64-bit). The shipped ML models need scikit-learn 1.9.1, which `requirements.txt` pins.
- **Node.js**: Node.js 18+ (Node.js 20+ recommended)
- **Capture Driver (Optional for Live Interfaces)**: [Npcap](https://npcap.com/) (installed with WinPcap API-compatible mode). If absent, synthetic replay and socket processing remain fully operational.


---

## 3. Quick Start

All commands run from the repository root (the folder containing `backend/`, `dpi/`, `frontend/` and `requirements.txt`).

### Step 1: Python backend environment
```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python -m pip install --upgrade pip
.\.venv\Scripts\python -m pip install -r requirements.txt
```

### Step 2: React frontend environment
```powershell
cd frontend
npm ci
cd ..
```

### Step 3: Configuration
There are **no built-in default secrets**. The backend refuses firewall actions unless `ADMIN_API_KEY` is set, and rejects WebSocket clients unless `DASHBOARD_WS_TOKEN` (or `ADMIN_API_KEY`) is set. The launcher in section 4 generates both for you. To manage them yourself, copy the templates:
```powershell
copy .env.example .env
copy frontend\.env.example frontend\.env.local
```
`frontend\.env.local` → `VITE_WS_TOKEN` must equal the backend `DASHBOARD_WS_TOKEN`. Never put `ADMIN_API_KEY` in a `VITE_*` variable, because every `VITE_*` value is readable in the browser bundle. Paste the admin key into the dashboard's Settings page only when you need firewall block/unblock.

---

## 4. Launching the System

The FastAPI backend runs the DPI/IDS/IPS pipeline **in the same process** and serves its live results. The packet source is chosen with `DPI_*` environment variables. If none is set, the API runs in API-only mode and the dashboard shows no traffic.

| Variable | Meaning |
|---|---|
| `DPI_PCAP_PATH` | Replay a PCAP/PCAPNG file |
| `DPI_PCAP_RATE` | `fastest` (default) or `realtime` |
| `DPI_INTERFACE` | Live capture on an interface number or name (Npcap + Administrator) |
| `DPI_TUNNEL` | `true` to capture on the WireGuard/Wintun tunnel adapter |
| `DPI_IPS_ACTIVE` | `true` for active prevention (default: monitoring / simulation) |
| `DPI_VPN_SUBNETS`, `DPI_WORKERS`, `DPI_QUEUE_SIZE`, `DPI_BPF_FILTER`, `DPI_LOG_FILE` | Pipeline tuning |

### One-click launcher (Windows PowerShell)
```powershell
.\start_soc_system.ps1                      # replays sample_vpn_traffic.pcap
.\start_soc_system.ps1 -Pcap .\capture.pcapng -PcapRate realtime
.\start_soc_system.ps1 -Interface 3         # live capture (run as Administrator)
.\start_soc_system.ps1 -Tunnel              # WireGuard tunnel adapter
```
The launcher opens the backend (port 8000) and the frontend (port 5173) in two windows. It generates per-run `ADMIN_API_KEY` / `DASHBOARD_WS_TOKEN` values when they aren't already set, and prints the admin key.

### Manual launch
**Terminal 1: backend + pipeline**
```powershell
$env:PYTHONPATH = "."
$env:ADMIN_API_KEY = "<long random string>"
$env:DASHBOARD_WS_TOKEN = "<another long random string>"
$env:DPI_PCAP_PATH = "sample_vpn_traffic.pcap"
.\.venv\Scripts\python -m uvicorn backend.api.main:create_app --factory --host 127.0.0.1 --port 8000
```
**Terminal 2: frontend**
```powershell
cd frontend
$env:VITE_WS_TOKEN = "<same value as DASHBOARD_WS_TOKEN>"
npm run dev
```
Open **`http://127.0.0.1:5173`**. `GET /api/v1/health` should report `dpi_pipeline.status = "active"`.

The standalone terminal-dashboard server (no web UI) is still available: `.\.venv\Scripts\python server_main.py --pcap sample_vpn_traffic.pcap`.

---

## 5. Verification & Testing

### Backend unit & integration tests
```powershell
$env:PYTHONPATH = "."
.\.venv\Scripts\python -m pytest tests/
```
Two tests skip unless the CIC-IDS2017 dataset is present under `ml/data/datasets/cicids2017`.

### Frontend tests (Vitest), lint and production build
```powershell
cd frontend
npm test
npm run lint
npm run build
```

---

## 6. Directory Structure

```
├── backend/              # FastAPI REST routes, schemas, WebSocket manager, pipeline adapters
├── capture/              # Interface discovery & live capture
├── parser/               # Packet dispatcher & L2-L4 protocol decoders
├── flow/, reassembly/    # Flow tracking, TCP/IP stream reassembly
├── dpi/                  # L7 inspection (HTTP, DNS, TLS) & signature matcher
├── ids/                  # Detectors & threat-intelligence IOC engine
├── ips/                  # Decision engine, blocking manager, Windows Firewall/WFP enforcers
├── ml/                   # Random Forest / Isolation Forest artifacts, runtime, training
├── network/              # ARP/DHCP/ICMP inspection, topology
├── server/               # Multi-client pipeline server, worker pool, WireGuard management
│                         #   (writes wireguard_config/ at runtime; git-ignored, holds private keys)
├── rules/                # DPI, IDS and firewall rule files
├── frontend/             # React SOC dashboard (Vite, React 19, Tailwind v4)
├── docs/                 # Architecture, audit and remediation documents; screenshots/
├── sample_vpn_traffic.pcap  # 7-packet demo capture used by the Quick Start
├── tests/                # Backend test suite
├── requirements.txt      # Python dependencies (pinned scikit-learn for model artifacts)
├── server_main.py        # Standalone terminal-dashboard server
└── start_soc_system.ps1  # Full-stack launcher
```
