#!/usr/bin/env python3
"""
ViperPad 4.37 — High-Speed 30 FPS Falcon BMS 4.37 Bridge, Maps & Charts Server
==============================================================================
Single-file bridge connecting Falcon BMS 4.37 on Windows to ViperPad 4.37:
  1. Reads FlightData & FlightData2 at 30 Hz (DED 5x25, RWR, LightBits 1/2/3,
     MainPower, Engine/Fuel, CMDS, Lat/Lon, BMS x/y, Heading, Bullseye, RTT_area).
  2. Dedicated background thread captures FalconTexturesSharedMemoryArea at 30 FPS
     with exact DDS/DX10 row pitch, cropping LMFD (RTT_area[4]), RMFD (RTT_area[5]),
     AND live RWR CRT (RTT_area[3]) into fast resized JPEGs (< 2ms encode).
  3. Auto-discovers BMS 4.37 via Windows Registry:
     - Parses `BMS - Auto.key` for DirectInput SendInput with Toggle/Step fallback
     - Watches `User\\Briefings\\briefing.txt` (updated when clicking PRINT in BMS)
     - Parses `Data\\Campaign\\Stations+Ils.dat` for real TACAN/ILS/Tower/Ground/ATIS
     - Serves BMS 4K Korea Theater Maps (`Docs\\05 Maps`) & ALL KTO Airport/EOR/ILS/DEP
       Charts (`Docs\\03 KTO Charts`) cleanly to the tablet!
"""

import argparse
import asyncio
import base64
import ctypes
import functools
import http.server
import io
import json
import math
import re
import socket
import struct
import sys
import threading
import time
import urllib.parse
from pathlib import Path
from typing import Dict, List, Optional, Tuple

try:
    import websockets
except ImportError:
    print("[ERROR] Missing dependency 'websockets'. Run: pip install -r requirements.txt")
    sys.exit(1)

try:
    from PIL import Image, ImageDraw
    HAS_PIL = True
except ImportError:
    HAS_PIL = False

IS_WINDOWS = sys.platform.startswith("win")
if IS_WINDOWS:
    import winreg

CUSTOM_BMS_DIR: Optional[Path] = None


def get_bundle_dir() -> Path:
    """Resolve app resource directory cleanly both in dev and inside PyInstaller --onefile."""
    if getattr(sys, "frozen", False) and hasattr(sys, "_MEIPASS"):
        return Path(sys._MEIPASS)
    return Path(__file__).resolve().parent


def set_custom_bms_dir(path_str: Optional[str]) -> None:
    global CUSTOM_BMS_DIR
    if path_str and Path(path_str).is_dir():
        CUSTOM_BMS_DIR = Path(path_str)
    else:
        CUSTOM_BMS_DIR = None


# =============================================================================
# Windows Shared Memory & DirectInput SendInput Helpers
# =============================================================================

if IS_WINDOWS:
    kernel32 = ctypes.windll.kernel32
    user32 = ctypes.windll.user32

    FILE_MAP_READ = 0x0004
    OpenFileMappingW = kernel32.OpenFileMappingW
    OpenFileMappingW.argtypes = [ctypes.c_uint32, ctypes.c_int, ctypes.c_wchar_p]
    OpenFileMappingW.restype = ctypes.c_void_p

    MapViewOfFile = kernel32.MapViewOfFile
    MapViewOfFile.argtypes = [ctypes.c_void_p, ctypes.c_uint32, ctypes.c_uint32, ctypes.c_uint32, ctypes.c_size_t]
    MapViewOfFile.restype = ctypes.c_void_p

    UnmapViewOfFile = kernel32.UnmapViewOfFile
    UnmapViewOfFile.argtypes = [ctypes.c_void_p]
    UnmapViewOfFile.restype = ctypes.c_int

    CloseHandle = kernel32.CloseHandle
    CloseHandle.argtypes = [ctypes.c_void_p]
    CloseHandle.restype = ctypes.c_int

    class MEMORY_BASIC_INFORMATION(ctypes.Structure):
        _fields_ = [
            ("BaseAddress", ctypes.c_void_p),
            ("AllocationBase", ctypes.c_void_p),
            ("AllocationProtect", ctypes.c_uint32),
            ("PartitionId", ctypes.c_ushort),
            ("RegionSize", ctypes.c_size_t),
            ("State", ctypes.c_uint32),
            ("Protect", ctypes.c_uint32),
            ("Type", ctypes.c_uint32),
        ]

    VirtualQuery = kernel32.VirtualQuery
    VirtualQuery.argtypes = [ctypes.c_void_p, ctypes.POINTER(MEMORY_BASIC_INFORMATION), ctypes.c_size_t]
    VirtualQuery.restype = ctypes.c_size_t

    INPUT_KEYBOARD = 1
    KEYEVENTF_EXTENDEDKEY = 0x0001
    KEYEVENTF_KEYUP = 0x0002
    KEYEVENTF_SCANCODE = 0x0008

    class KEYBDINPUT(ctypes.Structure):
        _fields_ = [
            ("wVk", ctypes.c_ushort),
            ("wScan", ctypes.c_ushort),
            ("dwFlags", ctypes.c_uint32),
            ("time", ctypes.c_uint32),
            ("dwExtraInfo", ctypes.c_void_p),
        ]

    class MOUSEINPUT(ctypes.Structure):
        _fields_ = [
            ("dx", ctypes.c_long),
            ("dy", ctypes.c_long),
            ("mouseData", ctypes.c_uint32),
            ("dwFlags", ctypes.c_uint32),
            ("time", ctypes.c_uint32),
            ("dwExtraInfo", ctypes.c_void_p),
        ]

    class HARDWAREINPUT(ctypes.Structure):
        _fields_ = [
            ("uMsg", ctypes.c_uint32),
            ("wParamL", ctypes.c_ushort),
            ("wParamH", ctypes.c_ushort),
        ]

    class _INPUT_UNION(ctypes.Union):
        _fields_ = [
            ("ki", KEYBDINPUT),
            ("mi", MOUSEINPUT),
            ("hi", HARDWAREINPUT),
        ]

    class INPUT(ctypes.Structure):
        _fields_ = [
            ("type", ctypes.c_uint32),
            ("union", _INPUT_UNION),
        ]

    SendInput = user32.SendInput
    SendInput.argtypes = [ctypes.c_uint, ctypes.POINTER(INPUT), ctypes.c_int]
    SendInput.restype = ctypes.c_uint


# =============================================================================
# Falcon BMS 4.37 Official FlightData & FlightData2 C-Structures
# =============================================================================

MAX_RWR_OBJECTS = 40
RWRINFO_SIZE = 512
CALLSIGN_LEN = 12
MAX_CALLSIGNS = 32
MAX_ECM_PROGRAMS = 5
RTT_NO_OF_AREAS = 7

RTT_HUD = 0
RTT_PFL = 1
RTT_DED = 2
RTT_RWR = 3
RTT_MFDLEFT = 4
RTT_MFDRIGHT = 5
RTT_HMS = 6


class FlightData(ctypes.Structure):
    _fields_ = [
        ("x", ctypes.c_float),
        ("y", ctypes.c_float),
        ("z", ctypes.c_float),
        ("xDot", ctypes.c_float),
        ("yDot", ctypes.c_float),
        ("zDot", ctypes.c_float),
        ("alpha", ctypes.c_float),
        ("beta", ctypes.c_float),
        ("gamma", ctypes.c_float),
        ("pitch", ctypes.c_float),
        ("roll", ctypes.c_float),
        ("yaw", ctypes.c_float),
        ("mach", ctypes.c_float),
        ("kias", ctypes.c_float),
        ("vt", ctypes.c_float),
        ("gs", ctypes.c_float),
        ("windOffset", ctypes.c_float),
        ("nozzlePos", ctypes.c_float),
        ("internalFuel", ctypes.c_float),
        ("externalFuel", ctypes.c_float),
        ("fuelFlow", ctypes.c_float),
        ("rpm", ctypes.c_float),
        ("ftit", ctypes.c_float),
        ("gearPos", ctypes.c_float),
        ("speedBrake", ctypes.c_float),
        ("epuFuel", ctypes.c_float),
        ("oilPressure", ctypes.c_float),
        ("lightBits", ctypes.c_uint32),
        ("headPitch", ctypes.c_float),
        ("headRoll", ctypes.c_float),
        ("headYaw", ctypes.c_float),
        ("lightBits2", ctypes.c_uint32),
        ("lightBits3", ctypes.c_uint32),
        ("ChaffCount", ctypes.c_float),
        ("FlareCount", ctypes.c_float),
        ("NoseGearPos", ctypes.c_float),
        ("LeftGearPos", ctypes.c_float),
        ("RightGearPos", ctypes.c_float),
        ("AdiIlsHorPos", ctypes.c_float),
        ("AdiIlsVerPos", ctypes.c_float),
        ("courseState", ctypes.c_int32),
        ("headingState", ctypes.c_int32),
        ("totalStates", ctypes.c_int32),
        ("courseDeviation", ctypes.c_float),
        ("desiredCourse", ctypes.c_float),
        ("distanceToBeacon", ctypes.c_float),
        ("bearingToBeacon", ctypes.c_float),
        ("currentHeading", ctypes.c_float),
        ("desiredHeading", ctypes.c_float),
        ("deviationLimit", ctypes.c_float),
        ("halfDeviationLimit", ctypes.c_float),
        ("localizerCourse", ctypes.c_float),
        ("airbaseX", ctypes.c_float),
        ("airbaseY", ctypes.c_float),
        ("totalValues", ctypes.c_float),
        ("TrimPitch", ctypes.c_float),
        ("TrimRoll", ctypes.c_float),
        ("TrimYaw", ctypes.c_float),
        ("hsiBits", ctypes.c_uint32),
        ("DEDLines", (ctypes.c_char * 26) * 5),
        ("Invert", (ctypes.c_char * 26) * 5),
        ("PFLLines", (ctypes.c_char * 26) * 5),
        ("PFLInvert", (ctypes.c_char * 26) * 5),
        ("UFCTChan", ctypes.c_int32),
        ("AUXTChan", ctypes.c_int32),
        ("RwrObjectCount", ctypes.c_int32),
        ("RWRsymbol", ctypes.c_int32 * MAX_RWR_OBJECTS),
        ("bearing", ctypes.c_float * MAX_RWR_OBJECTS),
        ("missileActivity", ctypes.c_uint32 * MAX_RWR_OBJECTS),
        ("missileLaunch", ctypes.c_uint32 * MAX_RWR_OBJECTS),
        ("selected", ctypes.c_uint32 * MAX_RWR_OBJECTS),
        ("lethality", ctypes.c_float * MAX_RWR_OBJECTS),
        ("newDetection", ctypes.c_uint32 * MAX_RWR_OBJECTS),
        ("fwd", ctypes.c_float),
        ("aft", ctypes.c_float),
        ("total", ctypes.c_float),
        ("VersionNum", ctypes.c_int32),
        ("headX", ctypes.c_float),
        ("headY", ctypes.c_float),
        ("headZ", ctypes.c_float),
        ("MainPower", ctypes.c_int32),
    ]


