#!/usr/bin/env python3
"""
ViperPad — Standalone Windows Desktop Plugin Launcher for Falcon BMS 4.37 / 4.38
================================================================================
Ultra-clean, compact dark tactical companion window that bundles the entire
30 FPS Falcon BMS bridge, 4K maps/charts server, and tablet PWA into a single
standalone `ViperPad.exe`.
"""

import argparse
import asyncio
import io
import json
import os
import shutil
import sys
import threading
import tkinter as tk
from tkinter import filedialog, messagebox
import webbrowser
from pathlib import Path

# Guard against PyInstaller --windowed mode where stdout/stderr can be None
if sys.stdout is None:
    sys.stdout = open(os.devnull, "w", encoding="utf-8")
if sys.stderr is None:
    sys.stderr = open(os.devnull, "w", encoding="utf-8")

import bms437_bridge as bridge

APP_NAME = "ViperPad"
APP_VERSION = "1.0"
CONFIG_DIR = Path(os.environ.get("APPDATA", str(Path.home()))) / "ViperPad"
CONFIG_FILE = CONFIG_DIR / "config.json"

REQUIRED_CFG_LINES = [
    ("set g_bExportRTTTextures 1", "g_bExportRTTTextures", "Enables 30 FPS Live LMFD, RMFD & RWR RTT export"),
    ("set g_nRTTExportBatchSize 2", "g_nRTTExportBatchSize", "Smooth RTT shared-memory refresh cadence"),
    ("set g_nPrintToFile 1", "g_nPrintToFile", "Exports BMS Briefing PRINT button to briefing.txt"),
    ("set g_bAppendToBriefingFile 0", "g_bAppendToBriefingFile", "Overwrites briefing.txt cleanly on each mission"),
    ("set g_bBriefHTML 0", "g_bBriefHTML", "Plain-text briefing.txt for instant waypoint parsing"),
    ("set g_bTacviewRealTime 1", "g_bTacviewRealTime", "Optional: Real-time ACMI / Tacview telemetry"),
]

# Sleek dark tactical palette
C_BG = "#090D14"
C_CARD = "#111722"
C_ELEV = "#182130"
C_BORDER = "#243044"
C_TEXT = "#F1F5F9"
C_MUTED = "#8B9BB4"
C_AMBER = "#F59E0B"
C_CYAN = "#38BDF8"
C_GREEN = "#22C55E"
C_RED = "#EF4444"


def load_user_config() -> dict:
    try:
        if CONFIG_FILE.is_file():
            return json.loads(CONFIG_FILE.read_text(encoding="utf-8"))
    except Exception:
        pass
    return {}


def save_user_config(cfg: dict) -> None:
    try:
        CONFIG_DIR.mkdir(parents=True, exist_ok=True)
        CONFIG_FILE.write_text(json.dumps(cfg, indent=2), encoding="utf-8")
    except Exception:
        pass


def check_bms_user_cfg(bms_dir: str) -> dict:
    if not bms_dir:
        return {"exists": False, "path": "", "rtt_ok": False, "brief_ok": False, "acmi_ok": False}
    cfg_path = Path(bms_dir) / "User" / "Config" / "Falcon BMS User.cfg"
    if not cfg_path.is_file():
        return {"exists": False, "path": str(cfg_path), "rtt_ok": False, "brief_ok": False, "acmi_ok": False}
    try:
        txt = cfg_path.read_text(encoding="utf-8", errors="ignore")
    except Exception:
        txt = ""
    return {
        "exists": True,
        "path": str(cfg_path),
        "rtt_ok": "set g_bExportRTTTextures 1" in txt,
        "brief_ok": "set g_nPrintToFile 1" in txt,
        "acmi_ok": "set g_bTacviewRealTime 1" in txt,
    }


