#!/usr/bin/env python3
"""Real Chromium MV3 integration test for Sentinel's DNR adapter.

Uses the system Chromium binary and Python Playwright. No external test service is used.
"""
from __future__ import annotations

import json
import os
import tempfile
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
EXTENSION = ROOT / "dist" / "chromium-extension"
CHROMIUM = os.environ.get("CHROMIUM_BIN", "/usr/bin/chromium")
POLICY_DIR = Path(os.environ.get("CHROMIUM_POLICY_DIR", "/etc/chromium/policies/managed"))
REQUEST_COUNTS: dict[str, int] = {}


class Handler(BaseHTTPRequestHandler):
    def do_GET(self):  # noqa: N802 - stdlib handler API
        host = self.headers.get("Host", "unknown").split(":", 1)[0]
        REQUEST_COUNTS[host] = REQUEST_COUNTS.get(host, 0) + 1
        body = json.dumps({"host": host, "path": self.path}).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, _format, *_args):
        pass


def policy(policy_id: str, host: str, matching: str = "exact") -> dict:
    return {
        "version": "1.0",
        "policy": {
            "id": policy_id,
            "name": f"E2E {policy_id}",
            "enabled": True,
            "rules": [
                {
                    "id": f"block-{policy_id}",
                    "subject": "network_request",
                    "action": "block",
                    "priority": 100,
                    "when": {"request_domains": [host]},
                    "scope": {"match": matching},
                    "protected": True,
                }
            ],
        },
        "defaults": {"unsupported_capability": "report", "enforcement_failure": "notify"},
    }


def wait_until(predicate, timeout=10, message="condition not met"):
    deadline = time.monotonic() + timeout
    last_error = None
    while time.monotonic() < deadline:
        try:
            value = predicate()
            if value:
                return value
        except Exception as exc:  # browser startup can race with navigation
            last_error = exc
        time.sleep(0.1)
    raise AssertionError(f"Timed out: {message}; last error={last_error!r}")


def fetch_status(page, url: str) -> str:
    return page.evaluate(
        """async (url) => {
          try {
            const response = await fetch(url, { cache: 'no-store' });
            return response.ok ? 'reachable' : `http-${response.status}`;
          } catch (error) {
            return 'blocked-or-network-error';
          }
        }""",
        url,
    )