class FlightData2(ctypes.Structure):
    _fields_ = [
        ("nozzlePos2", ctypes.c_float),
        ("rpm2", ctypes.c_float),
        ("ftit2", ctypes.c_float),
        ("oilPressure2", ctypes.c_float),
        ("navMode", ctypes.c_ubyte),
        ("AAUZ", ctypes.c_float),
        ("tacanInfo", ctypes.c_char * 2),
        ("AltCalReading", ctypes.c_int32),
        ("altBits", ctypes.c_uint32),
        ("powerBits", ctypes.c_uint32),
        ("blinkBits", ctypes.c_uint32),
        ("cmdsMode", ctypes.c_int32),
        ("uhf_panel_preset", ctypes.c_int32),
        ("uhf_panel_frequency", ctypes.c_int32),
        ("cabinAlt", ctypes.c_float),
        ("hydPressureA", ctypes.c_float),
        ("hydPressureB", ctypes.c_float),
        ("currentTime", ctypes.c_int32),
        ("vehicleACD", ctypes.c_short),
        ("VersionNum", ctypes.c_int32),
        ("fuelFlow2", ctypes.c_float),
        ("RwrInfo", ctypes.c_char * RWRINFO_SIZE),
        ("lefPos", ctypes.c_float),
        ("tefPos", ctypes.c_float),
        ("vtolPos", ctypes.c_float),
        ("pilotsOnline", ctypes.c_char),
        ("pilotsCallsign", (ctypes.c_char * CALLSIGN_LEN) * MAX_CALLSIGNS),
        ("pilotsStatus", ctypes.c_char * MAX_CALLSIGNS),
        ("bumpIntensity", ctypes.c_float),
        ("latitude", ctypes.c_float),
        ("longitude", ctypes.c_float),
        ("RTT_size", ctypes.c_ushort * 2),
        ("RTT_area", (ctypes.c_ushort * 4) * RTT_NO_OF_AREAS),
        ("iffBackupMode1Digit1", ctypes.c_char),
        ("iffBackupMode1Digit2", ctypes.c_char),
        ("iffBackupMode3ADigit1", ctypes.c_char),
        ("iffBackupMode3ADigit2", ctypes.c_char),
        ("instrLight", ctypes.c_ubyte),
        ("bettyBits", ctypes.c_uint32),
        ("miscBits", ctypes.c_uint32),
        ("RALT", ctypes.c_float),
        ("bingoFuel", ctypes.c_float),
        ("caraAlow", ctypes.c_float),
        ("bullseyeX", ctypes.c_float),
        ("bullseyeY", ctypes.c_float),
        ("BMSVersionMajor", ctypes.c_int32),
        ("BMSVersionMinor", ctypes.c_int32),
        ("BMSVersionMicro", ctypes.c_int32),
        ("BMSBuildNumber", ctypes.c_int32),
        ("StringAreaSize", ctypes.c_uint32),
        ("StringAreaTime", ctypes.c_uint32),
        ("DrawingAreaSize", ctypes.c_uint32),
        ("turnRate", ctypes.c_float),
        ("floodConsole", ctypes.c_ubyte),
        ("magDeviationSystem", ctypes.c_float),
        ("magDeviationReal", ctypes.c_float),
        ("ecmBits", ctypes.c_uint32 * MAX_ECM_PROGRAMS),
        ("ecmOper", ctypes.c_ubyte),
        ("RWRjammingStatus", ctypes.c_ubyte * MAX_RWR_OBJECTS),
        ("radio2_preset", ctypes.c_int32),
        ("radio2_frequency", ctypes.c_int32),
        ("iffTransponderActiveCode1", ctypes.c_char),
        ("iffTransponderActiveCode2", ctypes.c_short),
        ("iffTransponderActiveCode3A", ctypes.c_short),
        ("iffTransponderActiveCodeC", ctypes.c_short),
        ("iffTransponderActiveCode4", ctypes.c_short),
        ("tacan_ils_frequency", ctypes.c_int32),
    ]


# LightBits / LightBits2 / LightBits3 / PowerBits
LB_MASTER_CAUTION = 0x1
LB_TF             = 0x2
LB_OXY_BROW       = 0x4
LB_EQUIP_HOT      = 0x8
LB_ONGROUND       = 0x10
LB_ENG_FIRE       = 0x20
LB_CONFIG         = 0x40
LB_HYD            = 0x80
LB_FLCS           = 0x200
LB_CAN            = 0x400
LB_T_L_CFG        = 0x800
LB_AOA_ABOVE      = 0x1000
LB_AOA_ON         = 0x2000
LB_AOA_BELOW      = 0x4000
LB_REFUEL_RDY     = 0x8000
LB_REFUEL_AR      = 0x10000
LB_REFUEL_DSC     = 0x20000
LB_FLT_CTRL_SYS   = 0x40000
LB_ENGINE_FAULT   = 0x100000
LB_OVERHEAT       = 0x200000
LB_FUEL_LOW       = 0x400000
LB_AVIONICS       = 0x800000
LB_RADAR_ALT      = 0x1000000
LB_IFF            = 0x2000000
LB_HOOK           = 0x8000000
LB_NWS_FAIL       = 0x10000000
LB_CABIN_PRESS    = 0x20000000
LB_ALL_LAMP_TEST  = 0xBFFFFFEF

LB2_HANDOFF       = 0x1
LB2_LAUNCH        = 0x2
LB2_PRI_MODE      = 0x4
LB2_UNK           = 0x10
LB2_TGT_SEP       = 0x20
LB2_AUX_SRCH      = 0x1000
LB2_AUX_ACT       = 0x2000
LB2_AUX_LOW       = 0x4000
LB2_AUX_PWR       = 0x8000
LB2_ECM_PWR       = 0x10000
LB2_FWD_FUEL_LOW  = 0x40000
LB2_AFT_FUEL_LOW  = 0x80000
LB2_EPU_ON        = 0x100000
LB2_JFS_ON        = 0x200000
LB2_SEC           = 0x400000
LB2_OXY_LOW       = 0x800000
LB2_PROBEHEAT     = 0x1000000
LB2_SEAT_ARM      = 0x2000000
LB2_BUC           = 0x4000000
LB2_FUEL_OIL_HOT  = 0x8000000
LB2_ANTI_SKID     = 0x10000000

LB3_ELEC_FAULT    = 0x400
LB3_ONGROUND      = 0x1000
LB3_DBU_WARN      = 0x8000
LB3_NOSE_GEAR_DN  = 0x10000
LB3_LEFT_GEAR_DN  = 0x20000
LB3_RIGHT_GEAR_DN = 0x40000
LB3_PARK_BRAKE_ON = 0x100000
LB3_POWER_OFF     = 0x200000
LB3_CADC          = 0x400000
LB3_SYS_TEST      = 0x1000000
LB3_ATF_NOT_ENG   = 0x10000000
LB3_INLET_ICING   = 0x20000000

PB_BUS_BATT       = 0x01
PB_MAIN_GEN       = 0x10
PB_JFS            = 0x40

CMDS_MODE_MAP = {0: "OFF", 1: "STBY", 2: "MAN", 3: "SEMI", 4: "AUTO", 5: "BYP"}
MAIN_PWR_MAP = {0: "OFF", 1: "BATT", 2: "MAIN"}

RWR_SYMBOL_MAP = {
    0: "U", 1: "U", 2: "S", 3: "S", 4: "2", 5: "3", 6: "4", 7: "5",
    8: "6", 9: "7", 10: "8", 11: "9", 12: "10", 13: "11", 14: "13",
    15: "15", 16: "17", 17: "19", 18: "A", 19: "H", 20: "P", 21: "N",
    22: "21", 23: "23", 24: "25", 25: "27", 26: "29", 27: "31", 28: "F4",
    29: "14", 30: "15", 31: "16", 32: "18", 33: "M", 34: "S", 35: "U",
}


# =============================================================================
# High-Speed DDS / RTT Atlas Decoder (LMFD + RMFD + Live RWR CRT)
# =============================================================================

DDSD_PITCH = 0x00000008
DDSD_LINEARSIZE = 0x00080000