def apply_bms_user_cfg(bms_dir: str) -> tuple[bool, str]:
    if not bms_dir or not Path(bms_dir).is_dir():
        return False, "Select your Falcon BMS folder first."
    cfg_dir = Path(bms_dir) / "User" / "Config"
    cfg_dir.mkdir(parents=True, exist_ok=True)
    cfg_path = cfg_dir / "Falcon BMS User.cfg"

    existing = ""
    if cfg_path.is_file():
        try:
            shutil.copy2(cfg_path, cfg_dir / "Falcon BMS User.cfg.viperpad.bak")
        except Exception:
            pass
        existing = cfg_path.read_text(encoding="utf-8", errors="ignore")

    lines = existing.splitlines() if existing else [
        "// Falcon BMS User.cfg — ViperPad RTT & Briefing Configuration",
    ]

    marker_idx = None
    for i, ln in enumerate(lines):
        if "LAUNCHER OVERRIDES BEGIN HERE" in ln.upper():
            marker_idx = i
            break

    added = []
    for full_line, key_name, _ in REQUIRED_CFG_LINES:
        if any(key_name in ln and not ln.strip().startswith("//") for ln in lines):
            continue
        added.append(full_line)

    if not added:
        return True, "All recommended ViperPad lines are already present in Falcon BMS User.cfg!"

    if marker_idx is not None:
        new_lines = lines[:marker_idx] + added + lines[marker_idx:]
    else:
        new_lines = lines + added

    cfg_path.write_text("\r\n".join(new_lines) + "\r\n", encoding="utf-8")
    return True, f"Added {len(added)} line(s) to Falcon BMS User.cfg (backup saved as .viperpad.bak)."