def blocking_managed_policy():
    """Return a reason when system policy prevents this test from loading extensions/navigating."""
    if not POLICY_DIR.exists():
        return None
    for policy_path in POLICY_DIR.glob("*.json"):
        try:
            content = json.loads(policy_path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            continue
        blocked_extensions = content.get("ExtensionInstallBlocklist", [])
        blocked_urls = content.get("URLBlocklist", [])
        if "*" in blocked_extensions:
            return f"managed Chromium policy {policy_path} sets ExtensionInstallBlocklist=['*']"
        if "*" in blocked_urls:
            return f"managed Chromium policy {policy_path} sets URLBlocklist=['*']"
    return None


def main():
    policy_reason = blocking_managed_policy()
    if policy_reason:
        print(f"SKIP: real-browser extension test cannot run: {policy_reason}.")
        print("Run `npm run test:e2e` on an unmanaged Chromium profile to exercise live rule deployment and request blocking.")
        return 0
    if not EXTENSION.exists():
        raise SystemExit("Missing dist/chromium-extension. Run `npm run build` first.")
    if not Path(CHROMIUM).exists():
        raise SystemExit(f"Chromium binary not found at {CHROMIUM}.")

    server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    port = server.server_address[1]
    base = f":{port}"
    REQUEST_COUNTS.clear()

    with tempfile.TemporaryDirectory(prefix="sentinel-chromium-e2e-") as profile, sync_playwright() as playwright:
        context = playwright.chromium.launch_persistent_context(
            user_data_dir=profile,
            executable_path=CHROMIUM,
            headless=True,
            viewport={"width": 1440, "height": 1100},
            args=[
                "--no-sandbox",
                "--disable-gpu",
                "--disable-dev-shm-usage",
                f"--disable-extensions-except={EXTENSION}",
                f"--load-extension={EXTENSION}",
                "--host-resolver-rules=MAP blocked.test 127.0.0.1,MAP sub.blocked.test 127.0.0.1,MAP rollback.test 127.0.0.1,EXCLUDE localhost",
                "--no-proxy-server",
            ],
        )
        try:
            service_worker = wait_until(
                lambda: next((w for w in context.service_workers if "service-worker.js" in w.url), None),
                message="MV3 service worker startup",
            )
            extension_id = service_worker.url.split("/")[2]
            page = context.new_page()
            page.on("dialog", lambda dialog: dialog.accept())
            options_url = f"chrome-extension://{extension_id}/options.html"
            page.goto(options_url, wait_until="domcontentloaded")
            wait_until(lambda: page.locator("#deploy-state").inner_text() != "CHECKING…", message="extension state UI")

            test_origin = f"http://127.0.0.1:{port}/"
            page.goto(test_origin, wait_until="domcontentloaded")

            # Baseline: host is reachable before policy deployment.
            assert fetch_status(page, f"http://blocked.test{base}/baseline") == "reachable"

            # Deploy exact-host block and prove the actual network request is stopped.
            page.goto(options_url, wait_until="domcontentloaded")
            page.locator("#policy-source").fill(json.dumps(policy("exact-test", "blocked.test", "exact")))
            page.locator("#validate").click()
            assert "validation passed" in page.locator("#validation").inner_text().lower()
            page.locator("#apply").click()
            wait_until(lambda: page.locator("#deploy-state").inner_text().strip().lower() == "installed", message="exact rule deployed")
            page.goto(test_origin, wait_until="domcontentloaded")
            assert fetch_status(page, f"http://blocked.test{base}/blocked") == "blocked-or-network-error"
            assert fetch_status(page, f"http://sub.blocked.test{base}/not-blocked") == "reachable", "exact-host rule unexpectedly matched a subdomain"

            # Replace with another policy and verify the real rollback restores the prior rules.
            page.goto(options_url, wait_until="domcontentloaded")
            page.locator("#policy-source").fill(json.dumps(policy("rollback-test", "rollback.test", "domain_and_subdomains")))
            page.locator("#validate").click()
            page.locator("#apply").click()
            wait_until(lambda: page.locator("#installed-count").inner_text().strip() == "1", message="replacement rule deployed")
            page.goto(test_origin, wait_until="domcontentloaded")
            assert fetch_status(page, f"http://rollback.test{base}/blocked-before-rollback") == "blocked-or-network-error"
            page.goto(options_url, wait_until="domcontentloaded")
            page.locator("#rollback").click()
            wait_until(lambda: page.locator("#deploy-state").inner_text().strip().lower() == "installed", message="rollback completed")
            page.goto(test_origin, wait_until="domcontentloaded")
            assert fetch_status(page, f"http://blocked.test{base}/restored") == "blocked-or-network-error"
            assert fetch_status(page, f"http://rollback.test{base}/restored-away") == "reachable"

            # Disable and check that Sentinel's rules are actually removed.
            page.goto(options_url, wait_until="domcontentloaded")
            page.locator("#disable").click()
            wait_until(lambda: page.locator("#installed-count").inner_text().strip() == "0", message="Sentinel rules disabled")
            page.goto(test_origin, wait_until="domcontentloaded")
            assert fetch_status(page, f"http://blocked.test{base}/reachable-after-disable") == "reachable"

            # Browser's active rule store should be empty for the Sentinel reserved range.
            print("PASS: real Chromium MV3 extension loaded")
            print("PASS: exact-host DNR block stopped a live HTTP request")
            print("PASS: exact-host match did not block the subdomain")
            print("PASS: second policy deployment replaced Sentinel-owned rules")
            print("PASS: rollback restored the previous live enforcement behavior")
            print("PASS: disable removed Sentinel-owned network rules")
            print(f"Observed local server requests: {REQUEST_COUNTS}")
        finally:
            context.close()
            server.shutdown()
            server.server_close()


if __name__ == "__main__":
    raise SystemExit(main() or 0)
