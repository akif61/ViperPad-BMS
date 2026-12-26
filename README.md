# ViperPad — Falcon BMS 4.37 / 4.38 Tactical Tablet Cockpit

**ViperPad** is a tablet-first, zero-build **F-16C Block 50/52** remote cockpit, 30 FPS MFD/RWR display suite, tactical briefing & 4K moving map, airport taxi chart viewer, and radio comms deck for **Falcon BMS 4.37 & 4.38**.

Run one lightweight Python bridge on your flight-sim PC and open ViperPad in Safari/Chrome on any iPad, Android tablet, or secondary touchscreen over your local Wi-Fi — **complete a full Cold & Dark ramp start, taxi, radio calls, and combat sortie without touching your keyboard or mouse.**

---

## Key Features

- **Main Flight Deck (`FLY`)**:
  - **30 FPS Live RTT Streaming** of **Left MFD**, **Right MFD**, and **ALR-56M RWR CRT** directly from `FalconTexturesSharedMemoryArea` (DDS/DX10/DIB stride-aware decoder on a decoupled background thread).
  - Exact 1:1 square MFD bezels with 20 aligned OSB buttons (clockwise `1–5`, `6–10`, `15–11`, `20–16`) + GAIN/SYM/CON/BRT rockers.
  - **Green-phosphor 5×25 DED** synced live from BMS Shared Memory + full **ICP** (keypad, Dobber, `+/-`, Drift C/O / Warn Reset, WX, thumbwheels).
  - Complete offline interactive avionics simulator when disconnected from BMS.

- **Ultra-HD Zoom-Adaptive Photo-Cockpit (`PIT`)**:
  - Single **`4220 × 4771` Ultra-HD F-16C Block 50/52** cockpit blueprint with smooth two-finger focal-point pinch-to-zoom (up to `9×`), pan, double-tap zoom, and 8 instant camera presets.
  - **Zoom-Adaptive LOD**: stays clean at full-cockpit overview; zooming in (`≥ 2.2×`) reveals **1:1 physical 3D metallic bat-handle switches, hinged crimson flip guards, fluted rotating knobs, and animated gear lever** directly over the real cockpit hardware.
  - **Hands-Free Ramp Start Controls**: Live RPM-aware **Throttle Idle Detent (`SimThrottleIdleDetent`)** that pulses amber at `≥ 18% RPM`, **Press-and-Hold Canopy Rocker (`▲ OPEN` / `▼ CLOSE`)** with real Win32 key-down/key-up hold support, **Canopy Spider Lock**, and **Chaff/Flare Slap Switch**.
  - One-tap toggle (`⇄ TACTILE CARDS`) to switch between the Ultra-HD Photo-Cockpit and physical tactile console cards (Left / Center / Right).

- **Tactical Radio Comms Deck (`RADIO`)**:
  - Always accessible from the left navigation rail on every screen.
  - Full **Tower / ATC (`T`)**, **AWACS (`Q`)**, **Tanker (`Y`)**, **Wingman (`W`)**, **Element (`E`)**, and **Flight (`R`)** quick-call macros, plus a live `1–9` / `OPEN / NEXT PAGE` / `CLOSE (0)` manual menu keypad and `UHF/VHF PTT` & `Subtitles` buttons.

- **Mission Briefing & 4K Tactical Moving Map (`BRIEF` & `MAP`)**:
  - Automatically watches Falcon BMS `User\Briefings\briefing.txt` (click **PRINT** in BMS Briefing) to populate Mission Overview, Target Analysis, Package Roster, Ordnance, Comms Step-Ladder, Steerpoints, and Threats.
  - Serves official full **`4096 × 4096`** BMS Korea maps (**Dark Night 4K**, **Tactical 4K**, **Airbases 4K**, **Elevation 4K**, **RNAV 4K**) with calibrated convergent KTO projection, high-contrast live F-16 ownship, Bullseye range rings, mission steerpoint polyline, and SAM threat rings.

- **Airport Taxi & Official KTO Charts (`TAXI`)**:
  - Automatically indexes official Falcon BMS `Docs\03 KTO Charts` (Airport, EOR, ILS, SID, Approach plates) and parses `Data\Campaign\Stations+Ils.dat` for real Tower, Ground, ATIS, Departure, ILS, and TACAN frequencies, with pinch-zoom and night-invert mode.

- **Mission Decks & Custom Studio (`DECKS`)**:
  - 6 ready-to-fly mission decks (*Ramp Start*, *A-A BVR*, *A-G Strike*, *Nav & AAR*, *Landing*, *Full EW*) plus a 12-column drag-and-resize custom dashboard builder with Lock Mode and JSON export/import.
  - **DAY / NIGHT / NVG** lighting themes + tactile mechanical switch SFX + PWA installable fullscreen support.

---

## Quick Start (Windows PC + Tablet)

1. **Install Python dependencies** (Python 3.10+ on your Falcon BMS PC):
   ```powershell
   pip install -r requirements.txt
   ```
2. **Launch the Bridge & Tablet Server**:
   Double-click **`start_viperpad.bat`**, or run:
   ```powershell
   python bms437_bridge.py
   ```
   - Automatically discovers your **Falcon BMS 4.37** or **4.38** installation via Windows Registry (`BMS - Auto.key`, `briefing.txt`, 4K Korea Maps, KTO Charts, and `Stations+Ils.dat`).
   - *(Want to preview without Falcon BMS running? Launch `python bms437_bridge.py --demo`.)*
3. **Open on your iPad / Android Tablet**:
   - Connect your tablet to the same Wi-Fi LAN as your PC.
   - Open the `http://<PC-IP>:8080` address printed in the console.
   - Allow inbound TCP ports **8080** (HTTP) and **8765** (WebSocket) in Windows Firewall for your private network.
   - Open the **LINK** tab and tap **CONNECT** (or enable Auto-Reconnect).

---

## Compatibility

- **Falcon BMS 4.37** (verified on 4.37 Update 8)
- **Falcon BMS 4.38 / 4.38.2** (compatible via BMS Shared Memory `FlightData` / `FlightData2` / RTT and automatic 4.38 Registry & keyfile discovery)
- Optional CLI flags:
  - `--keyfile <path>` — specify a custom `.key` file
  - `--briefing <path>` — specify a custom `briefing.txt` path
  - `--mfd-fps 30 --mfd-res 380 --jpeg-quality 70` — tune RTT streaming bandwidth

## Credits

- F-16C Block 50/52 Cockpit Diagram illustration by Martin "Pegasus" Schmitt & Prohm "Rama" Snitwong (SimPits / Lockheed Martin reference).
- Built for the **Falcon BMS** community.
