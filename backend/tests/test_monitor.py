import http.client
import json
import threading
import unittest
from types import SimpleNamespace
from unittest.mock import patch

from app.actions import dns_lookup, perform
from app.main import Server
from app.monitor import Monitor
from app.network import Connection, default_route


class Samples(unittest.TestCase):
    def setUp(self):
        self.monitor = Monitor()

    def test_history_is_bounded(self):
        self.monitor.sample()
        data = self.monitor.snapshot()
        self.assertEqual(data["current"], data["history"][-1])
        self.assertIn("cpu", data["current"])
        json.dumps(data, allow_nan=False)
        self.monitor.history.extend(range(1000))
        self.assertEqual(len(self.monitor.history), 901)

    def test_resource_events_have_hysteresis(self):
        link = {"connected": False, "name": None}
        self.monitor.link = link
        for cpu in (88, 89, 86, 81, 72):
            self.monitor.update_events({"cpu": cpu, "disk": 20, "memory": 15}, link)
        self.assertEqual([e["kind"] for e in self.monitor.events], ["check", "warning", "start"])

    @patch("app.network.psutil.net_io_counters")
    def test_mbps_deltas_reset_and_adapter_change(self, counters):
        conn = Connection()
        conn.info["name"] = "Wi-Fi"

        def sample(name, received, sent):
            counters.return_value = {name: SimpleNamespace(bytes_recv=received, bytes_sent=sent)}

        sample("Wi-Fi", 0, 0)
        conn.read(1)
        sample("Wi-Fi", 2000000, 1000000)
        last = conn.read(3)
        self.assertEqual((last["download"], last["upload"]), (8, 4))
        sample("Wi-Fi", 4, 0)
        self.assertEqual(conn.read(4)["download"], 0)
        conn.info["name"] = "LAN"
        sample("LAN", 6000000, 0)
        self.assertEqual(conn.read(5)["download"], 0)

    @patch("app.network.OS", "Windows")
    @patch("app.network.run")
    def test_windows_route(self, run):
        run.return_value.stdout = "Active Routes\n 0.0.0.0 0.0.0.0 192.168.2.1 192.168.2.55 40\n 0.0.0.0 0.0.0.0 192.168.1.1 192.168.1.44 15"
        self.assertEqual(default_route(), ("192.168.1.44", "192.168.1.1"))

    def test_domain_validation(self):
        for value in ("http://test", "bad name", "", "a..b", "*", "/etc/hosts", None):
            with self.assertRaises(ValueError):
                dns_lookup(value)
        self.assertTrue(dns_lookup("localhost"))

    @patch("app.actions.run")
    def test_trace_destination_is_fixed(self, run):
        run.return_value = SimpleNamespace(returncode=0, stdout="Done")
        self.assertEqual(perform({"action": "trace", "domain": "ignored"}, self.monitor), "Done")
        self.assertEqual(run.call_args.args[0][-1], "1.1.1.1")

    @patch("app.actions.psutil.net_connections")
    def test_port_view_includes_only_local_listeners(self, connections):
        connections.return_value = [
            SimpleNamespace(status="LISTEN", pid=None, laddr=SimpleNamespace(port=8765)),
            SimpleNamespace(status="ESTABLISHED", pid=None, laddr=SimpleNamespace(port=8000)),
        ]
        output = perform({"action": "ports"}, self.monitor)
        self.assertIn("8765", output)
        self.assertNotIn("8000", output)


class Api(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        monitor = Monitor()
        monitor.sample()
        cls.service = Server(0, monitor)
        cls.thread = threading.Thread(target=cls.service.serve_forever, daemon=True)
        cls.thread.start()

    @classmethod
    def tearDownClass(cls):
        cls.service.shutdown()
        cls.service.server_close()
        cls.thread.join()

    def call(self, path, headers=None, body=None):
        conn = http.client.HTTPConnection(*self.service.server_address, timeout=3)
        try:
            conn.request("POST" if body else "GET", path, body, headers or {})
            response = conn.getresponse()
            return response.status, response.read()
        finally:
            conn.close()

    def test_local_requests(self):
        headers = {"X-NetScope": "1", "Content-Type": "application/json"}
        status, raw = self.call("/api/telemetry", headers)
        self.assertEqual(status, 200)
        self.assertIn("processes", json.loads(raw))
        self.assertEqual(self.call("/api/actions", headers, '{"action":"check"}')[0], 200)
        self.assertEqual(self.call("/api/actions", headers, '{"action":"other"}')[0], 400)

    def test_api_rejects_unrecognized_sources(self):
        for headers in (
            {},
            {"X-NetScope": "1", "Origin": "https://example.com"},
            {"Host": "example.com", "X-NetScope": "1"},
        ):
            self.assertEqual(self.call("/api/telemetry", headers)[0], 403)
        self.assertEqual(self.call("/../package.json")[0], 404)


if __name__ == "__main__":
    unittest.main()