class ViperPadPluginApp:
    def __init__(self, host: str = "0.0.0.0", http_port: int | None = None, ws_port: int | None = None, demo: bool = False):
        self.cfg = load_user_config()
        self.custom_bms_dir = self.cfg.get("bms_dir") or ""
        if self.custom_bms_dir and Path(self.custom_bms_dir).is_dir():
            bridge.set_custom_bms_dir(self.custom_bms_dir)

        self.host = host
        self.http_port = int(http_port if http_port is not None else self.cfg.get("http_port", 8080))
        self.ws_port = int(ws_port if ws_port is not None else self.cfg.get("ws_port", 8765))
        self.demo_mode = bool(demo)

        self.stop_event = None
        self.worker_thread = None
        self.running = False
        self.latest_status = {}
        self.log_lines = []
        self.log_visible = False

        self.root = tk.Tk()
        self.root.title("ViperPad — Falcon BMS Plugin")
        self.root.configure(bg=C_BG)
        self.root.resizable(False, False)

        # Try setting custom icon if bundled
        ico_path = bridge.get_bundle_dir() / "viperpad.ico"
        if ico_path.is_file():
            try:
                self.root.iconbitmap(str(ico_path))
            except Exception:
                pass

        self._build_ui()
        self._center_window(456, 368)
        self.root.protocol("WM_DELETE_WINDOW", self._on_close)

        # Auto-start bridge immediately on launch
        self.root.after(150, self.start_bridge)

    def _center_window(self, w: int, h: int) -> None:
        self.root.update_idletasks()
        sw = self.root.winfo_screenwidth()
        sh = self.root.winfo_screenheight()
        x = max(0, (sw - w) // 2)
        y = max(0, (sh - h) // 2)
        self.root.geometry(f"{w}x{h}+{x}+{y}")

    def _mk_btn(self, parent, text, cmd, bg=C_ELEV, fg=C_TEXT, active_bg="#253247", font=("Segoe UI", 9, "bold"), padx=10, pady=6):
        b = tk.Button(
            parent,
            text=text,
            command=cmd,
            bg=bg,
            fg=fg,
            activebackground=active_bg,
            activeforeground=fg,
            relief="flat",
            bd=0,
            highlightthickness=1,
            highlightbackground=C_BORDER,
            highlightcolor=C_CYAN,
            cursor="hand2",
            font=font,
            padx=padx,
            pady=pady,
        )
        return b

    def _build_ui(self) -> None:
        pad = tk.Frame(self.root, bg=C_BG, padx=16, pady=14)
        pad.pack(fill="both", expand=True)

        # 1. Compact Header
        hdr = tk.Frame(pad, bg=C_BG)
        hdr.pack(fill="x", pady=(0, 12))

        left_h = tk.Frame(hdr, bg=C_BG)
        left_h.pack(side="left")
        tk.Label(left_h, text="▲ VIPERPAD", bg=C_BG, fg=C_AMBER, font=("Segoe UI", 13, "bold")).pack(side="left")
        tk.Label(left_h, text="  BMS 4.37 / 4.38 PLUGIN", bg=C_BG, fg=C_MUTED, font=("Segoe UI", 8, "bold")).pack(side="left", pady=(3, 0))

        self.lbl_pill = tk.Label(
            hdr,
            text="● STARTING",
            bg="#1E293B",
            fg=C_AMBER,
            font=("Consolas", 8, "bold"),
            padx=8,
            pady=3,
        )
        self.lbl_pill.pack(side="right")

        # 2. Primary Tablet URL Card
        url_card = tk.Frame(pad, bg=C_CARD, highlightbackground=C_BORDER, highlightthickness=1, padx=14, pady=12)
        url_card.pack(fill="x", pady=(0, 10))

        tk.Label(
            url_card,
            text="OPEN THIS ADDRESS ON YOUR TABLET BROWSER",
            bg=C_CARD,
            fg=C_MUTED,
            font=("Segoe UI", 8, "bold"),
        ).pack(anchor="w")

        url_row = tk.Frame(url_card, bg=C_CARD)
        url_row.pack(fill="x", pady=(6, 8))

        self.url_var = tk.StringVar(value=f"http://{bridge.get_lan_ip()}:{self.http_port}")
        self.url_entry = tk.Entry(
            url_row,
            textvariable=self.url_var,
            state="readonly",
            readonlybackground="#0B1018",
            fg=C_CYAN,
            font=("Consolas", 13, "bold"),
            relief="flat",
            highlightthickness=1,
            highlightbackground="#1E2D42",
        )
        self.url_entry.pack(side="left", fill="x", expand=True, ipady=6, padx=(0, 8))

        self.btn_copy = self._mk_btn(url_row, "Copy", self._copy_url, bg="#0E3A53", fg="#7DD3FC", active_bg="#155E75", padx=12, pady=6)
        self.btn_copy.pack(side="left", padx=(0, 6))
        self._mk_btn(url_row, "Open", self._open_browser, bg=C_ELEV, fg=C_TEXT, padx=10, pady=6).pack(side="left")

        # Compact status strip inside card
        self.lbl_meta = tk.Label(
            url_card,
            text="Detecting Falcon BMS installation...",
            bg=C_CARD,
            fg=C_MUTED,
            font=("Consolas", 8),
            anchor="w",
        )
        self.lbl_meta.pack(fill="x")

        self.lbl_bms_path = tk.Label(
            url_card,
            text="",
            bg=C_CARD,
            fg="#64748B",
            font=("Segoe UI", 8),
            anchor="w",
        )
        self.lbl_bms_path.pack(fill="x", pady=(2, 0))

        # 3. Clean Click-to-Open Action Buttons Row
        btn_row = tk.Frame(pad, bg=C_BG)
        btn_row.pack(fill="x", pady=(0, 10))
        btn_row.columnconfigure(0, weight=1)
        btn_row.columnconfigure(1, weight=1)
        btn_row.columnconfigure(2, weight=1)

        self._mk_btn(btn_row, "📁  BMS Folder", self._pick_bms_folder, bg=C_CARD, fg=C_TEXT, pady=9).grid(row=0, column=0, sticky="ew", padx=(0, 5))
        self._mk_btn(btn_row, "⚙  RTT / ACMI Setup", self._open_setup_modal, bg=C_CARD, fg=C_AMBER, pady=9).grid(row=0, column=1, sticky="ew", padx=3)
        self.btn_log = self._mk_btn(btn_row, "▸  Live Log", self._toggle_log, bg=C_CARD, fg=C_MUTED, pady=9)
        self.btn_log.grid(row=0, column=2, sticky="ew", padx=(5, 0))

        # 4. Compact Bottom Control Bar
        ctrl = tk.Frame(pad, bg=C_BG)
        ctrl.pack(fill="x", pady=(2, 0))

        self.btn_toggle_run = self._mk_btn(ctrl, "Stop Plugin", self._toggle_bridge, bg="#3B1519", fg="#FCA5A5", active_bg="#5C1D24", padx=12, pady=6)
        self.btn_toggle_run.pack(side="left")

        self._mk_btn(ctrl, "Restart", self._restart_bridge, bg=C_ELEV, fg=C_TEXT, padx=10, pady=6).pack(side="left", padx=(6, 0))

        self.btn_demo = self._mk_btn(ctrl, "Demo: OFF", self._toggle_demo, bg=C_ELEV, fg=C_MUTED, padx=10, pady=6)
        self.btn_demo.pack(side="right")

        # 5. Hidden Collapsible Log Drawer (only shown when user clicks "Live Log")
        self.log_frame = tk.Frame(pad, bg="#06090F", highlightbackground=C_BORDER, highlightthickness=1)
        self.log_text = tk.Text(
            self.log_frame,
            height=9,
            bg="#06090F",
            fg="#94A3B8",
            font=("Consolas", 8),
            relief="flat",
            state="disabled",
            wrap="word",
            padx=8,
            pady=6,
        )
        self.log_text.pack(fill="both", expand=True)

    # ======================== BRIDGE LIFECYCLE ========================

    def start_bridge(self) -> None:
        if self.running:
            return
        self.running = True
        self.stop_event = threading.Event()
        self.lbl_pill.config(text="● RUNNING · 0 TABLETS", bg="#0F2E1D", fg=C_GREEN)
        self.btn_toggle_run.config(text="Stop Plugin", bg="#3B1519", fg="#FCA5A5")

        args = argparse.Namespace(
            host=self.host,
            ws_port=self.ws_port,
            http_port=self.http_port,
            no_http=False,
            bms_dir=self.custom_bms_dir or None,
            keyfile=None,
            briefing=None,
            hz=25,
            mfd_fps=30,
            mfd_res=380,
            jpeg_quality=70,
            lmfd_rect=None,
            rmfd_rect=None,
            rtt_stride=None,
            demo=self.demo_mode,
        )

        def runner():
            loop = asyncio.new_event_loop()
            asyncio.set_event_loop(loop)
            try:
                loop.run_until_complete(
                    bridge.run_bridge(
                        args,
                        external_stop=self.stop_event,
                        status_cb=lambda st: self.root.after(0, self._on_status, st),
                        log_cb=lambda ln: self.root.after(0, self._append_log, ln),
                    )
                )
            except Exception as exc:
                err_txt = f"[ERROR] {exc}"
                self.root.after(0, self._append_log, err_txt)
                self.root.after(0, self._on_status, {"running": False, "error": str(exc)})
            finally:
                try:
                    loop.close()
                except Exception:
                    pass

        self.worker_thread = threading.Thread(target=runner, daemon=True)
        self.worker_thread.start()

    def stop_bridge(self) -> None:
        if self.stop_event:
            self.stop_event.set()
        if self.worker_thread and self.worker_thread.is_alive():
            self.worker_thread.join(timeout=2.5)
        self.running = False
        self.lbl_pill.config(text="● STOPPED", bg="#2A1B0E", fg=C_AMBER)
        self.btn_toggle_run.config(text="Start Plugin", bg="#0F2E1D", fg="#86EFAC")

    def _toggle_bridge(self) -> None:
        if self.running:
            self.stop_bridge()
        else:
            self.start_bridge()

    def _restart_bridge(self) -> None:
        self._append_log("[VIPERPAD] Restarting bridge...")
        self.stop_bridge()
        self.root.after(200, self.start_bridge)

    def _toggle_demo(self) -> None:
        self.demo_mode = not self.demo_mode
        self.btn_demo.config(
            text=f"Demo: {'ON' if self.demo_mode else 'OFF'}",
            fg=C_AMBER if self.demo_mode else C_MUTED,
        )
        if self.running:
            self._restart_bridge()

    # ======================== UI CALLBACKS ========================

    def _on_status(self, st: dict) -> None:
        self.latest_status = st
        is_run = bool(st.get("running"))
        self.running = is_run
        tablets = int(st.get("tablets", 0))
        if is_run:
            t_lbl = f"{tablets} TABLET" if tablets == 1 else f"{tablets} TABLETS"
            self.lbl_pill.config(
                text=f"● {'LIVE' if tablets > 0 else 'READY'} · {t_lbl}",
                bg="#0F2E1D",
                fg=C_GREEN if tablets > 0 else "#86EFAC",
            )
            lan = st.get("lanIp") or bridge.get_lan_ip()
            self.url_var.set(f"http://{lan}:{self.http_port}")
            keys = st.get("keyCount", 0)
            bases = st.get("airbases", 0)
            bms_dir = st.get("bmsDir") or ""
            cfg_state = check_bms_user_cfg(bms_dir)
            rtt_tag = "RTT OK" if cfg_state["rtt_ok"] else "RTT OFF (See Setup)"
            self.lbl_meta.config(
                text=f"Keys: {keys}  ·  Charts: {bases} bases  ·  {rtt_tag}",
                fg=C_GREEN if (keys > 0 and cfg_state["rtt_ok"]) else C_AMBER,
            )
            if bms_dir:
                short = bms_dir if len(bms_dir) <= 56 else "..." + bms_dir[-53:]
                self.lbl_bms_path.config(text=f"BMS: {short}", fg="#94A3B8")
            else:
                self.lbl_bms_path.config(text="BMS: Not auto-detected — click 'BMS Folder' to select", fg=C_AMBER)
        else:
            self.lbl_pill.config(text="● STOPPED", bg="#2A1B0E", fg=C_AMBER)
            if st.get("error"):
                self.lbl_meta.config(text=f"Error: {st['error'][:58]}", fg=C_RED)

    def _append_log(self, line: str) -> None:
        self.log_lines.append(line)
        if len(self.log_lines) > 150:
            self.log_lines = self.log_lines[-150:]
        self.log_text.config(state="normal")
        self.log_text.insert("end", line + "\n")
        self.log_text.see("end")
        self.log_text.config(state="disabled")

    def _copy_url(self) -> None:
        self.root.clipboard_clear()
        self.root.clipboard_append(self.url_var.get())
        self.btn_copy.config(text="Copied ✓")
        self.root.after(1400, lambda: self.btn_copy.config(text="Copy"))

    def _open_browser(self) -> None:
        webbrowser.open(f"http://127.0.0.1:{self.http_port}")

    def _pick_bms_folder(self) -> None:
        initial = self.latest_status.get("bmsDir") or self.custom_bms_dir or "C:\\"
        chosen = filedialog.askdirectory(title="Select your Falcon BMS 4.37 / 4.38 Installation Folder", initialdir=initial)
        if not chosen:
            return
        self.custom_bms_dir = chosen
        self.cfg["bms_dir"] = chosen
        save_user_config(self.cfg)
        bridge.set_custom_bms_dir(chosen)
        self._append_log(f"[CONFIG] BMS folder set to: {chosen}")
        self._restart_bridge()

    def _toggle_log(self) -> None:
        self.log_visible = not self.log_visible
        if self.log_visible:
            self.log_frame.pack(fill="both", expand=True, pady=(10, 0))
            self.btn_log.config(text="▾  Live Log", fg=C_CYAN)
            self.root.geometry("456x535")
        else:
            self.log_frame.pack_forget()
            self.btn_log.config(text="▸  Live Log", fg=C_MUTED)
            self.root.geometry("456x368")

    def _open_setup_modal(self) -> None:
        win = tk.Toplevel(self.root)
        win.title("Falcon BMS Setup — RTT, Briefing & ACMI Config")
        win.configure(bg=C_BG)
        win.resizable(False, False)
        win.transient(self.root)
        win.grab_set()

        bms_dir = self.latest_status.get("bmsDir") or self.custom_bms_dir
        st = check_bms_user_cfg(bms_dir)

        body = tk.Frame(win, bg=C_BG, padx=16, pady=14)
        body.pack(fill="both", expand=True)

        tk.Label(body, text="FALCON BMS 4.37 / 4.38 CONFIGURATION", bg=C_BG, fg=C_AMBER, font=("Segoe UI", 11, "bold")).pack(anchor="w")
        tk.Label(
            body,
            text="Add these lines ABOVE '// LAUNCHER OVERRIDES BEGIN HERE' in:\n<Falcon BMS>\\User\\Config\\Falcon BMS User.cfg",
            bg=C_BG,
            fg=C_MUTED,
            font=("Segoe UI", 8),
            justify="left",
        ).pack(anchor="w", pady=(3, 8))

        # Live config status pills
        pill_row = tk.Frame(body, bg=C_BG)
        pill_row.pack(fill="x", pady=(0, 8))
        for ok, lbl in [
            (st["rtt_ok"], "RTT Textures (MFD/RWR)"),
            (st["brief_ok"], "Briefing PRINT Export"),
            (st["acmi_ok"], "Tacview / ACMI Live"),
        ]:
            tk.Label(
                pill_row,
                text=f"{'✓' if ok else '✗'} {lbl}",
                bg="#0F2E1D" if ok else "#2E1518",
                fg=C_GREEN if ok else "#FCA5A5",
                font=("Consolas", 8, "bold"),
                padx=7,
                pady=3,
            ).pack(side="left", padx=(0, 6))

        cfg_snippet = "\n".join(line for line, _, _ in REQUIRED_CFG_LINES)
        box = tk.Text(body, height=7, width=58, bg=C_CARD, fg=C_CYAN, font=("Consolas", 9), relief="flat", padx=10, pady=8)
        box.insert("1.0", cfg_snippet)
        box.config(state="disabled")
        box.pack(fill="x", pady=(0, 8))

        notes = (
            "• BMS Launcher → Cockpit Displays: enable External Displays / Shared Memory\n"
            "  for LMFD, RMFD and RWR so ViperPad streams them at 30 FPS.\n"
            "• Mission Waypoints & Map: click PRINT inside BMS Briefing screen.\n"
            "• Windows Firewall: allow private LAN access on TCP ports 8080 & 8765."
        )
        tk.Label(body, text=notes, bg=C_BG, fg="#CBD5E1", font=("Segoe UI", 8), justify="left").pack(anchor="w", pady=(0, 10))

        act = tk.Frame(body, bg=C_BG)
        act.pack(fill="x")

        def do_copy():
            win.clipboard_clear()
            win.clipboard_append(cfg_snippet)
            btn_cp.config(text="Copied ✓")
            win.after(1400, lambda: btn_cp.config(text="Copy Config Lines"))

        def do_apply():
            ok, msg = apply_bms_user_cfg(bms_dir)
            if ok:
                messagebox.showinfo("ViperPad Setup", msg, parent=win)
                win.destroy()
                self._restart_bridge()
            else:
                messagebox.showwarning("ViperPad Setup", msg, parent=win)

        btn_cp = self._mk_btn(act, "Copy Config Lines", do_copy, bg=C_ELEV, fg=C_TEXT)
        btn_cp.pack(side="left")
        self._mk_btn(act, "⚡ Auto-Apply to User.cfg", do_apply, bg="#0F2E1D", fg="#86EFAC", active_bg="#14532D").pack(side="left", padx=(8, 0))
        self._mk_btn(act, "Close", win.destroy, bg=C_ELEV, fg=C_MUTED).pack(side="right")

        win.update_idletasks()
        w, h = 470, 365
        x = self.root.winfo_x() + 10
        y = self.root.winfo_y() + 10
        win.geometry(f"{w}x{h}+{x}+{y}")

    def _on_close(self) -> None:
        self.stop_bridge()
        self.root.destroy()

    def run(self) -> None:
        self.root.mainloop()


if __name__ == "__main__":
    p = argparse.ArgumentParser(description="ViperPad — Falcon BMS Desktop Plugin")
    p.add_argument("--host", default="0.0.0.0")
    p.add_argument("--http-port", type=int, default=None)
    p.add_argument("--ws-port", type=int, default=None)
    p.add_argument("--demo", action="store_true")
    ns, _ = p.parse_known_args()
    ViperPadPluginApp(host=ns.host, http_port=ns.http_port, ws_port=ns.ws_port, demo=ns.demo).run()
