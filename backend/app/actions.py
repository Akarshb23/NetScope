"""Read-only diagnostics. No remote port probing or shell command input."""

import re
import socket

import psutil

from .network import OS, run


def local_ports():
    owners = {}
    rows = set()
    try:
        for entry in psutil.net_connections(kind="tcp"):
            if entry.status != psutil.CONN_LISTEN:
                continue
            if entry.pid not in owners:
                try:
                    owners[entry.pid] = psutil.Process(entry.pid).name() if entry.pid else "Unknown"
                except psutil.Error:
                    owners[entry.pid] = "Unavailable"
            rows.add((entry.laddr.port, owners[entry.pid], entry.pid or 0))
    except (psutil.Error, PermissionError, NotImplementedError) as exc:
        raise RuntimeError(
            "The operating system restricted access to local TCP listeners."
        ) from exc
    lines = [f"{port:<6}  {owner}  (PID {pid or '—'})" for port, owner, pid in sorted(rows)]
    return "\n".join(lines) if lines else "No visible TCP listeners."


def dns_lookup(domain):
    if not isinstance(domain, str) or len(domain) > 253:
        raise ValueError("Enter a valid hostname.")
    name = domain.rstrip(".").encode("idna").decode("ascii")
    if not all(
        re.fullmatch(r"[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?", item)
        for item in name.split(".")
    ):
        raise ValueError("Enter a hostname such as example.com, without a URL or path.")
    try:
        answers = socket.getaddrinfo(name, None, type=socket.SOCK_STREAM)
    except socket.gaierror as exc:
        raise RuntimeError("The system resolver found no address for this hostname.") from exc
    return "\n".join(dict.fromkeys(answer[4][0] for answer in answers))


def route_trace():
    args = (
        ["tracert", "-d", "-h", "12", "-w", "500"]
        if OS == "Windows"
        else ["traceroute", "-n", "-m", "12", "-q", "1", "-w", "1"]
    )
    result = run([*args, "1.1.1.1"], 25)
    if result.returncode:
        raise RuntimeError("Route trace failed. Check connectivity and local permissions.")
    return result.stdout.strip() or "No hop information returned."


def check(monitor):
    snap = monitor.snapshot()
    if not snap:
        raise RuntimeError("The first sample is not ready yet.")
    current = snap["current"]
    lines = []
    warnings = 0
    for field, limit in (("cpu", 85), ("memory", 90), ("disk", 90)):
        value = current[field]
        high = value >= limit
        warnings += high
        lines.append(f"{field.upper():<8} {value:5.1f}%   {'High' if high else 'Normal'}")
    link = snap["link"]
    lines.append("Network   " + (link.get("name") or "No active IPv4 interface"))
    warnings += not link["connected"]
    message = "System check passed" if not warnings else f"System check · {warnings} flagged"
    monitor.add_event("warning" if warnings else "check", message)
    return message + "\n\n" + "\n".join(lines)


def perform(data, monitor):
    action = data.get("action")
    if action == "check":
        return check(monitor)
    if action == "dns":
        result = dns_lookup(data.get("domain"))
        message = "DNS lookup completed"
    elif action == "ports":
        result = local_ports()
        message = "Local ports reviewed"
    elif action == "trace":
        result = route_trace()
        message = "Route trace completed"
    else:
        raise ValueError("Unknown diagnostic.")
    monitor.add_event("check", message)
    return result
