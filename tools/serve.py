"""Serves the app/ folder on http://localhost:8765 with caching disabled, so edits always show."""
import http.server, os

class NoCache(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

NoCache.extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, ".webmanifest": "application/manifest+json"}

try:
    port = int(os.environ.get("PORT") or 8765)
except ValueError:
    raise SystemExit("PORT must be a number, for example PORT=8780")

os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "app"))
http.server.ThreadingHTTPServer(("127.0.0.1", port), NoCache).serve_forever()
