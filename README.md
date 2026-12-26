# ▲ ViperPad — Open-Source Falcon BMS 4.37 / 4.38 Tactical Tablet Cockpit

**ViperPad** is a free, **open-source (MIT)** F-16C Block 50/52 remote cockpit, 30 FPS MFD/RWR display suite, tactical briefing & 4K moving map, airport taxi chart viewer, and radio comms deck for **Falcon BMS 4.37 & 4.38**.

Run it directly from Python source **or** download the pre-built `ViperPad.exe` compiled transparently by **GitHub Actions** from this repository's public source code. Open the local LAN URL on your **iPad, Android tablet, or secondary touchscreen** and fly Cold & Dark → Taxi → Radio Comms → Combat with **zero keyboard or mouse**.

---

## 🚀 Getting Started (Choose Either Option)

### Option A — Run Directly from Source (Transparent, No `.exe` Needed)
Requires Python 3.10+ on your Windows Flight Sim PC:
```powershell
git clone https://github.com/akif61/ViperPad-BMS.git
cd ViperPad-BMS
pip install -r requirements.txt
python viperpad_launcher.py
```
*(Or run headless CLI mode with `python bms437_bridge.py`, or `--demo` to preview without BMS running.)*

### Option B — Download Standalone `ViperPad.exe` (Built by GitHub Actions)
1. Go to the **[GitHub Releases](https://github.com/akif61/ViperPad-BMS/releases)** page and download **`ViperPad.exe`** (compiled directly from this public source via [`.github/workflows/build-exe.yml`](.github/workflows/build-exe.yml) with SHA-256 checksum).
2. Double-click **`ViperPad.exe`** — no Python installation needed.
   *(Because indie open-source releases are not EV-signed, Windows SmartScreen may show a standard unsigned-app warning; you can always verify the SHA-256 checksum or run Option A directly from source.)*
3. Open the displayed **`http://<YOUR-PC-IP>:8080`** URL on your tablet (same Wi-Fi network) and tap **`LINK` → `CONNECT`**.

---

## ⚙️ Required Falcon BMS 4.37 / 4.38 Configuration (RTT, Briefing & ACMI)

> 💡 **1-Click Setup:** Inside `viperpad_launcher.py` / `ViperPad.exe`, click **`⚙ RTT / ACMI Setup` → `⚡ Auto-Apply to User.cfg`** to check and apply these settings automatically (creates a `.bak` backup first).

### 1. Edit `<Falcon BMS>\User\Config\Falcon BMS User.cfg`
Paste the following lines **ABOVE** `// LAUNCHER OVERRIDES BEGIN HERE`:

```cfg
// =========================================================================
// ViperPad — Required Falcon BMS 4.37 / 4.38 Settings
// =========================================================================

// 1. Live 30 FPS Shared Memory RTT Textures (LMFD, RMFD, RWR CRT, DED, PFL)
set g_bExportRTTTextures 1
set g_nRTTExportBatchSize 2

// 2. Mission Briefing PRINT Export (syncs real steerpoints & comms to 4K Map)
set g_nPrintToFile 1
set g_bAppendToBriefingFile 0
set g_bBriefHTML 0

// 3. Optional: Real-Time ACMI / Tacview Telemetry Export
set g_bTacviewRealTime 1
```

### 2. Enable Shared Memory Displays in BMS Launcher (RTT)
In **Falcon BMS Launcher → Cockpit Displays (External Displays)**, enable Shared Memory / RTT export for:
- **Left MFD (`LMFD`)**
- **Right MFD (`RMFD`)**
- **RWR (`RWR`)**

ViperPad reads `FlightData2.RTT_area` automatically — no manual crop coordinates required.

### 3. Sync Mission Waypoints & Threats
- Open your **Mission Briefing** screen in BMS and click **`PRINT`**.
- BMS writes `User\Briefings\briefing.txt`, and ViperPad automatically plots your real **Steerpoints (`STPT 1..N`)**, **Target**, **Ordnance**, **Comms Step-Ladder**, and **SAM Threat Rings** on the 4K Korea Map.

### 4. Auto-Detection & Firewall
- **Auto-Detection:** Automatically discovers any user's **Falcon BMS 4.37** or **4.38** install via Windows Registry (`BMS - Auto.key`, `briefing.txt`, 4K Maps, KTO Charts, `Stations+Ils.dat`). You can also pick any custom folder using **`📁 BMS Folder`** inside the plugin window.
- **Windows Firewall:** Allow private LAN inbound traffic on **TCP `8080`** (Web App / 4K Maps & Charts) and **TCP `8765`** (30 FPS Telemetry & RTT WebSocket).

---

## ✨ Key Features

- **Main Flight Deck (`FLY`)**: 30 FPS live RTT **LMFD**, **RMFD**, and **ALR-56M RWR CRT**, 1:1 aligned square MFD OSB bezels, live green-phosphor **5×25 DED**, and full **ICP**.
- **Ultra-HD Zoom-Adaptive Photo-Cockpit (`PIT`)**: `4220 × 4771` F-16C Block 50/52 cockpit blueprint with focal-point two-finger pinch-zoom (up to `9×`), 8 camera presets, zoom-adaptive 1:1 physical 3D metallic switches/guards/rotaries, **live RPM Throttle Idle Detent (`SimThrottleIdleDetent`)**, **Press-and-Hold Canopy Rocker (`AFCanopyInc` / `AFCanopyDec`)**, **Canopy Spider Lock**, and **Tactile Card Mode**.
- **Tactical Radio Comms Deck (`RADIO`)**: Always accessible from the left navigation rail — **Tower / ATC (`T`)**, **AWACS (`Q`)**, **Tanker (`Y`)**, **Wingman (`W`)**, **Element (`E`)**, **Flight (`R`)**, live `1–9` manual menu keypad, and UHF/VHF PTT.
- **4K Calibrated Moving Map (`MAP`) & Briefing Hub (`BRIEF`)**: Serves official full `4096 × 4096` BMS maps (**Dark Night 4K**, **Tactical 4K**, **Airbases 4K**, **Elevation 4K**, **RNAV 4K**) with calibrated convergent KTO projection, high-contrast live F-16 ownship, Bullseye range rings, and live mission steerpoints.
- **Airport Taxi & Official KTO Charts (`TAXI`)**: Indexes your BMS `Docs\03 KTO Charts` (Airport, EOR, ILS, SID, Approach) and parses `Data\Campaign\Stations+Ils.dat` for real Tower, Ground, ATIS, Departure, ILS, and TACAN frequencies.
- **Mission Decks & Custom Studio (`DECKS`)**: 6 ready-to-fly decks + 12-column custom builder + **DAY / NIGHT / NVG** lighting themes.

---

## Security & Privacy
- 100% local LAN only (`127.0.0.1` / your private Wi-Fi) — zero external network calls, zero telemetry, zero tracking.
- Licensed under the **[MIT License](LICENSE)**.

## Credits
- F-16C Block 50/52 Cockpit Diagram illustration by Martin "Pegasus" Schmitt & Prohm "Rama" Snitwong (SimPits / Lockheed Martin reference).
- Built for the **Falcon BMS** community.
