"""Loopback server for the built UI and one local telemetry sampler."""

import argparse
import json
import logging
import mimetypes
import os
import subprocess
import sys
import threading
import time
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

from .actions import perform
from .monitor import Monitor

# The Windows bundle extracts static files under the PyInstaller app directory.
ROOT = Path(getattr(sys, "_MEIPASS", Path(__file__).resolve().parents[2]))
DIST = ROOT / "client" / "dist"
HOST = "127.0.0.1"


class Server(ThreadingHTTPServer):
    def __init__(self, port, monitor):
        super().__init__((HOST, port), Handler)
        self.monitor = monitor
        self.limits = threading.BoundedSemaphore(3)


class Handler(BaseHTTPRequestHandler):
    def setup(self):
        super().setup()
        self.connection.settimeout(10)

    def log_message(self, fmt, *args):
        pass

    def reply(self, status, payload, mime="application/json"):
        if mime == "application/json":
            payload = json.dumps(payload, ensure_ascii=False, allow_nan=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(payload)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Cross-Origin-Resource-Policy", "same-origin")
        self.send_header(
            "Content-Security-Policy",
            "default-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; "
            "img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; object-src 'none'",
        )
        self.end_headers()
        try:
            self.wfile.write(payload)
        except (BrokenPipeError, ConnectionResetError):
            pass

    def allowed(self, api):
        # The Vite development proxy preserves the browser Host header.
        host = self.headers.get("Host", "")
        ports = {self.server.server_port, 5173, 4173}
        allowed = {f"{name}:{port}" for name in (HOST, "localhost") for port in ports}
        origin = self.headers.get("Origin")
        if (
            host not in allowed
            or (origin and origin != "http://" + host)
            or (api and self.headers.get("X-NetScope") != "1")
        ):
            self.reply(403, {"error": "Only local NetScope requests are allowed."})
            return False
        return True

    def do_GET(self):
        path = urlsplit(self.path).path
        if not self.allowed(path.startswith("/api/")):
            return
        if path == "/api/telemetry":
            data = self.server.monitor.snapshot()
            if data is None:
                return self.reply(503, {"error": "Waiting for device samples."})
            return self.reply(200, data)
        if path == "/":
            path = "/index.html"
        asset = (DIST / path.lstrip("/")).resolve()
        if not asset.is_relative_to(DIST) or not asset.is_file():
            return self.reply(404, {"error": "Resource not found."})
        content_type = {".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml"}.get(
            asset.suffix, mimetypes.guess_type(asset.name)[0] or "application/octet-stream"
        )
        return self.reply(200, asset.read_bytes(), content_type)

    def do_POST(self):
        if not self.allowed(True):
            return
        if self.path != "/api/actions":
            return self.reply(404, {"error": "Action endpoint not found."})
        if not self.server.limits.acquire(blocking=False):
            return self.reply(429, {"error": "Please wait for previous checks to finish."})
        try:
            size = int(self.headers.get("Content-Length", "0"))
            if not 0 < size <= 2048 or self.headers.get_content_type() != "application/json":
                return self.reply(400, {"error": "Provide a small JSON request."})
            data = json.loads(self.rfile.read(size))
            if not isinstance(data, dict):
                raise TypeError("Expected an object.")
            self.reply(200, {"result": perform(data, self.server.monitor)})
        except (ValueError, TypeError) as exc:
            self.reply(400, {"error": str(exc)})
        except subprocess.TimeoutExpired:
            self.reply(504, {"error": "Diagnostic timed out."})
        except (RuntimeError, OSError) as exc:
            self.reply(503, {"error": str(exc)})
        finally:
            self.server.limits.release()


def open_window(url):
    if os.name == "nt":
        for base in ("PROGRAMFILES(X86)", "PROGRAMFILES", "LOCALAPPDATA"):
            edge = (
                Path(os.environ.get(base, "")) / "Microsoft" / "Edge" / "Application" / "msedge.exe"
            )
            if os.environ.get(base) and edge.is_file():
                try:
                    subprocess.Popen([str(edge), "--app=" + url])
                    return
                except OSError:
                    pass
    webbrowser.open(url)


def main():
    parser = argparse.ArgumentParser(description="NetScope local monitor")
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument("--open", action="store_true", help="Launch app window or browser")
    options = parser.parse_args()
    monitor = Monitor()
    try:
        server = Server(options.port, monitor)
    except OSError as exc:
        raise SystemExit(
            f"Cannot start NetScope on port {options.port}. Is it already running? {exc}"
        ) from exc
    with server:
        monitor.start()
        url = f"http://{HOST}:{server.server_port}/"
        print(f"NetScope is running at {url}\nPress Ctrl+C here to stop.", flush=True)
        if options.open:
            if (DIST / "index.html").is_file():
                for _ in range(30):
                    if monitor.snapshot():
                        break
                    time.sleep(0.1)
                open_window(url)
            else:
                logging.getLogger(__name__).warning("Build client first with npm run build.")
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
        finally:
            monitor.stopped.set()


if __name__ == "__main__":
    main()
