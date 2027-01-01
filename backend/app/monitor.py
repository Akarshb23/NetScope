"""Single sampler shared by all browser windows. No permanent telemetry logs."""

import logging
import os
import platform
import socket
import threading
import time
from collections import Counter, deque
from pathlib import Path

import psutil

from .network import Connection

GIB = 1024**3
ROOT = Path.home().anchor if os.name != "nt" else os.environ.get("SystemDrive", "C:") + "/"


def processor_name():
    try:
        if os.name == "nt":
            import winreg

            with winreg.OpenKey(
                winreg.HKEY_LOCAL_MACHINE, r"HARDWARE\DESCRIPTION\System\CentralProcessor\0"
            ) as key:
                return winreg.QueryValueEx(key, "ProcessorNameString")[0].strip()
        if platform.system() == "Linux":
            for line in Path("/proc/cpuinfo").read_text().splitlines():
                if line.startswith("model name"):
                    return line.partition(":")[2].strip()
    except OSError:
        pass
    return platform.processor() or platform.machine()


def device_info():
    return {
        "name": socket.gethostname(),
        "os": platform.system() + " " + platform.release(),
        "cpu": processor_name(),
        "arch": platform.machine(),
        "cores": psutil.cpu_count() or 1,
        "ram": round(psutil.virtual_memory().total / GIB, 2),
        "disk": round(psutil.disk_usage(ROOT).total / GIB, 1),
    }


def active_links():
    # Process I/O counters include files. Never present disk I/O as network bytes.
    try:
        return Counter(
            c.pid
            for c in psutil.net_connections(kind="tcp")
            if c.status == psutil.CONN_ESTABLISHED and c.pid is not None
        )
    except (OSError, psutil.Error, NotImplementedError):
        return None


def processes(cores):
    links = active_links()
    rows = []
    for process in psutil.process_iter():
        try:
            if not process.pid:
                continue
            with process.oneshot():
                rows.append(
                    {
                        "name": process.name(),
                        "pid": process.pid,
                        "cpu": round(min(100, process.cpu_percent() / cores), 1),
                        "memory": round(process.memory_info().rss / (1024**2), 1),
                        "network": links[process.pid] if links is not None else None,
                    }
                )
        except (psutil.Error, OSError):
            continue
    return sorted(rows, key=lambda row: (-row["cpu"], -row["memory"]))


class Monitor:
    def __init__(self):
        self.device = device_info()
        self.connection = Connection()
        self.lock = threading.RLock()
        self.stopped = threading.Event()
        self.history = deque(maxlen=901)
        self.events = deque(maxlen=100)
        self.alerts = set()
        self.link = None
        self.rows = []
        self.add_event("start", "Monitoring started")

    def add_event(self, kind, message):
        with self.lock:
            self.events.appendleft(
                {"kind": kind, "message": message, "time": int(time.time() * 1000)}
            )

    def update_events(self, sample, link):
        if self.link is None or (self.link.get("name"), self.link.get("address")) != (
            link.get("name"),
            link.get("address"),
        ):
            if link["connected"]:
                self.add_event("wifi", f"{link['name']} connected")
            else:
                self.add_event("offline", "No active IPv4 interface")
        for key, label, limit in (
            ("cpu", "CPU", 85),
            ("memory", "Memory", 90),
            ("disk", "Disk", 90),
        ):
            if sample[key] >= limit and key not in self.alerts:
                self.alerts.add(key)
                self.add_event("warning", f"High {label} usage · {sample[key]:.0f}%")
            elif key in self.alerts and sample[key] < limit - 8:
                self.alerts.discard(key)
                self.add_event("check", f"{label} usage back to normal")

    def sample(self, refresh_processes=True):
        now = time.monotonic()
        link = self.connection.read(now)
        rows = processes(self.device["cores"]) if refresh_processes else self.rows
        sample = {
            "time": int(time.time() * 1000),
            "cpu": psutil.cpu_percent(),
            "memory": psutil.virtual_memory().percent,
            "disk": psutil.disk_usage(ROOT).percent,
            "network": link["download"],
            "upload": link["upload"],
        }
        with self.lock:
            self.update_events(sample, link)
            self.history.append(sample)
            self.link, self.rows = link, rows

    def snapshot(self):
        with self.lock:
            if not self.history or time.time() * 1000 - self.history[-1]["time"] > 10000:
                return None
            return {
                "device": self.device,
                "link": self.link,
                "current": self.history[-1],
                "history": list(self.history),
                "events": list(self.events),
                "processes": self.rows,
                "processMetric": "connections",
            }

    def collect(self):
        count = 0
        psutil.cpu_percent()
        while not self.stopped.is_set():
            start = time.monotonic()
            try:
                self.sample(refresh_processes=count % 2 == 0)
                count += 1
            except (OSError, psutil.Error):
                logging.getLogger(__name__).exception("Sampler could not read device counters")
            self.stopped.wait(max(0.1, 1 - (time.monotonic() - start)))

    def start(self):
        threading.Thread(target=self.connection.observe, args=(self.stopped,), daemon=True).start()
        threading.Thread(target=self.collect, daemon=True).start()
