"""Native Windows shell for NetScope. The window owns the local service."""
import ctypes
import http.client
import json
import os
import sys
import threading
import time
import traceback
from contextlib import contextmanager
from pathlib import Path


def profile():
    return Path(os.environ.get("LOCALAPPDATA", Path.home())) / "NetScope"


@contextmanager
def running_monitor(port=8765):
    from app.main import DIST, HOST, Server
    from app.monitor import Monitor

    if not (DIST / "index.html").is_file():
        raise RuntimeError("The bundled dashboard is missing. Rebuild the frontend first.")
    monitor = Monitor()
    try:
        server = Server(port, monitor)
    except OSError:
        # Never connect to another application's listener if the normal port is busy.
        server = Server(0, monitor)
    with server:
        worker = threading.Thread(
            target=server.serve_forever, kwargs={"poll_interval": 0.12}, daemon=True
        )
        worker.start()
        try:
            monitor.start()
            for _ in range(40):
                if monitor.snapshot():
                    break
                time.sleep(0.05)
            yield f"http://{HOST}:{server.server_port}/"
        finally:
            monitor.stopped.set()
            server.shutdown()
            worker.join(timeout=2)


def verify_service(url):
    """Exercise the extracted dashboard and local API without sending any telemetry."""
    from urllib.parse import urlsplit

    base = urlsplit(url)
    with_service = http.client.HTTPConnection(base.hostname, base.port, timeout=5)
    try:
        with_service.request("GET", "/")
        page = with_service.getresponse()
        if page.status != 200 or b"NetScope" not in page.read():
            raise RuntimeError("Dashboard assets could not be loaded.")
        with_service.request("GET", "/api/telemetry", headers={"X-NetScope": "1"})
        response = with_service.getresponse()
        if response.status != 200 or "current" not in json.loads(response.read()):
            raise RuntimeError("No live snapshot from the sampler.")
    finally:
        with_service.close()


def main():
    if sys.platform != "win32":
        raise RuntimeError("For Linux and macOS, run start-netscope.sh.")
    # The application ID lets Windows group the taskbar icon correctly.
    ctypes.windll.shell32.SetCurrentProcessExplicitAppUserModelID("NetScope.Desktop")
    import webview
    from webview.platforms import winforms

    if winforms.renderer != "edgechromium":
        raise RuntimeError("Microsoft Edge WebView2 Runtime is required.")

    webview.settings["ALLOW_DOWNLOADS"] = True
    webview.settings["ALLOW_FILE_URLS"] = False
    with running_monitor() as url:
        if "--self-test" in sys.argv:
            verify_service(url)
            return
        webview.create_window(
            "NetScope", url, width=1360, height=860, min_size=(800, 580),
            maximized=True, background_color="#030303", text_select=True,
        )
        webview.start(
            gui="edgechromium", debug=False, private_mode=False,
            storage_path=str(profile() / "WebView2"),
        )


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        log = profile() / "startup-error.txt"
        details = ""
        try:
            log.parent.mkdir(parents=True, exist_ok=True)
            log.write_text(traceback.format_exc(), encoding="utf-8")
            details = f"\n\nDetails saved to {log}"
        except OSError:
            pass
        if sys.platform == "win32" and "--self-test" not in sys.argv:
            ctypes.windll.user32.MessageBoxW(
                None,
                f"{exc}\n\nCheck that Microsoft Edge WebView2 Runtime and .NET Framework "
                f"4.8 are installed.{details}",
                "NetScope could not start", 0x10,
            )
        raise SystemExit(1)