def decode_rtt_atlas(raw_bytes: bytes, fallback_size: Tuple[int, int], stride_override: Optional[int] = None) -> Tuple["Image.Image", dict]:
    tex_w, tex_h = fallback_size
    pixel_offset = 0
    bpp = 4
    raw_mode = "BGRX"
    row_pitch = tex_w * bpp
    header_kind = "RAW"

    if len(raw_bytes) >= 128 and raw_bytes[:4] == b"DDS ":
        header_kind = "DDS"
        dw_flags, h_val, w_val, pitch_or_lin = struct.unpack_from("<IIII", raw_bytes, 8)
        if 256 <= w_val <= 4096 and 256 <= h_val <= 4096:
            tex_w, tex_h = w_val, h_val

        fourcc = raw_bytes[84:88]
        bit_count, r_mask, g_mask, b_mask, a_mask = struct.unpack_from("<IIIII", raw_bytes, 88)

        pixel_offset = 128
        if fourcc == b"DX10" and len(raw_bytes) >= 148:
            header_kind = "DDS+DX10"
            pixel_offset = 148
            dxgi_fmt = struct.unpack_from("<I", raw_bytes, 128)[0]
            bpp = 4
            raw_mode = "RGBX" if dxgi_fmt in (27, 28, 29, 30, 31) else "BGRX"
        else:
            if bit_count == 24:
                bpp = 3
                raw_mode = "BGR" if r_mask == 0x00FF0000 else "RGB"
            else:
                bpp = 4
                raw_mode = "RGBX" if r_mask == 0x000000FF else "BGRX"

        if (dw_flags & DDSD_PITCH) and pitch_or_lin >= tex_w * bpp:
            row_pitch = pitch_or_lin
        elif (dw_flags & DDSD_LINEARSIZE) and pitch_or_lin >= tex_w * tex_h * bpp:
            row_pitch = pitch_or_lin // tex_h
        elif tex_w * bpp <= pitch_or_lin <= tex_w * bpp * 2:
            row_pitch = pitch_or_lin
        else:
            row_pitch = tex_w * bpp
    elif len(raw_bytes) >= 40:
        bi_size, bi_w, bi_h, bi_planes, bi_bpp = struct.unpack_from("<IiiHH", raw_bytes, 0)
        if bi_size == 40 and 256 <= abs(bi_w) <= 4096 and 256 <= abs(bi_h) <= 4096 and bi_planes == 1 and bi_bpp in (24, 32):
            header_kind = "DIB"
            tex_w, tex_h = abs(bi_w), abs(bi_h)
            bpp = bi_bpp // 8
            raw_mode = "BGRX" if bpp == 4 else "BGR"
            pixel_offset = 40
            row_pitch = ((tex_w * bpp + 3) // 4) * 4
        else:
            avail = len(raw_bytes)
            aligned_256 = ((tex_w * bpp + 255) // 256) * 256
            if aligned_256 != tex_w * bpp and avail >= aligned_256 * tex_h:
                if abs(avail - aligned_256 * tex_h) < abs(avail - tex_w * bpp * tex_h):
                    row_pitch = aligned_256

    if stride_override and stride_override >= tex_w * bpp:
        row_pitch = stride_override

    needed = pixel_offset + (row_pitch * tex_h)
    if len(raw_bytes) < needed:
        row_pitch = tex_w * bpp
        needed = pixel_offset + (row_pitch * tex_h)

    pixel_view = memoryview(raw_bytes)[pixel_offset:needed]
    orientation = -1 if header_kind == "DIB" else 1
    atlas = Image.frombuffer("RGB", (tex_w, tex_h), pixel_view, "raw", raw_mode, row_pitch, orientation)
    meta = {
        "kind": header_kind,
        "w": tex_w,
        "h": tex_h,
        "bpp": bpp,
        "raw_mode": raw_mode,
        "offset": pixel_offset,
        "pitch": row_pitch,
    }
    return atlas, meta


class SharedMemoryReader:
    """High-speed BMS 4.37 reader keeping persistent mappings for 30 FPS zero-overhead capture."""

    def __init__(
        self,
        lmfd_rect_override: Optional[Tuple[int, int, int, int]] = None,
        rmfd_rect_override: Optional[Tuple[int, int, int, int]] = None,
        stride_override: Optional[int] = None,
        mfd_res: int = 380,
        jpeg_quality: int = 70,
    ):
        self.lmfd_rect_override = lmfd_rect_override
        self.rmfd_rect_override = rmfd_rect_override
        self.stride_override = stride_override
        self.mfd_res = mfd_res
        self.jpeg_quality = jpeg_quality

        self.rtt_size: Tuple[int, int] = (1200, 1200)
        self.lmfd_rect: Tuple[int, int, int, int] = lmfd_rect_override or (0, 600, 600, 1200)
        self.rmfd_rect: Tuple[int, int, int, int] = rmfd_rect_override or (600, 600, 1200, 1200)
        self.rwr_rect: Optional[Tuple[int, int, int, int]] = None
        self._rtt_logged = False
        self._rtt_error_logged = False

    @staticmethod
    def _read_struct(shm_name: str, struct_cls):
        if not IS_WINDOWS:
            return None
        handle = OpenFileMappingW(FILE_MAP_READ, False, shm_name)
        if not handle:
            return None
        ptr = None
        try:
            size = ctypes.sizeof(struct_cls)
            ptr = MapViewOfFile(handle, FILE_MAP_READ, 0, 0, size)
            if not ptr:
                return None
            return struct_cls.from_buffer_copy(ctypes.string_at(ptr, size))
        except Exception:
            return None
        finally:
            if ptr:
                UnmapViewOfFile(ptr)
            CloseHandle(handle)

    def read_flight_data(self) -> Optional[dict]:
        fd = self._read_struct("FalconSharedMemoryArea", FlightData)
        if fd is None:
            return None
        fd2 = self._read_struct("FalconSharedMemoryArea2", FlightData2)
        if fd2 is not None:
            self._update_rtt_geometry(fd2)
        return self._serialize(fd, fd2)

    def _update_rtt_geometry(self, fd2: FlightData2) -> None:
        rw, rh = int(fd2.RTT_size[0]), int(fd2.RTT_size[1])
        if 256 <= rw <= 4096 and 256 <= rh <= 4096:
            self.rtt_size = (rw, rh)

        if not self.lmfd_rect_override:
            l_box = tuple(int(fd2.RTT_area[RTT_MFDLEFT][i]) for i in range(4))
            if l_box[2] > l_box[0] and l_box[3] > l_box[1]:
                self.lmfd_rect = l_box

        if not self.rmfd_rect_override:
            r_box = tuple(int(fd2.RTT_area[RTT_MFDRIGHT][i]) for i in range(4))
            if r_box[2] > r_box[0] and r_box[3] > r_box[1]:
                self.rmfd_rect = r_box

        rwr_box = tuple(int(fd2.RTT_area[RTT_RWR][i]) for i in range(4))
        if rwr_box[2] > rwr_box[0] and rwr_box[3] > rwr_box[1]:
            self.rwr_rect = rwr_box

    def _serialize(self, fd: FlightData, fd2: Optional[FlightData2]) -> dict:
        ded_lines = []
        ded_invert = []
        for i in range(5):
            raw_line = bytes(fd.DEDLines[i]).split(b"\x00", 1)[0]
            raw_inv = bytes(fd.Invert[i])[:25]
            line_str = raw_line.decode("latin-1", errors="replace").ljust(25)[:25]
            inv_arr = [b != 0 and b != 32 for b in raw_inv]
            while len(inv_arr) < 25:
                inv_arr.append(False)
            ded_lines.append(line_str)
            ded_invert.append(inv_arr)

        rwr_contacts = []
        count = max(0, min(MAX_RWR_OBJECTS, int(fd.RwrObjectCount)))
        for i in range(count):
            sym_id = int(fd.RWRsymbol[i])
            bearing_deg = (math.degrees(float(fd.bearing[i])) + 360.0) % 360.0
            rwr_contacts.append({
                "symbol": RWR_SYMBOL_MAP.get(sym_id, str(sym_id)),
                "bearingDeg": round(bearing_deg, 1),
                "lethality": max(0.0, min(1.0, float(fd.lethality[i]))),
                "airborne": sym_id in (22, 23, 24, 25, 26, 27, 29, 30, 31, 32),
                "selected": bool(fd.selected[i]),
                "launch": bool(fd.missileLaunch[i]),
                "newDetection": bool(fd.newDetection[i]),
            })

        lb = int(fd.lightBits)
        lb2 = int(fd.lightBits2)
        lb3 = int(fd.lightBits3)
        pb = int(fd2.powerBits) if fd2 is not None else 0

        power_off = bool(lb3 & LB3_POWER_OFF) or (fd.MainPower == 0 and (pb & PB_BUS_BATT) == 0)
        lamp_test = (lb & LB_ALL_LAMP_TEST) == LB_ALL_LAMP_TEST

        aoa = "OFF"
        if lb & LB_AOA_ABOVE:
            aoa = "HIGH"
        elif lb & LB_AOA_ON:
            aoa = "ON_SPEED"
        elif lb & LB_AOA_BELOW:
            aoa = "LOW"

        nws = "OFF"
        if lb & LB_REFUEL_AR:
            nws = "AR_NWS"
        elif lb & LB_REFUEL_DSC:
            nws = "DISC"
        elif lb & LB_REFUEL_RDY:
            nws = "RDY"

        bms_ver = f"BMS 4.37 (SM v{fd.VersionNum})"
        hyd_a = 0 if power_off else 3000
        hyd_b = 0 if power_off else 3000
        uhf_preset = 1
        uhf_freq_str = "251.000"
        cmds_mode_str = "OFF"
        ecm_pwr_str = "OFF"
        lat = 37.0906
        lon = 127.0296
        alt_ft = round(-float(fd.z))
        bullseye_x = 0.0
        bullseye_y = 0.0

        if fd2 is not None:
            if fd2.BMSVersionMajor > 0:
                bms_ver = f"BMS {fd2.BMSVersionMajor}.{fd2.BMSVersionMinor}.{fd2.BMSVersionMicro}"
            hyd_a = round(float(fd2.hydPressureA))
            hyd_b = round(float(fd2.hydPressureB))
            if fd2.uhf_panel_preset > 0:
                uhf_preset = int(fd2.uhf_panel_preset)
            if fd2.uhf_panel_frequency > 0:
                f_khz = int(fd2.uhf_panel_frequency)
                uhf_freq_str = f"{f_khz // 1000}.{f_khz % 1000:03d}"
            cmds_mode_str = CMDS_MODE_MAP.get(int(fd2.cmdsMode), "OFF")
            if fd2.ecmOper == 2:
                ecm_pwr_str = "XMIT"
            elif fd2.ecmOper == 1 or (lb2 & LB2_ECM_PWR):
                ecm_pwr_str = "STBY"
            if abs(float(fd2.latitude)) > 0.01 or abs(float(fd2.longitude)) > 0.01:
                lat = round(float(fd2.latitude), 6)
                lon = round(float(fd2.longitude), 6)
            if abs(float(fd2.AAUZ)) > 0.1:
                alt_ft = round(-float(fd2.AAUZ))
            bullseye_x = round(float(fd2.bullseyeX), 1)
            bullseye_y = round(float(fd2.bullseyeY), 1)

        main_pwr_str = MAIN_PWR_MAP.get(int(fd.MainPower), "OFF")
        if fd.MainPower == 0 and (pb & PB_MAIN_GEN):
            main_pwr_str = "MAIN"

        gear_dn = bool(lb3 & LB3_NOSE_GEAR_DN) or float(fd.gearPos) > 0.5
        anti_skid_str = "PARK" if (lb3 & LB3_PARK_BRAKE_ON) else ("OFF" if (lb2 & LB2_ANTI_SKID) else "ANTI_SKID")
        jfs_str = "START_2" if ((lb2 & LB2_JFS_ON) or (pb & PB_JFS)) else "OFF"
        epu_str = "ON" if (lb2 & LB2_EPU_ON) else ("OFF" if power_off else "NORM")

        synced_switches = {
            "mainPower": main_pwr_str,
            "gear": "DN" if gear_dn else "UP",
            "cmdsMode": cmds_mode_str,
            "ecmPwr": ecm_pwr_str,
            "antiSkid": anti_skid_str,
            "hook": "DN" if (lb & LB_HOOK) else "UP",
            "storesConfig": "CAT_III" if (lb & LB_CONFIG) else "CAT_I",
            "epu": epu_str,
            "jfs": jfs_str,
            "engCont": "SEC" if (lb2 & LB2_SEC) else "PRI",
            "airRefuel": "OPEN" if (lb & (LB_REFUEL_RDY | LB_REFUEL_AR)) else "CLOSE",
        }

        synced_rwr = {
            "power": bool(lb2 & LB2_AUX_PWR) and not power_off,
            "priority": bool(lb2 & LB2_PRI_MODE),
            "unknown": bool(lb2 & LB2_UNK),
            "search": bool(lb2 & LB2_AUX_SRCH),
            "altLow": bool(lb2 & LB2_AUX_LOW),
            "sysTest": bool(lb3 & LB3_SYS_TEST),
            "tgtSep": bool(lb2 & LB2_TGT_SEP),
            "handoff": bool(lb2 & LB2_HANDOFF),
        }

        cautions = {
            "flcsFault": bool(lb & LB_FLT_CTRL_SYS),
            "engFault": bool(lb & LB_ENGINE_FAULT),
            "avFault": bool(lb & LB_AVIONICS),
            "seatNotArmed": bool(lb2 & LB2_SEAT_ARM),
            "elecSys": bool(lb3 & LB3_ELEC_FAULT),
            "sec": bool(lb2 & LB2_SEC),
            "equipHot": bool(lb & LB_EQUIP_HOT),
            "nwsFail": bool(lb & LB_NWS_FAIL),
            "probeHeat": bool(lb2 & LB2_PROBEHEAT),
            "fuelOilHot": bool(lb2 & LB2_FUEL_OIL_HOT),
            "radarAlt": bool(lb & LB_RADAR_ALT),
            "antiSkid": bool(lb2 & LB2_ANTI_SKID),
            "cadc": bool(lb3 & LB3_CADC),
            "inletIcing": bool(lb3 & LB3_INLET_ICING),
            "iff": bool(lb & LB_IFF),
            "hook": bool(lb & LB_HOOK),
            "storesConfig": bool(lb & LB_CONFIG),
            "overheat": bool(lb & LB_OVERHEAT),
            "obogs": bool(lb & LB_OXY_BROW),
            "atfNotEng": bool(lb3 & LB3_ATF_NOT_ENG),
            "cabinPress": bool(lb & LB_CABIN_PRESS),
            "fwdFuelLow": bool(lb2 & LB2_FWD_FUEL_LOW),
            "buc": bool(lb2 & LB2_BUC),
            "aftFuelLow": bool(lb2 & LB2_AFT_FUEL_LOW),
            "oxyLow": bool(lb2 & LB2_OXY_LOW) or bool(lb & LB_OXY_BROW),
            "canopyOpen": bool(lb & LB_CAN),
        }

        return {
            "type": "telemetry",
            "bmsVersion": bms_ver,
            "powerOff": power_off,
            "dedLines": ded_lines,
            "dedInvert": ded_invert,
            "rwrContacts": rwr_contacts,
            "syncedSwitches": synced_switches,
            "syncedRwr": synced_rwr,
            "cautions": cautions,
            "flight": {
                "rpm": round(float(fd.rpm), 1),
                "ftit": round(float(fd.ftit)),
                "oil": round(float(fd.oilPressure)),
                "nozPos": round(float(fd.nozzlePos) * 100.0 if fd.nozzlePos <= 1.2 else float(fd.nozzlePos)),
                "fuelTotal": round(float(fd.total) if fd.total > 0 else float(fd.internalFuel + fd.externalFuel)),
                "fuelInternal": round(float(fd.internalFuel)),
                "fuelExternal": round(float(fd.externalFuel)),
                "hydA": hyd_a,
                "hydB": hyd_b,
                "epuHydrazine": round(float(fd.epuFuel)),
                "chaffCount": max(0, int(fd.ChaffCount)),
                "flareCount": max(0, int(fd.FlareCount)),
                "gearNose": bool(lb3 & LB3_NOSE_GEAR_DN),
                "gearLeft": bool(lb3 & LB3_LEFT_GEAR_DN),
                "gearRight": bool(lb3 & LB3_RIGHT_GEAR_DN),
                "masterCaution": bool(lb & LB_MASTER_CAUTION),
                "tfFail": bool(lb & LB_TF),
                "engFire": bool(lb & LB_ENG_FIRE),
                "hydOilPress": bool(lb & LB_HYD),
                "flcsFault": bool(lb & LB_FLCS),
                "canopyOpen": bool(lb & LB_CAN),
                "oxyLow": bool(lb & LB_OXY_BROW) or bool(lb2 & LB2_OXY_LOW),
                "toLdg": bool(lb & LB_T_L_CFG),
                "dbu": bool(lb3 & LB3_DBU_WARN),
                "lampTestActive": lamp_test,
                "aoaState": aoa,
                "nwsState": nws,
                "uhfBackupPreset": uhf_preset,
                "uhfBackupFreq": uhf_freq_str,
                "x": round(float(fd.x), 1),
                "y": round(float(fd.y), 1),
                "lat": lat,
                "lon": lon,
                "heading": round((float(fd.currentHeading) + 360.0) % 360.0, 1),
                "kias": round(float(fd.kias), 1),
                "gs": round(float(fd.vt) * 0.592484, 1),
                "altFt": alt_ft,
                "onGround": bool(lb & LB_ONGROUND) or bool(lb3 & LB3_ONGROUND),
                "bullseyeX": bullseye_x,
                "bullseyeY": bullseye_y,
                "airbaseX": round(float(fd.airbaseX), 1),
                "airbaseY": round(float(fd.airbaseY), 1),
            },
        }

    def read_rtt_frames(self) -> Optional[dict]:
        """Fast 30 FPS capture of LMFD, RMFD, and live RWR CRT from FalconTexturesSharedMemoryArea."""
        if not IS_WINDOWS or not HAS_PIL:
            return None
        handle = OpenFileMappingW(FILE_MAP_READ, False, "FalconTexturesSharedMemoryArea")
        if not handle:
            return None
        ptr = None
        try:
            ptr = MapViewOfFile(handle, FILE_MAP_READ, 0, 0, 0)
            if not ptr:
                return None

            mbi = MEMORY_BASIC_INFORMATION()
            q_size = VirtualQuery(ptr, ctypes.byref(mbi), ctypes.sizeof(mbi))
            region_bytes = int(mbi.RegionSize) if q_size > 0 else (self.rtt_size[0] * self.rtt_size[1] * 4 + 256)
            read_len = min(region_bytes, 64 * 1024 * 1024)
            raw_bytes = ctypes.string_at(ptr, read_len)

            atlas, meta = decode_rtt_atlas(raw_bytes, self.rtt_size, stride_override=self.stride_override)
            tex_w, tex_h = meta["w"], meta["h"]

            def safe_crop_resize(rect, target_px):
                x1, y1, x2, y2 = rect
                x1 = max(0, min(tex_w - 2, x1))
                y1 = max(0, min(tex_h - 2, y1))
                x2 = max(x1 + 2, min(tex_w, x2))
                y2 = max(y1 + 2, min(tex_h, y2))
                sub = atlas.crop((x1, y1, x2, y2))
                if target_px and (sub.width > target_px or sub.height > target_px):
                    sub = sub.resize((target_px, target_px), Image.Resampling.BILINEAR)
                return sub

            left_img = safe_crop_resize(self.lmfd_rect, self.mfd_res)
            right_img = safe_crop_resize(self.rmfd_rect, self.mfd_res)

            out = {
                "type": "mfd_frames",
                "left": self._encode_jpeg_data_uri(left_img, quality=self.jpeg_quality),
                "right": self._encode_jpeg_data_uri(right_img, quality=self.jpeg_quality),
            }

            if self.rwr_rect:
                rwr_img = safe_crop_resize(self.rwr_rect, 260)
                out["rwr"] = self._encode_jpeg_data_uri(rwr_img, quality=self.jpeg_quality)

            if not self._rtt_logged:
                self._rtt_logged = True
                print(
                    f"[RTT] 30 FPS Stream Active! {meta['kind']} {tex_w}x{tex_h} "
                    f"pitch={meta['pitch']}B | LMFD={self.lmfd_rect} RMFD={self.rmfd_rect} RWR={self.rwr_rect}"
                )
            return out
        except Exception as exc:
            if not self._rtt_error_logged:
                self._rtt_error_logged = True
                print(f"[RTT] Warning reading FalconTexturesSharedMemoryArea: {exc}")
            return None
        finally:
            if ptr:
                UnmapViewOfFile(ptr)
            CloseHandle(handle)

    @staticmethod
    def _encode_jpeg_data_uri(img: "Image.Image", quality: int = 70) -> str:
        buf = io.BytesIO()
        img.save(buf, format="JPEG", quality=quality, optimize=False, subsampling=2)
        b64 = base64.b64encode(buf.getvalue()).decode("ascii")
        return f"data:image/jpeg;base64,{b64}"


# =============================================================================
# BMS 4.37 Install Discovery, Briefing Watcher, Maps & KTO Charts Indexer
# =============================================================================

def discover_bms_dirs() -> List[Path]:
    dirs: List[Path] = []
    if CUSTOM_BMS_DIR and CUSTOM_BMS_DIR.is_dir():
        dirs.append(CUSTOM_BMS_DIR)
    if IS_WINDOWS:
        reg_paths = [
            r"SOFTWARE\WOW6432Node\Benchmark Sims\Falcon BMS 4.37",
            r"SOFTWARE\Benchmark Sims\Falcon BMS 4.37",
            r"SOFTWARE\WOW6432Node\Benchmark Sims\Falcon BMS 4.38",
            r"SOFTWARE\Benchmark Sims\Falcon BMS 4.38",
        ]
        for rp in reg_paths:
            try:
                with winreg.OpenKey(winreg.HKEY_LOCAL_MACHINE, rp) as k:
                    val, _ = winreg.QueryValueEx(k, "baseDir")
                    if val:
                        p = Path(val)
                        if p.is_dir() and p not in dirs:
                            dirs.append(p)
            except OSError:
                pass

    for fallback in [
        Path(r"C:\Falcon BMS 4.38"),
        Path(r"D:\Falcon BMS 4.38"),
        Path(r"E:\Falcon BMS 4.38"),
        Path(r"C:\Falcon BMS 4.37"),
        Path(r"D:\Falcon BMS 4.37"),
        Path(r"E:\Falcon BMS 4.37"),
    ]:
        if fallback.is_dir() and fallback not in dirs:
            dirs.append(fallback)
    return dirs


class BmsAssetProvider:
    """Indexes official BMS 4.37 4K Korea Maps, KTO Airport Charts PNGs, and Stations+Ils.dat."""

    def __init__(self):
        self.bms_dir: Optional[Path] = None
        dirs = discover_bms_dirs()
        if dirs:
            self.bms_dir = dirs[0]
        self.map_cache: Dict[str, bytes] = {}
        self.charts_index: Dict[str, dict] = {}
        self.stations: List[dict] = []
        if self.bms_dir:
            self._index_charts()
            self._parse_stations_ils()

    def _index_charts(self) -> None:
        charts_root = self.bms_dir / "Docs" / "03 KTO Charts"
        if not charts_root.is_dir():
            return
        for region_dir in sorted(charts_root.iterdir()):
            if not region_dir.is_dir():
                continue
            for base_dir in sorted(region_dir.iterdir()):
                if not base_dir.is_dir():
                    continue
                pngs = sorted(base_dir.glob("*.png"))
                if not pngs:
                    continue
                key = base_dir.name
                entries = []
                for p in pngs:
                    rel = p.relative_to(charts_root).as_posix()
                    stem = p.stem
                    kind = "OTHER"
                    if "Airport_EOR" in stem or "EOR" in stem:
                        kind = "EOR"
                    elif "Airport" in stem:
                        kind = "AIRPORT"
                    elif "ILS" in stem:
                        kind = "ILS"
                    elif "DEP" in stem:
                        kind = "SID"
                    elif "APC" in stem or "RDR" in stem:
                        kind = "APPROACH"
                    elif "Visual" in stem:
                        kind = "VISUAL"
                    entries.append({
                        "name": stem.replace("_", " "),
                        "kind": kind,
                        "rel": rel,
                    })
                self.charts_index[key] = {
                    "name": key.replace("_", " "),
                    "region": region_dir.name,
                    "charts": entries,
                }

    def _parse_stations_ils(self) -> None:
        st_path = self.bms_dir / "Data" / "Campaign" / "Stations+Ils.dat"
        if not st_path.is_file():
            return
        cur_comment = ""
        try:
            for raw in st_path.read_text(encoding="latin-1", errors="ignore").splitlines():
                line = raw.strip()
                if not line:
                    continue
                if line.startswith("#"):
                    if "(" in line or "AB" in line or "Airport" in line or "Airbase" in line:
                        cur_comment = line.lstrip("#").strip()
                    continue
                parts = line.split()
                if len(parts) >= 17 and parts[0].isdigit():
                    def fmt_khz(val: str) -> str:
                        n = int(val)
                        return f"{n // 1000}.{n % 1000:03d}" if n > 0 else "—"

                    def fmt_ils(val: str) -> str:
                        n = int(val)
                        return f"{n // 100}.{n % 100:02d}" if n > 0 else ""

                    ils_list = [fmt_ils(parts[i]) for i in (8, 9, 10, 11) if int(parts[i]) > 0]
                    icao_m = re.search(r"\b([A-Z]{4})\b", cur_comment)
                    self.stations.append({
                        "campId": int(parts[0]),
                        "name": cur_comment or f"Base {parts[0]}",
                        "icao": icao_m.group(1) if icao_m else "",
                        "tacan": f"{parts[1].zfill(3)}{parts[2]}",
                        "towerUhf": fmt_khz(parts[6]),
                        "towerVhf": fmt_khz(parts[7]),
                        "ils": list(dict.fromkeys(ils_list)),
                        "ops": fmt_khz(parts[12]),
                        "ground": fmt_khz(parts[13]),
                        "approach": fmt_khz(parts[14]),
                        "atis": fmt_khz(parts[16]),
                    })
                    cur_comment = ""
        except Exception:
            pass

    def get_map_image(self, layer: str) -> Optional[Tuple[bytes, str]]:
        if layer in self.map_cache:
            return self.map_cache[layer]
        if not self.bms_dir:
            return None
        maps_dir = self.bms_dir / "Docs" / "05 Maps"
        file_map = {
            "ui": "Korea_UI_Map_4k.png",
            "airbases": "Korea_Airbases.png",
            "elev": "Korea_Elevation_Map_4k.png",
            "rnav": "Korea_RNAV_4k.png",
        }
        fname = file_map.get(layer)
        if not fname:
            return None
        path = maps_dir / fname
        if not path.is_file():
            return None
        try:
            if HAS_PIL:
                with Image.open(path) as im:
                    im = im.convert("RGB")
                    # Preserve full crisp 4096x4096 4K resolution (no 2048px downscaling!)
                    if im.width > 4096:
                        im = im.resize((4096, 4096), Image.Resampling.LANCZOS)
                    buf = io.BytesIO()
                    im.save(buf, format="WEBP", quality=93, method=4)
                    res = (buf.getvalue(), "image/webp")
            else:
                res = (path.read_bytes(), "image/png")
            self.map_cache[layer] = res
            return res
        except Exception:
            return None

    def get_chart_file(self, rel_path: str) -> Optional[Tuple[bytes, str]]:
        if not self.bms_dir or not rel_path:
            return None
        charts_root = (self.bms_dir / "Docs" / "03 KTO Charts").resolve()
        target = (charts_root / rel_path).resolve()
        # Security: strictly prevent path traversal outside KTO Charts
        if not str(target).startswith(str(charts_root)) or not target.is_file():
            return None
        return target.read_bytes(), "image/png"


class BriefingWatcher:
    """Watches <BMS_DIR>\\User\\Briefings\\briefing.txt."""

    def __init__(self, explicit_path: Optional[str] = None):
        self.path: Optional[Path] = Path(explicit_path) if explicit_path else self._find_briefing_file()
        self.last_mtime: float = 0.0
        self.last_text: str = ""
        self.last_updated_iso: str = ""
        self.refresh(force=True)

    @staticmethod
    def _find_briefing_file() -> Optional[Path]:
        for base in discover_bms_dirs():
            candidate = base / "User" / "Briefings" / "briefing.txt"
            if candidate.is_file():
                return candidate
        return None

    def refresh(self, force: bool = False) -> bool:
        if not self.path or not self.path.is_file():
            self.path = self._find_briefing_file()
            if not self.path:
                return False
        try:
            st = self.path.stat()
            if force or st.st_mtime != self.last_mtime:
                raw = self.path.read_bytes()
                if raw.startswith(b"\xff\xfe") or raw.startswith(b"\xfe\xff"):
                    text = raw.decode("utf-16", errors="replace")
                else:
                    try:
                        text = raw.decode("utf-8")
                    except UnicodeDecodeError:
                        text = raw.decode("cp1252", errors="replace")
                self.last_text = text.replace("\x00", "")
                self.last_mtime = st.st_mtime
                self.last_updated_iso = time.strftime("%H:%M:%S", time.localtime(st.st_mtime))
                return True
        except Exception:
            pass
        return False

    def payload(self) -> dict:
        return {
            "type": "briefing_raw",
            "found": bool(self.last_text.strip()),
            "path": str(self.path) if self.path else "",
            "updatedAt": self.last_updated_iso,
            "rawText": self.last_text,
        }


# =============================================================================
# BMS 4.37 .key File Parser & DirectInput SendInput Dispatcher
# =============================================================================

KEY_LINE_RE = re.compile(
    r"^\s*([A-Za-z0-9_]+)\s+-?\d+\s+-?\d+\s+0[xX]([0-9A-Fa-f]+)\s+(\d+)"
)

MOD_SHIFT = 1
MOD_CTRL = 2
MOD_ALT = 4

SCANCODE_LSHIFT = 0x2A
SCANCODE_LCTRL = 0x1D
SCANCODE_LALT = 0x38

DISCRETE_FALLBACKS: Dict[str, str] = {
    "SimICPTIME": "SimICPSIX",
    "SimICPFIX": "SimICPEIGHT",
    "SimICPAcal": "SimICPNINE",
    "SimICPMsel": "SimICPZERO",
    "SimICPUp": "SimICPDEDUP",
    "SimICPDown": "SimICPDEDDOWN",
    "SimICPReturn": "SimICPResetDED",
    "SimICPSequence": "SimICPDEDSEQ",
    "SimICPWX": "SimSetWX",
    "SimDriftCOOn": "SimDriftCO",
    "SimDriftCOOff": "SimDriftCO",
    "SimHUDIntensityUp": "SimSymWheelUp",
    "SimHUDIntensityDown": "SimSymWheelDn",
    "SimReticleUp": "SimRetUp",
    "SimReticleDown": "SimRetDn",
    "SimICPBrtWheelUp": "SimBrtWheelUp",
    "SimICPBrtWheelDown": "SimBrtWheelDn",
    "SimICPContWheelUp": "SimFlirLevelUp",
    "SimICPContWheelDown": "SimFlirLevelDown",
    "SimCBEOSB_GAINUP_L": "SimRadarGainUp",
    "SimCBEOSB_GAINDOWN_L": "SimRadarGainDown",
    "SimCBEOSB_GAINUP_R": "SimRadarGainUp",
    "SimCBEOSB_GAINDOWN_R": "SimRadarGainDown",
    "SimCBEOSB_SYMUP_L": "SimCBEOSB_BRTUP_L",
    "SimCBEOSB_SYMDOWN_L": "SimCBEOSB_BRTDOWN_L",
    "SimCBEOSB_SYMUP_R": "SimCBEOSB_BRTUP_R",
    "SimCBEOSB_SYMDOWN_R": "SimCBEOSB_BRTDOWN_R",
    "SimCBEOSB_CONUP_L": "SimCBEOSB_BRTUP_L",
    "SimCBEOSB_CONDOWN_L": "SimCBEOSB_BRTDOWN_L",
    "SimCBEOSB_CONUP_R": "SimCBEOSB_BRTUP_R",
    "SimCBEOSB_CONDOWN_R": "SimCBEOSB_BRTDOWN_R",
    "SimRWRMode": "SimRWRSetPriority",
    "SimRWRUnknown": "SimRWRSetUnknowns",
    "SimRWRTest": "SimRWRSysTest",
    "SimRWRTargetSep": "SimRWRSetTargetSep",
    "SimRWRSearch": "SimRWRSetSearch",
    "SimRWRPower": "SimRwrPower",
    "SimRWRAltitude": "SimRWRSetGroundPriority",
    "SimMasterCaution": "ExtinguishMasterCaution",
    "SimFAck": "SimICPFAck",
    "SimMasterArmOn": "SimStepMasterArm",
    "SimMasterArmOff": "SimStepMasterArm",
    "SimMasterArmSim": "SimStepMasterArm",
    "SimArmMasterArm": "SimStepMasterArm",
    "SimSafeMasterArm": "SimStepMasterArm",
    "SimSimMasterArm": "SimStepMasterArm",
    "SimLaserArmOn": "SimLaserArmToggle",
    "SimLaserArmOff": "SimLaserArmToggle",
    "SimRFNorm": "SimRFSwitch",
    "SimRFQuiet": "SimRFSwitch",
    "SimRFSilent": "SimRFSwitch",
    "SimECMXmit": "SimEcmPower",
    "SimECMStby": "SimEcmPower",
    "SimECMOff": "SimEcmPower",
    "SimEcmPowerOn": "SimEcmPower",
    "SimEcmPowerOff": "SimEcmPower",
    "SimLeftAPUp": "SimLeftAPSwitch",
    "SimLeftAPMid": "SimLeftAPSwitch",
    "SimLeftAPDown": "SimLeftAPSwitch",
    "SimRightAPUp": "SimRightAPSwitch",
    "SimRightAPMid": "SimRightAPSwitch",
    "SimRightAPDown": "SimRightAPSwitch",
    "SimEWSRWROn": "SimEWSRWRPower",
    "SimEWSRWROff": "SimEWSRWRPower",
    "SimEWSJammerOn": "SimEWSJammerPower",
    "SimEWSJammerOff": "SimEWSJammerPower",
    "SimEWSMwsOn": "SimEWSMwsPower",
    "SimEWSMwsOff": "SimEWSMwsPower",
    "SimEWSChaffOn": "SimEWSChaffPower",
    "SimEWSChaffOff": "SimEWSChaffPower",
    "SimEWSFlareOn": "SimEWSFlarePower",
    "SimEWSFlareOff": "SimEWSFlarePower",
    "SimEWSO1On": "SimEWSO1Power",
    "SimEWSO1Off": "SimEWSO1Power",
    "SimEWSO2On": "SimEWSO2Power",
    "SimEWSO2Off": "SimEWSO2Power",
    "SimEwsJettOn": "SimEwsJett",
    "SimEwsJettOff": "SimEwsJett",
    "SimDropProgrammed": "SimSlapSwitch",
    "AFGearUp": "AFGearToggle",
    "AFGearDown": "AFGearToggle",
    "SimHookUp": "SimHookToggle",
    "SimHookDown": "SimHookToggle",
    "SimCATI": "SimCATSwitch",
    "SimCATIII": "SimCATSwitch",
    "SimParkingBrakeUp": "SimParkingBrakeCycle",
    "SimParkingBrakeMid": "SimParkingBrakeCycle",
    "SimParkingBrakeDown": "SimParkingBrakeCycle",
    "SimBrakeChannelUp": "SimBrakeChannelToggle",
    "SimBrakeChannelDown": "SimBrakeChannelToggle",
    "SimGndJettOn": "SimGndJettEnable",
    "SimGndJettOff": "SimGndJettEnable",
    "SimLandingLightUp": "SimLandingLightCycle",
    "SimLandingLightMid": "SimLandingLightCycle",
    "SimLandingLightDown": "SimLandingLightCycle",
    "SimMasterFuelOn": "SimToggleMasterFuel",
    "SimMasterFuelOff": "SimToggleMasterFuel",
    "SimFuelDoorOpen": "SimFuelDoorToggle",
    "SimFuelDoorClose": "SimFuelDoorToggle",
    "SimFuelTransNorm": "SimExtFuelTrans",
    "SimFuelTransWing": "SimExtFuelTrans",
    "SimEpuOn": "SimEpuToggle",
    "SimEpuAuto": "SimEpuToggle",
    "SimEpuOff": "SimEpuToggle",
    "SimJfsStartUp": "SimJfsStartCycle",
    "SimJfsStartMid": "SimJfsStartCycle",
    "SimJfsStartDown": "SimJfsStartCycle",
    "SimEngContPri": "SimEngCont",
    "SimEngContSec": "SimEngCont",
    "SimMPOOverride": "SimMPOToggle",
    "SimMPONorm": "SimMPOToggle",
    "SimFlcsPwrTest": "SimFlcsPowerTest",
    "SimFlcsPwrNorm": "SimFlcsPowerTest",
    "SimFlcsPwrMaint": "SimFlcsPowerTest",
    "SimAuxComBackup": "SimToggleAuxComMaster",
    "SimAuxComUFC": "SimToggleAuxComMaster",
    "SimIFFEnableM3MS": "SimIFFEnableCycle",
    "SimIFFEnableOff": "SimIFFEnableCycle",
    "SimIFFEnableM1M3": "SimIFFEnableCycle",
    "SimLightsFlash": "SimExtlSteady",
    "SimLightsSteady": "SimExtlSteady",
    "SimWingLightUp": "SimWingLightCycle",
    "SimWingLightMid": "SimWingLightCycle",
    "SimWingLightDown": "SimWingLightCycle",
    "SimFuselageLightUp": "SimFuselageLightCycle",
    "SimFuselageLightMid": "SimFuselageLightCycle",
    "SimFuselageLightDown": "SimFuselageLightCycle",
    "SimExtlMasterNorm": "SimExtlPower",
    "SimExtlMasterOff": "SimExtlPower",
    "SimExtlMasterCovertAll": "SimExtlPower",
    "SimLeftHptOn": "SimLeftHptPower",
    "SimLeftHptOff": "SimLeftHptPower",
    "SimRightHptOn": "SimRightHptPower",
    "SimRightHptOff": "SimRightHptPower",
    "SimFCROn": "SimFCRPower",
    "SimFCROff": "SimFCRPower",
    "SimFCCOn": "SimFCCPower",
    "SimFCCOff": "SimFCCPower",
    "SimSMSOn": "SimSMSPower",
    "SimSMSOff": "SimSMSPower",
    "SimMFDOn": "SimMFDPower",
    "SimMFDOff": "SimMFDPower",
    "SimUFCOn": "SimUFCPower",
    "SimUFCOff": "SimUFCPower",
    "SimGPSOn": "SimGPSPower",
    "SimGPSOff": "SimGPSPower",
    "SimDLOn": "SimDLPower",
    "SimDLOff": "SimDLPower",
    "SimMAPOn": "SimMAPPower",
    "SimMAPOff": "SimMAPPower",
    "SimScalesVVVAH": "SimHUDScales",
    "SimScalesVAH": "SimHUDScales",
    "SimScalesOff": "SimHUDScales",
    "SimPitchLadderATTFPM": "SimHUDFPM",
    "SimPitchLadderFPM": "SimHUDFPM",
    "SimPitchLadderOff": "SimHUDFPM",
    "SimHUDDEDDED": "SimHUDDED",
    "SimHUDDEDPFL": "SimHUDDED",
    "SimHUDDEDOff": "SimHUDDED",
    "SimReticleStby": "SimReticleSwitch",
    "SimReticlePri": "SimReticleSwitch",
    "SimReticleOff": "SimReticleSwitch",
    "SimHUDVelocityCAS": "SimHUDVelocity",
    "SimHUDVelocityTAS": "SimHUDVelocity",
    "SimHUDVelocityGND": "SimHUDVelocity",
    "SimHUDAltRadar": "SimHUDRadar",
    "SimHUDAltBaro": "SimHUDRadar",
    "SimHUDAltAuto": "SimHUDRadar",
    "SimHUDBrtDay": "SimHUDBrightness",
    "SimHUDBrtAuto": "SimHUDBrightness",
    "SimHUDBrtNight": "SimHUDBrightness",
    "SimOxySupplyOn": "SimOxySupplyToggle",
    "SimOxySupplyOff": "SimOxySupplyToggle",
    "SimOxySupplyPBG": "SimOxySupplyToggle",
    "SimMalIndLtsTest": "SimMalIndLights",
    "SimMalIndLtsBrt": "SimMalIndLights",
    "SimMalIndLtsDim": "SimMalIndLights",
}


class BmsKeyDispatcher:
    def __init__(self, keyfile_path: Optional[str] = None):
        self.key_map: Dict[str, Tuple[int, int]] = {}
        self.loaded_path: Optional[Path] = None
        self.active_holds: Dict[str, Tuple[int, int]] = {}
        path = Path(keyfile_path) if keyfile_path else self._auto_discover_keyfile()
        if path and path.is_file():
            self._load_keyfile(path)

    @staticmethod
    def _auto_discover_keyfile() -> Optional[Path]:
        for base in discover_bms_dirs():
            cfg = base / "User" / "Config"
            for name in ("BMS - Auto.key", "BMS - Full.key", "BMS - Basic.key"):
                candidate = cfg / name
                if candidate.is_file():
                    return candidate
        return None

    def _load_keyfile(self, path: Path) -> None:
        count = 0
        try:
            with path.open("r", encoding="latin-1", errors="ignore") as f:
                for line in f:
                    m = KEY_LINE_RE.match(line)
                    if not m:
                        continue
                    cb_name = m.group(1)
                    sc_hex = m.group(2).upper()
                    if cb_name == "SimDoNothing" or sc_hex == "FFFFFFFF":
                        continue
                    scancode = int(sc_hex, 16)
                    mods = int(m.group(3))
                    if 0 < scancode < 0xFFFF:
                        self.key_map[cb_name] = (scancode, mods)
                        count += 1
            self.loaded_path = path
            print(f"[KEYFILE] Loaded {count} bound BMS callbacks from: {path}")
        except Exception as exc:
            print(f"[KEYFILE] Warning: failed to parse {path}: {exc}")

    def resolve_binding(self, callback_name: str, fallback: Optional[str] = None) -> Tuple[Optional[str], Optional[Tuple[int, int]]]:
        if callback_name in self.key_map:
            return callback_name, self.key_map[callback_name]
        if fallback and fallback in self.key_map:
            return fallback, self.key_map[fallback]
        mapped_fb = DISCRETE_FALLBACKS.get(callback_name)
        if mapped_fb and mapped_fb in self.key_map:
            return mapped_fb, self.key_map[mapped_fb]
        return None, None

    def dispatch(self, callback_name: str, fallback: Optional[str] = None, repeat: int = 1, demo_mode: bool = False) -> str:
        if demo_mode:
            return "demo_ok"
        resolved_name, binding = self.resolve_binding(callback_name, fallback)
        if not binding:
            return "unmapped"
        if not IS_WINDOWS:
            return f"non_windows({resolved_name})"
        scancode, mods = binding
        count = max(1, min(6, int(repeat)))
        for i in range(count):
            self._send_scancode_combo(scancode, mods)
            if i + 1 < count:
                time.sleep(0.042)
        if resolved_name != callback_name:
            return f"sent via {resolved_name} (0x{scancode:02X}, mod={mods}, x{count})"
        return f"sent (0x{scancode:02X}, mod={mods})"

    def send_raw_scancode(self, scancode: int, mods: int = 0) -> bool:
        if not IS_WINDOWS:
            return False
        self._send_scancode_combo(scancode, mods)
        return True

    def hold_down(self, callback_name: str, demo_mode: bool = False) -> str:
        if demo_mode:
            self.active_holds[callback_name] = (0, 0)
            return "demo_hold_down"
        resolved_name, binding = self.resolve_binding(callback_name)
        if not binding:
            return "unmapped"
        if not IS_WINDOWS:
            return f"non_windows({resolved_name})"
        # Release any existing hold on this callback first
        if callback_name in self.active_holds:
            self.hold_up(callback_name, demo_mode=False)
        scancode, mods = binding
        mod_codes = []
        if mods & MOD_SHIFT:
            mod_codes.append(SCANCODE_LSHIFT)
        if mods & MOD_CTRL:
            mod_codes.append(SCANCODE_LCTRL)
        if mods & MOD_ALT:
            mod_codes.append(SCANCODE_LALT)
        for mc in mod_codes:
            self._send_key_event(mc, key_up=False)
        if mod_codes:
            time.sleep(0.016)
        self._send_key_event(scancode, key_up=False)
        self.active_holds[callback_name] = (scancode, mods)
        return f"hold_down (0x{scancode:02X}, mod={mods})"

    def hold_up(self, callback_name: str, demo_mode: bool = False) -> str:
        binding = self.active_holds.pop(callback_name, None)
        if demo_mode:
            return "demo_hold_up"
        if not binding:
            _, binding = self.resolve_binding(callback_name)
        if not binding or not IS_WINDOWS:
            return "idle"
        scancode, mods = binding
        mod_codes = []
        if mods & MOD_SHIFT:
            mod_codes.append(SCANCODE_LSHIFT)
        if mods & MOD_CTRL:
            mod_codes.append(SCANCODE_LCTRL)
        if mods & MOD_ALT:
            mod_codes.append(SCANCODE_LALT)
        self._send_key_event(scancode, key_up=True)
        if mod_codes:
            time.sleep(0.016)
        for mc in reversed(mod_codes):
            self._send_key_event(mc, key_up=True)
        return f"hold_up (0x{scancode:02X}, mod={mods})"

    def release_all_holds(self) -> None:
        for cb in list(self.active_holds.keys()):
            try:
                self.hold_up(cb, demo_mode=False)
            except Exception:
                pass

    def _send_scancode_combo(self, scancode: int, mods: int) -> None:
        mod_codes = []
        if mods & MOD_SHIFT:
            mod_codes.append(SCANCODE_LSHIFT)
        if mods & MOD_CTRL:
            mod_codes.append(SCANCODE_LCTRL)
        if mods & MOD_ALT:
            mod_codes.append(SCANCODE_LALT)

        for mc in mod_codes:
            self._send_key_event(mc, key_up=False)
        if mod_codes:
            time.sleep(0.016)

        self._send_key_event(scancode, key_up=False)
        time.sleep(0.042)
        self._send_key_event(scancode, key_up=True)

        if mod_codes:
            time.sleep(0.016)
        for mc in reversed(mod_codes):
            self._send_key_event(mc, key_up=True)

    @staticmethod
    def _send_key_event(scancode: int, key_up: bool) -> None:
        flags = KEYEVENTF_SCANCODE
        if key_up:
            flags |= KEYEVENTF_KEYUP
        if scancode >= 0x80:
            flags |= KEYEVENTF_EXTENDEDKEY
            scancode = scancode & 0x7F
        inp = INPUT()
        inp.type = INPUT_KEYBOARD
        inp.union.ki = KEYBDINPUT(wVk=0, wScan=scancode, dwFlags=flags, time=0, dwExtraInfo=None)
        SendInput(1, ctypes.byref(inp), ctypes.sizeof(INPUT))


# =============================================================================
# Demo Telemetry & 30 FPS RTT Generator
# =============================================================================

def build_demo_telemetry(t: float) -> dict:
    now_str = time.strftime("%H:%M:%S", time.gmtime())
    ded_lines = [
        "UHF   6  305.000 STPT  4 ",
        "VHF   1  126.200    LIVE ",
        f"        {now_str}         ",
        "M3 4521  A-A   CH58 FL29 ",
        "M1 21  TCN 070X  B2800   ",
    ]
    ded_invert = [[False] * 25 for _ in range(5)]
    for col in range(17, 24):
        ded_invert[0][col] = True

    return {
        "type": "telemetry",
        "bmsVersion": "BMS 4.37 (BRIDGE DEMO)",
        "powerOff": False,
        "dedLines": ded_lines,
        "dedInvert": ded_invert,
        "rwrContacts": [
            {"symbol": "29", "bearingDeg": round((42 + math.sin(t * 0.4) * 14) % 360, 1), "lethality": 0.76, "airborne": True, "selected": True, "launch": math.sin(t) > 0.75, "newDetection": False},
            {"symbol": "10", "bearingDeg": 145.0, "lethality": 0.58, "airborne": False, "selected": False, "launch": False, "newDetection": False},
            {"symbol": "6", "bearingDeg": 255.0, "lethality": 0.44, "airborne": False, "selected": False, "launch": False, "newDetection": True},
        ],
        "syncedSwitches": {
            "mainPower": "MAIN",
            "gear": "DN",
            "cmdsMode": "MAN",
            "ecmPwr": "STBY",
            "antiSkid": "ANTI_SKID",
            "hook": "UP",
            "storesConfig": "CAT_I",
            "epu": "NORM",
            "jfs": "OFF",
            "engCont": "PRI",
            "airRefuel": "CLOSE",
        },
        "syncedRwr": {
            "power": True,
            "priority": False,
            "unknown": True,
            "search": True,
            "altLow": False,
            "sysTest": False,
            "tgtSep": False,
            "handoff": False,
        },
        "cautions": {},
        "flight": {
            "rpm": round(82.4 + math.sin(t * 0.6) * 1.2, 1),
            "ftit": round(565 + math.sin(t * 0.5) * 8),
            "oil": 68,
            "nozPos": 18,
            "fuelTotal": 7280,
            "fuelInternal": 5480,
            "fuelExternal": 1800,
            "hydA": 3000,
            "hydB": 3000,
            "epuHydrazine": 99,
            "chaffCount": 58,
            "flareCount": 29,
            "gearNose": True,
            "gearLeft": True,
            "gearRight": True,
            "masterCaution": False,
            "aoaState": "ON_SPEED",
            "nwsState": "RDY",
            "uhfBackupPreset": 6,
            "uhfBackupFreq": "305.000",
            "x": 1150000.0,
            "y": 1320000.0,
            "lat": round(37.0906 + math.sin(t * 0.05) * 0.002, 6),
            "lon": round(127.0296 + math.cos(t * 0.05) * 0.003, 6),
            "heading": round((90 + math.sin(t * 0.1) * 25) % 360, 1),
            "kias": 14.0,
            "gs": 14.0,
            "altFt": 40,
            "onGround": True,
            "bullseyeX": 1460000.0,
            "bullseyeY": 1220000.0,
        },
    }


def build_demo_rtt_frames(t: float) -> Optional[dict]:
    if not HAS_PIL:
        return None
    frames = {}
    for side, title in (("left", "LIVE RTT LMFD - FCR"), ("right", "LIVE RTT RMFD - HSD")):
        img = Image.new("RGB", (320, 320), (3, 12, 6))
        draw = ImageDraw.Draw(img)
        draw.rectangle([6, 6, 313, 313], outline=(24, 110, 56), width=1)
        draw.line([160, 20, 160, 300], fill=(16, 70, 36), width=1)
        draw.line([20, 160, 300, 160], fill=(16, 70, 36), width=1)
        draw.text((22, 18), title, fill=(34, 197, 94))
        sweep_x = int(40 + ((math.sin(t * 2.5) + 1) / 2) * 240)
        draw.line([sweep_x, 285, sweep_x, 298], fill=(245, 158, 11), width=3)
        frames[side] = SharedMemoryReader._encode_jpeg_data_uri(img, quality=70)

    rwr_img = Image.new("RGB", (240, 240), (2, 10, 4))
    rdraw = ImageDraw.Draw(rwr_img)
    rdraw.ellipse([12, 12, 228, 228], outline=(22, 120, 58), width=1)
    rdraw.ellipse([60, 60, 180, 180], outline=(22, 120, 58), width=1)
    rdraw.line([112, 120, 128, 120], fill=(34, 197, 94), width=1)
    rdraw.line([120, 112, 120, 128], fill=(34, 197, 94), width=1)
    rdraw.text((155, 65), "29", fill=(34, 197, 94))
    rdraw.text((68, 155), "10", fill=(34, 197, 94))
    frames["rwr"] = SharedMemoryReader._encode_jpeg_data_uri(rwr_img, quality=70)
    return {"type": "mfd_frames", **frames}


# =============================================================================
# Embedded LAN HTTP Server (PWA + Briefing + 4K BMS Maps + KTO Charts + Airbases)
# =============================================================================

class ViperPadHTTPHandler(http.server.SimpleHTTPRequestHandler):
    script_path: Path = Path(__file__).resolve()
    briefing_watcher: Optional[BriefingWatcher] = None
    assets: Optional[BmsAssetProvider] = None
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".js": "application/javascript; charset=utf-8",
        ".mjs": "application/javascript; charset=utf-8",
        ".css": "text/css; charset=utf-8",
        ".html": "text/html; charset=utf-8",
        ".svg": "image/svg+xml",
        ".json": "application/json; charset=utf-8",
        ".webmanifest": "application/manifest+json; charset=utf-8",
        ".png": "image/png",
        ".jpg": "image/jpeg",
        ".webp": "image/webp",
    }

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path
        qs = urllib.parse.parse_qs(parsed.query)

        if path == "/bridge/bms437_bridge.py":
            self._serve_file(self.script_path, "text/x-python; charset=utf-8")
            return
        if path == "/bridge/requirements.txt":
            req_path = self.script_path.parent / "requirements.txt"
            if req_path.is_file():
                self._serve_file(req_path, "text/plain; charset=utf-8")
                return
        if path == "/api/briefing":
            if self.briefing_watcher:
                self.briefing_watcher.refresh(force=True)
                self._send_json(self.briefing_watcher.payload())
            else:
                self._send_json({"found": False, "rawText": ""})
            return
        if path == "/api/charts/index":
            self._send_json({
                "bmsDir": str(self.assets.bms_dir) if (self.assets and self.assets.bms_dir) else "",
                "airbases": self.assets.charts_index if self.assets else {},
                "stations": self.assets.stations if self.assets else [],
            })
            return
        if path == "/api/charts/file":
            rel = (qs.get("rel") or [""])[0]
            res = self.assets.get_chart_file(rel) if self.assets else None
            if not res:
                self.send_error(404, "Chart not found")
                return
            data, ctype = res
            self._send_bytes(data, ctype, cache="public, max-age=3600")
            return
        if path.startswith("/api/maps/"):
            layer = path.rsplit("/", 1)[-1]
            res = self.assets.get_map_image(layer) if self.assets else None
            if not res:
                self.send_error(404, "BMS map not found")
                return
            data, ctype = res
            self._send_bytes(data, ctype, cache="public, max-age=86400")
            return
        super().do_GET()

    def _send_json(self, obj: dict):
        body = json.dumps(obj).encode("utf-8")
        self._send_bytes(body, "application/json; charset=utf-8", cache="no-cache")

    def _send_bytes(self, data: bytes, content_type: str, cache: str = "no-cache"):
        self.send_response(200)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", cache)
        self.end_headers()
        self.wfile.write(data)

    def _serve_file(self, path: Path, content_type: str):
        self._send_bytes(path.read_bytes(), content_type)

    def log_message(self, format, *args):
        pass


def start_http_server(
    web_dir: Path,
    host: str,
    port: int,
    briefing_watcher: BriefingWatcher,
    assets: BmsAssetProvider,
) -> Optional[http.server.ThreadingHTTPServer]:
    if not web_dir.is_dir():
        return None
    ViperPadHTTPHandler.briefing_watcher = briefing_watcher
    ViperPadHTTPHandler.assets = assets
    handler = functools.partial(ViperPadHTTPHandler, directory=str(web_dir))
    server = http.server.ThreadingHTTPServer((host, port), handler)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    return server


def get_lan_ip() -> str:
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("8.8.8.8", 80))
        ip = s.getsockname()[0]
        s.close()
        return ip
    except Exception:
        return "127.0.0.1"


