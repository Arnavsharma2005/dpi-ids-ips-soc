"""Regression: every attack in the shipped sample PCAP must raise an alert.

The 2026-11-04 run log showed the HTTP attacks from 10.8.0.4 (/.env, path traversal)
being detected and blocked; a later change silently stopped detecting them.
"""

from __future__ import annotations

import os
import threading
from typing import List

import pytest

from models.alert_model import IDSAlert
from server.server import NetworkSecurityServer, ServerConfig
from tests.generate_sample_pcap import generate_pcap


def _replay(pcap_path: str) -> List[IDSAlert]:
    config = ServerConfig(
        pcap_path=pcap_path,
        pcap_rate="fastest",
        workers=2,
        queue_size=100,
        vpn_subnets=["10.8.0.0/24"],
        enable_dashboard=False,
        log_file=None,
    )
    server = NetworkSecurityServer(config)
    alerts: List[IDSAlert] = []
    lock = threading.Lock()
    previous = server.worker_pool.on_alert_generated

    def _collect(alert, client_ctx):
        with lock:
            alerts.append(alert)
        if previous:
            previous(alert, client_ctx)

    server.worker_pool.on_alert_generated = _collect
    thread = threading.Thread(target=server.start, daemon=True)
    thread.start()
    thread.join(timeout=10.0)
    return alerts


def _describe(alerts: List[IDSAlert]) -> str:
    return "; ".join(f"{a.source_ip}:{a.matched_rule}" for a in alerts) or "<none>"


SHIPPED_PCAP = os.path.join(os.path.dirname(__file__), "..", "sample_vpn_traffic.pcap")


@pytest.mark.parametrize("source", ["generated", "shipped"])
def test_sample_pcap_detects_every_attack(tmp_path, source):
    path = generate_pcap(str(tmp_path / "sample.pcap")) if source == "generated" else SHIPPED_PCAP
    alerts = _replay(path)
    rules = {a.matched_rule for a in alerts}
    summary = _describe(alerts)

    assert "Suspicious DNS Tunneling Query" in rules, summary
    assert "Environment File Exfiltration Attempt" in rules, summary
    assert "Path Traversal Probe" in rules, summary
    sqli = [a for a in alerts if a.source_ip == "10.8.0.4" and "sql" in a.matched_rule.lower()]
    assert sqli, f"SQL injection probe not detected: {summary}"


def test_request_line_with_raw_spaces_in_uri_is_still_parsed():
    """A URI with unencoded spaces must still be parsed, not skipped (signature evasion)."""
    from dpi.http_inspector import HTTPInspector

    meta = HTTPInspector.inspect(b"GET /search?q=test' union select 1,2,3-- HTTP/1.1\r\nHost: t\r\n\r\n")
    assert meta is not None
    assert meta.method == "GET"
    assert "union select" in (meta.raw_uri or meta.uri).lower()
    assert meta.version == "HTTP/1.1"
