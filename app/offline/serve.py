"""Serves temakart from this folder to this computer only.

Run it with Python 3 (no packages needed):  python3 serve.py
Then open the address it prints in a web browser on the same computer.

It listens on 127.0.0.1, so no other computer can reach it. It only reads
the files in the app folder next to it; it never writes, uploads or logs
your interview files, which the browser reads from your disk by itself.
Stop it with Ctrl+C or by closing its window.
"""
import functools
import http.server
import os
import socketserver
import sys
import webbrowser

HERE = os.path.dirname(os.path.abspath(__file__))
APP = os.path.join(HERE, "app")
HOST = "127.0.0.1"
FIRST_PORT = 8765

# Older Pythons do not know every type the app uses; browsers refuse
# JavaScript modules and WebAssembly served with the wrong type.
TYPES = {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".mjs": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".json": "application/json",
    ".webmanifest": "application/manifest+json",
    ".wasm": "application/wasm",
    ".woff2": "font/woff2",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".ico": "image/x-icon",
    ".csv": "text/csv; charset=utf-8",
    ".txt": "text/plain; charset=utf-8",
    ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
}


class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, **TYPES}

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        # These two let the embedding model use several processor cores.
        self.send_header("Cross-Origin-Opener-Policy", "same-origin")
        self.send_header("Cross-Origin-Embedder-Policy", "require-corp")
        super().end_headers()

    def log_message(self, *args):
        pass  # keep the window clean; nothing is written to disk either


def main():
    if not os.path.isfile(os.path.join(APP, "index.html")):
        sys.exit("The app folder is missing. Unpack the whole zip and run serve.py from inside it.")
    handler = functools.partial(Handler, directory=APP)
    socketserver.TCPServer.allow_reuse_address = True
    for port in range(FIRST_PORT, FIRST_PORT + 20):
        try:
            server = socketserver.ThreadingTCPServer((HOST, port), handler)
            break
        except OSError:
            continue
    else:
        sys.exit("No free port found between %d and %d." % (FIRST_PORT, FIRST_PORT + 19))
    address = "http://%s:%d/" % (HOST, port)
    print("temakart is running at " + address)
    print("Open that address in a web browser on this computer. Press Ctrl+C to stop.")
    if "--no-browser" not in sys.argv:
        try:
            webbrowser.open(address)
        except Exception:
            pass
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopped.")


if __name__ == "__main__":
    main()
