"""Tiefsee Terminal - lokaler Server (nur Python-Standardbibliothek).

Startet einen Webserver auf http://localhost:8787, liefert index.html aus und
leitet Anfragen an die oeffentlichen Daten-APIs weiter (DexScreener, RugCheck,
pump.fun). Das umgeht CORS im Browser. Es werden KEINE Keys, Wallets oder
echten Orders verwendet - reiner Lesezugriff auf oeffentliche Marktdaten.
"""
import http.server, json, os, socketserver, sys, time, urllib.parse, urllib.request, webbrowser, threading

PORT = int(os.environ.get("PORT", "8787"))
ROOT = os.path.dirname(os.path.abspath(__file__))
ALLOWED = {"api.dexscreener.com", "api.rugcheck.xyz", "api.geckoterminal.com", "frontend-api-v3.pump.fun"}
CACHE, CACHE_TTL = {}, 4.0  # kurze Cache-Zeit schont die Rate-Limits
LOCK = threading.Lock()

class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=ROOT, **kw)

    def log_message(self, fmt, *args):
        if "/proxy" not in (args[0] if args else ""):
            sys.stderr.write("[web] " + (fmt % args) + "\n")

    def do_GET(self):
        if self.path.startswith("/proxy?"):
            return self.proxy()
        if self.path == "/health":
            return self.send_json(200, {"ok": True, "proxy": True})
        return super().do_GET()

    def send_json(self, code, obj, raw=None):
        body = raw if raw is not None else json.dumps(obj).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def proxy(self):
        q = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query)
        url = (q.get("url") or [""])[0]
        host = urllib.parse.urlparse(url).hostname or ""
        if not url.startswith("https://") or host not in ALLOWED:
            return self.send_json(400, {"error": "host not allowed"})
        now = time.time()
        with LOCK:
            hit = CACHE.get(url)
        if hit and now - hit[0] < CACHE_TTL:
            return self.send_json(hit[1], None, hit[2])
        req = urllib.request.Request(url, headers={
            "User-Agent": "Mozilla/5.0 (paper-trading research tool)",
            "Accept": "application/json",
            "Origin": "https://pump.fun" if "pump.fun" in host else "http://localhost",
        })
        try:
            with urllib.request.urlopen(req, timeout=12) as r:
                code, data = r.status, r.read()
        except urllib.error.HTTPError as e:
            code, data = e.code, e.read() or b"{}"
        except Exception as e:  # Netzwerkfehler
            code, data = 502, json.dumps({"error": str(e)}).encode()
        with LOCK:
            CACHE[url] = (now, code, data)
            if len(CACHE) > 500:
                CACHE.clear()
        self.send_json(code, None, data)

class Server(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    allow_reuse_address = True

if __name__ == "__main__":
    with Server(("127.0.0.1", PORT), Handler) as httpd:
        url = f"http://localhost:{PORT}/index.html"
        print(f"Tiefsee Terminal laeuft: {url}  (Beenden mit Strg+C)")
        threading.Timer(1.0, lambda: webbrowser.open(url)).start()
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            pass
