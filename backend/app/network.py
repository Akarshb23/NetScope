"""Read the local route, interface counters, and optional gateway ping results."""

import ipaddress
import platform
import re
import shutil
import socket
import subprocess
import threading
from collections import deque
from pathlib import Path

import psutil

OS = platform.system()


def run(args, timeout):
    command = shutil.which(args[0])
    if not command:
        raise RuntimeError(f"{args[0]} is unavailable on this device.")
    return subprocess.run(
        [command, *args[1:]],
        capture_output=True,
        timeout=timeout,
        encoding="utf-8",
        errors="replace",
        check=False,
        creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
    )


def default_route():
    """Return an adapter name or local IPv4, and the next hop if available."""
    if OS == "Windows":
        rows = run(["route", "print", "-4"], 4).stdout.splitlines()
        choices = [r.split() for r in rows if r.split()[:2] == ["0.0.0.0", "0.0.0.0"]]
        if choices:
            entry = min(choices, key=lambda r: int(r[-1]))
            return entry[-2], entry[2]
    elif OS == "Linux":
        rows = Path("/proc/net/route").read_text().splitlines()[1:]
        choices = [
            r.split() for r in rows if r.split()[1] == "00000000" and int(r.split()[3], 16) & 1
        ]
        if choices:
            entry = min(choices, key=lambda r: int(r[6]))
            return entry[0], socket.inet_ntoa(bytes.fromhex(entry[2])[::-1])
    elif OS == "Darwin":
        output = run(["route", "-n", "get", "default"], 4).stdout
        fields = dict(re.findall(r"(interface|gateway):\s+(\S+)", output))
        return fields.get("interface"), fields.get("gateway")
    return None, None


def find_adapter():
    try:
        target, gateway = default_route()
    except (OSError, ValueError, IndexError, RuntimeError, subprocess.TimeoutExpired):
        target, gateway = None, None
    try:
        if not gateway or ipaddress.IPv4Address(gateway).is_unspecified:
            gateway = None
    except ValueError:
        gateway = None
    addresses = psutil.net_if_addrs()
    stats = psutil.net_if_stats()
    candidates = []
    for name, entries in addresses.items():
        if name not in stats or not stats[name].isup:
            continue
        for a in entries:
            if a.family == socket.AF_INET and not ipaddress.ip_address(a.address).is_loopback:
                if target in (a.address, name):
                    return name, a.address, gateway
                candidates.append((name, a.address, None))
    return candidates[0] if candidates else (None, None, None)


def ping_gateway(gateway):
    if not gateway or not shutil.which("ping"):
        return None
    args = ["ping", "-n", "1", "-w", "1500"] if OS == "Windows" else ["ping", "-n", "-c", "1"]
    response = run([*args, gateway], 3)
    if response.returncode != 0:
        return False if response.returncode == 1 else None
    match = re.search(r"[=<]\s*(\d+(?:[.,]\d+)?)\s*ms", response.stdout, re.IGNORECASE)
    return float(match[1].replace(",", ".")) if match else None


class Connection:
    def __init__(self):
        self.info = {
            "name": None,
            "address": None,
            "gateway": None,
            "connected": False,
            "latency": None,
            "loss": None,
        }
        self.probes = deque(maxlen=20)
        self.previous = None
        self.lock = threading.Lock()

    def observe(self, stopped):
        while not stopped.is_set():
            try:
                name, address, gateway = find_adapter()
                with self.lock:
                    if (name, address, gateway) != tuple(
                        self.info.get(k) for k in ("name", "address", "gateway")
                    ):
                        self.probes.clear()
                        self.info.update(latency=None, loss=None)
                    self.info.update(
                        name=name, address=address, gateway=gateway, connected=bool(name)
                    )
                latency = ping_gateway(gateway)
                if latency is not None:
                    self.probes.append(latency)
                success = [value for value in self.probes if value is not False]
                with self.lock:
                    self.info.update(
                        latency=round(sum(success) / len(success), 1) if success else None,
                        loss=round(100 * (1 - len(success) / len(self.probes)), 1)
                        if self.probes
                        else None,
                    )
            except (OSError, subprocess.TimeoutExpired, psutil.Error, RuntimeError):
                pass
            stopped.wait(5)

    def read(self, now):
        with self.lock:
            result = dict(self.info)
        name = result.get("name")
        download = upload = 0.0
        try:
            counters = psutil.net_io_counters(pernic=True).get(name)
        except (OSError, psutil.Error):
            counters = None
        if counters and self.previous and self.previous[0] == name:
            _, old, last_time = self.previous
            multiplier = 8 / (1_000_000 * max(0.001, now - last_time))
            download = max(0, counters.bytes_recv - old.bytes_recv) * multiplier
            upload = max(0, counters.bytes_sent - old.bytes_sent) * multiplier
        self.previous = (name, counters, now) if counters else None
        return {
            **result,
            "connected": bool(name),
            "download": round(download, 3),
            "upload": round(upload, 3),
        }
