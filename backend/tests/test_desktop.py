import socket
import unittest
from pathlib import Path
from urllib.parse import urlsplit

from desktop import running_monitor, verify_service


@unittest.skipUnless((Path(__file__).resolve().parents[2] / "client/dist/index.html").is_file(), "Build frontend first")
class DesktopService(unittest.TestCase):
    def test_bundled_service_closes_with_window(self):
        with running_monitor(0) as url:
            verify_service(url)
            server = urlsplit(url)
        with socket.socket() as client:
            self.assertNotEqual(client.connect_ex((server.hostname, server.port)), 0)

    def test_occupied_port_uses_new_listener(self):
        with socket.socket() as listener:
            listener.bind(("127.0.0.1", 0))
            listener.listen()
            port = listener.getsockname()[1]
            with running_monitor(port) as url:
                self.assertNotEqual(urlsplit(url).port, port)
                verify_service(url)

    def test_window_failure_does_not_leak_service(self):
        with self.assertRaisesRegex(RuntimeError, "window closed"):
            with running_monitor(0) as url:
                server = urlsplit(url)
                raise RuntimeError("window closed")
        with socket.socket() as client:
            self.assertNotEqual(client.connect_ex((server.hostname, server.port)), 0)
