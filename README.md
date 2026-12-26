# ▲ ViperPad — Falcon BMS 4.37 / 4.38 Tactical Tablet Cockpit Plugin

**Single-file Windows plugin (`ViperPad.exe`)** — zero Python installation required. Launch **`ViperPad.exe`** on your Flight Sim PC, open the displayed address on your **iPad, Android tablet, or secondary touchscreen**, and fly a full F-16C Block 50/52 Cold & Dark ramp start, taxi, radio comms, and combat sortie without touching your keyboard or mouse.

---

## ⚡ Quick Download & Start (1-Minute Setup)

1. **Download [`ViperPad.exe`](./ViperPad.exe?raw=true)** (or grab it from the **[Releases](https://github.com/akif61/ViperPad-BMS/releases)** page).
2. **Double-click `ViperPad.exe`** on your Windows Flight Sim PC.
   - *(If Windows SmartScreen warns about an unsigned app, click **More info → Run anyway**.)*
   - ViperPad automatically detects **any user's Falcon BMS 4.37 or 4.38** installation via Windows Registry. If your install is on a custom drive/folder, click **`📁 BMS Folder`** inside the plugin window once and select your Falcon BMS root folder.
3. **Open the displayed URL on your tablet** (same Wi-Fi network):
   ```text
   http://<YOUR-PC-IP>:8080
   ```
4. **Tap `LINK` → `CONNECT`** inside the tablet interface (or add to Home Screen for fullscreen PWA mode).

---

## ⚙️ Required Falcon BMS 4.37 / 4.38 Configuration (RTT, Briefing & ACMI)

> 💡 **Tip:** Inside `ViperPad.exe`, you can click **`⚙ RTT / ACMI Setup` → `⚡ Auto-Apply to User.cfg`** to apply all of these lines automatically (with an automatic `.bak` backup).

### 1. Edit `<Falcon BMS>\User\Config\Falcon BMS User.cfg`
Open `User\Config\Falcon BMS User.cfg` in Notepad and paste the following lines **ABOVE** `// LAUNCHER OVERRIDES BEGIN HERE`:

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
In **Falcon BMS Launcher → Cockpit Displays (External Displays)**:
- Ensure **Shared Memory / RTT Export** is enabled for:
  - **Left MFD (`LMFD`)**
  - **Right MFD (`RMFD`)**
  - **RWR (`RWR`)**
- ViperPad reads `FlightData2.RTT_area` automatically — no manual pixel coordinates needed.

### 3. Sync Your Live Mission Waypoints & Threats to the 4K Map
- Inside Falcon BMS, open your **Mission Briefing** screen and click **`PRINT`**.
- BMS writes `User\Briefings\briefing.txt`, and ViperPad automatically pushes your exact **Steerpoints (`STPT 1..N`)**, **Target**, **Ordnance**, **Comms Step-Ladder**, and **Threat Rings** directly onto the tablet's 4K Korea Map.

### 4. Keyfile & Windows Firewall
- **Keyfile:** ViperPad automatically loads `<BMS>\User\Config\BMS - Auto.key` (fallback `BMS - Full.key`) and sends real DirectInput scancodes (including press-and-hold keys for Canopy Open/Close).
- **Windows Firewall:** Allow private LAN access on **TCP ports `8080`** (Tablet Web App & 4K Maps/Charts) and **`8765`** (30 FPS Telemetry & RTT WebSocket).

---

## ✨ What's Included Inside `ViperPad.exe`

- **Main Flight Deck (`FLY`)**: 30 FPS live RTT **LMFD**, **RMFD**, and **ALR-56M RWR CRT**, 1:1 aligned square MFD OSB bezels, live green-phosphor **5×25 DED**, and full **ICP**.
- **Ultra-HD Zoom-Adaptive Photo-Cockpit (`PIT`)**: `4220 × 4771` F-16C Block 50/52 blueprint with two-finger focal-point pinch-zoom (up to `9×`), 8 camera presets, zoom-adaptive 1:1 physical 3D metallic switches/guards/rotaries, **live RPM Throttle Idle Detent (`SimThrottleIdleDetent`)**, **Press-and-Hold Canopy Rocker (`AFCanopyInc` / `AFCanopyDec`)**, **Canopy Spider Lock**, and **Tactile Card Mode**.
- **Tactical Radio Comms Deck (`RADIO`)**: Accessible from the left rail on every page — **Tower / ATC (`T`)**, **AWACS (`Q`)**, **Tanker (`Y`)**, **Wingman (`W`)**, **Element (`E`)**, **Flight (`R`)**, live `1–9` manual menu keypad, and UHF/VHF PTT.
- **4K Calibrated Moving Map (`MAP`) & Mission Briefing (`BRIEF`)**: Serves full `4096 × 4096` official BMS maps (**Dark Night 4K**, **Tactical 4K**, **Airbases 4K**, **Elevation 4K**, **RNAV 4K**) with calibrated convergent KTO projection, high-contrast live F-16 ownship, Bullseye range rings, and live mission steerpoints.
- **Airport Taxi Charts (`TAXI`)**: Automatically indexes your BMS `Docs\03 KTO Charts` (Airport, EOR, ILS, SID, Approach) and `Data\Campaign\Stations+Ils.dat` frequencies with pinch-zoom & night invert.
- **Mission Decks & Custom Studio (`DECKS`)**: 6 ready-to-fly decks + 12-column custom builder + **DAY / NIGHT / NVG** themes.

---

## Compatibility
- **Windows 10 / 11 (64-bit)**
- **Falcon BMS 4.37** (verified on 4.37.8) & **Falcon BMS 4.38 / 4.38.2**
- **Tablets:** iPad (Safari / Chrome), Android Tablet (Chrome / Edge / Opera), or any PC/touchscreen browser.