# =============================================================================
# Decoupled 30 FPS RTT Producer Thread + WebSocket Server
# =============================================================================

async def run_bridge(
    args: argparse.Namespace,
    external_stop: Optional[threading.Event] = None,
    status_cb=None,
    log_cb=None,
) -> None:
    def emit_log(msg: str) -> None:
        print(msg)
        if log_cb:
            try:
                log_cb(msg)
            except Exception:
                pass

    if getattr(args, "bms_dir", None):
        set_custom_bms_dir(args.bms_dir)

    clients = set()
    lmfd_override = tuple(int(v) for v in args.lmfd_rect.split(",")) if args.lmfd_rect else None
    rmfd_override = tuple(int(v) for v in args.rmfd_rect.split(",")) if args.rmfd_rect else None
    reader = SharedMemoryReader(
        lmfd_rect_override=lmfd_override,
        rmfd_rect_override=rmfd_override,
        stride_override=args.rtt_stride,
        mfd_res=args.mfd_res,
        jpeg_quality=args.jpeg_quality,
    )
    dispatcher = BmsKeyDispatcher(args.keyfile)
    briefing = BriefingWatcher(args.briefing)
    assets = BmsAssetProvider()

    # Dedicated background thread encodes RTT frames at target FPS (default 30)
    # without ever stalling the asyncio WebSocket event loop!
    latest_rtt_lock = threading.Lock()
    latest_rtt_json: List[Optional[str]] = [None]
    latest_rtt_seq = [0]
    stop_event = external_stop or threading.Event()

    def push_status(running: bool = True) -> None:
        if not status_cb:
            return
        try:
            status_cb({
                "running": running,
                "tablets": len(clients),
                "bmsDir": str(assets.bms_dir) if assets.bms_dir else "",
                "keyfile": str(dispatcher.loaded_path) if dispatcher.loaded_path else "",
                "keyCount": len(dispatcher.key_map),
                "airbases": len(assets.charts_index),
                "stations": len(assets.stations),
                "briefing": str(briefing.path) if briefing.path else "",
                "lanIp": get_lan_ip(),
                "httpPort": args.http_port,
                "wsPort": args.ws_port,
                "demo": bool(args.demo),
            })
        except Exception:
            pass

    def rtt_worker():
        interval = 1.0 / max(1, args.mfd_fps)
        while not stop_event.is_set():
            t0 = time.monotonic()
            if clients:
                msg = build_demo_rtt_frames(t0) if args.demo else reader.read_rtt_frames()
                if msg:
                    encoded = json.dumps(msg)
                    with latest_rtt_lock:
                        latest_rtt_json[0] = encoded
                        latest_rtt_seq[0] += 1
            elapsed = time.monotonic() - t0
            stop_event.wait(max(0.004, interval - elapsed))

    rtt_thread = threading.Thread(target=rtt_worker, daemon=True)
    rtt_thread.start()

    async def ws_handler(websocket, *extra):
        peer = getattr(websocket, "remote_address", ("unknown", 0))
        clients.add(websocket)
        emit_log(f"[WS] Tablet connected: {peer[0]}:{peer[1]} (total: {len(clients)})")
        push_status(True)
        if briefing.last_text:
            try:
                await websocket.send(json.dumps(briefing.payload()))
            except Exception:
                pass
        try:
            async for raw in websocket:
                try:
                    msg = json.loads(raw)
                except json.JSONDecodeError:
                    continue
                msg_type = msg.get("type")
                if msg_type == "ping":
                    await websocket.send(json.dumps({"type": "pong", "ts": msg.get("ts", 0)}))
                elif msg_type == "request_briefing":
                    briefing.refresh(force=True)
                    await websocket.send(json.dumps(briefing.payload()))
                elif msg_type == "callback":
                    cb_name = str(msg.get("name", ""))
                    fallback = msg.get("fallback")
                    repeat = int(msg.get("repeat", 1) or 1)
                    if cb_name:
                        status = dispatcher.dispatch(cb_name, fallback=fallback, repeat=repeat, demo_mode=args.demo)
                        emit_log(f"[CB] {cb_name} -> {status}")
                elif msg_type == "callback_hold":
                    cb_name = str(msg.get("name", ""))
                    action = str(msg.get("action", "up")).lower()
                    if cb_name:
                        if action == "down":
                            status = dispatcher.hold_down(cb_name, demo_mode=args.demo)
                            emit_log(f"[HOLD] {cb_name} DOWN -> {status}")

                            async def _safety_release(name: str):
                                await asyncio.sleep(12.0)
                                if name in dispatcher.active_holds:
                                    dispatcher.hold_up(name, demo_mode=args.demo)
                                    emit_log(f"[HOLD] {name} AUTO-RELEASE (12s safety)")

                            asyncio.create_task(_safety_release(cb_name))
                        else:
                            status = dispatcher.hold_up(cb_name, demo_mode=args.demo)
                            emit_log(f"[HOLD] {cb_name} UP -> {status}")
                elif msg_type == "radio_digit":
                    digit = int(msg.get("digit", -1))
                    sc_map = {1: 0x02, 2: 0x03, 3: 0x04, 4: 0x05, 5: 0x06, 6: 0x07, 7: 0x08, 8: 0x09, 9: 0x0A, 0: 0x0B}
                    sc = sc_map.get(digit)
                    if sc is not None:
                        if args.demo:
                            emit_log(f"[RADIO] digit {digit} -> demo-ok")
                        else:
                            ok = dispatcher.send_raw_scancode(sc, 0)
                            emit_log(f"[RADIO] digit {digit} -> {'sent' if ok else 'failed'}")
                elif msg_type == "radio_macro":
                    direct_cb = msg.get("directCb") or ""
                    menu_cb = msg.get("menuCb") or ""
                    page = max(1, int(msg.get("page", 1) or 1))
                    item = int(msg.get("item", 0) or 0)
                    sc_map = {1: 0x02, 2: 0x03, 3: 0x04, 4: 0x05, 5: 0x06, 6: 0x07, 7: 0x08, 8: 0x09, 9: 0x0A, 0: 0x0B}
                    if direct_cb and direct_cb in dispatcher.key_map:
                        status = dispatcher.dispatch(direct_cb, demo_mode=args.demo)
                        emit_log(f"[RADIO] direct {direct_cb} -> {status}")
                    elif menu_cb:
                        if args.demo:
                            emit_log(f"[RADIO] macro {menu_cb} p{page} -> #{item} (demo-ok)")
                        else:
                            for _ in range(page):
                                dispatcher.dispatch(menu_cb, demo_mode=False)
                                await asyncio.sleep(0.095)
                            if item in sc_map:
                                await asyncio.sleep(0.04)
                                dispatcher.send_raw_scancode(sc_map[item], 0)
                            emit_log(f"[RADIO] macro {menu_cb} p{page} -> #{item} (sent)")
        except Exception:
            pass
        finally:
            dispatcher.release_all_holds()
            clients.discard(websocket)
            emit_log(f"[WS] Tablet disconnected: {peer[0]}:{peer[1]} (total: {len(clients)})")
            push_status(True)

    async def telemetry_loop():
        interval = 1.0 / max(1, args.hz)
        last_briefing_check = 0.0
        while not stop_event.is_set():
            t0 = time.monotonic()
            if clients:
                payload = build_demo_telemetry(t0) if args.demo else reader.read_flight_data()
                if payload:
                    encoded = json.dumps(payload)
                    await asyncio.gather(*(c.send(encoded) for c in list(clients)), return_exceptions=True)

                if t0 - last_briefing_check >= 2.0:
                    last_briefing_check = t0
                    if briefing.refresh():
                        emit_log(f"[BRIEFING] Updated briefing.txt ({briefing.last_updated_iso}) -> pushed to tablet")
                        encoded_br = json.dumps(briefing.payload())
                        await asyncio.gather(*(c.send(encoded_br) for c in list(clients)), return_exceptions=True)
            elapsed = time.monotonic() - t0
            await asyncio.sleep(max(0.008, interval - elapsed))

    async def rtt_dispatch_loop():
        last_sent_seq = 0
        while not stop_event.is_set():
            if clients:
                payload = None
                with latest_rtt_lock:
                    if latest_rtt_seq[0] != last_sent_seq and latest_rtt_json[0]:
                        last_sent_seq = latest_rtt_seq[0]
                        payload = latest_rtt_json[0]
                if payload:
                    await asyncio.gather(*(c.send(payload) for c in list(clients)), return_exceptions=True)
            await asyncio.sleep(0.012)

    http_server = None
    web_dir = get_bundle_dir() / "web"
    if not args.no_http:
        http_server = start_http_server(web_dir, args.host, args.http_port, briefing, assets)

    lan_ip = get_lan_ip()
    emit_log(f"[VIPERPAD] Ready -> http://{lan_ip}:{args.http_port} | WS :{args.ws_port}")
    emit_log(f"[VIPERPAD] BMS: {assets.bms_dir or 'Not detected'} | Keys: {len(dispatcher.key_map)} | Charts: {len(assets.charts_index)} bases")
    push_status(True)

    async with websockets.serve(ws_handler, args.host, args.ws_port, max_size=4 * 1024 * 1024):
        try:
            await asyncio.gather(telemetry_loop(), rtt_dispatch_loop())
        finally:
            stop_event.set()
            dispatcher.release_all_holds()
            if http_server:
                http_server.shutdown()
                http_server.server_close()
            push_status(False)


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="ViperPad 4.37 Falcon BMS 30 FPS Bridge & Tablet Server")
    parser.add_argument("--host", default="0.0.0.0", help="Bind address (default: 0.0.0.0)")
    parser.add_argument("--ws-port", type=int, default=8765, help="WebSocket port (default: 8765)")
    parser.add_argument("--http-port", type=int, default=8080, help="HTTP PWA port (default: 8080)")
    parser.add_argument("--no-http", action="store_true", help="Disable embedded HTTP server")
    parser.add_argument("--bms-dir", default=None, help="Explicit Falcon BMS 4.37/4.38 root directory")
    parser.add_argument("--keyfile", default=None, help="Path to BMS .key file")
    parser.add_argument("--briefing", default=None, help="Path to BMS User\\Briefings\\briefing.txt")
    parser.add_argument("--hz", type=int, default=25, help="Telemetry rate Hz (default: 25)")
    parser.add_argument("--mfd-fps", type=int, default=30, help="MFD & RWR RTT target FPS (default: 30)")
    parser.add_argument("--mfd-res", type=int, default=380, help="MFD JPEG output size px (default: 380)")
    parser.add_argument("--jpeg-quality", type=int, default=70, help="RTT JPEG quality 40-95 (default: 70)")
    parser.add_argument("--lmfd-rect", default=None, help="Override LMFD crop x1,y1,x2,y2")
    parser.add_argument("--rmfd-rect", default=None, help="Override RMFD crop x1,y1,x2,y2")
    parser.add_argument("--rtt-stride", type=int, default=None, help="Override RTT row pitch bytes")
    parser.add_argument("--demo", action="store_true", help="Demo telemetry & 30 FPS RTT stream")
    return parser.parse_args()


if __name__ == "__main__":
    try:
        asyncio.run(run_bridge(parse_args()))
    except KeyboardInterrupt:
        print("\n[VIPERPAD] Bridge stopped cleanly.")
