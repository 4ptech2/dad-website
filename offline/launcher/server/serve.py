# MyApp offline: the same tiny server, for computers with Python instead of Node.js.
import functools, http.server, os, socketserver, sys, threading, webbrowser

PORT = 5190
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'app')

class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
        '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon',
        '.json': 'application/json', '.wasm': 'application/wasm', '.woff': 'font/woff', '.woff2': 'font/woff2', '.map': 'application/json',
        '.avif': 'image/avif', '.webp': 'image/webp', '.mp4': 'video/mp4', '.vtt': 'text/vtt; charset=utf-8', '.txt': 'text/plain; charset=utf-8',
    }
    def log_message(self, *args):
        pass
    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()

# Mac and Linux keep a just-closed port reserved for a while, so allow re-using it. Not on Windows,
# where that would let two copies share the port without noticing.
socketserver.TCPServer.allow_reuse_address = os.name != 'nt'
# Browsers open connections before they need them. With only one at a time, a silent one would hold up the page.
socketserver.ThreadingTCPServer.daemon_threads = True
try:
    server = socketserver.ThreadingTCPServer(('127.0.0.1', PORT), functools.partial(Handler, directory=ROOT))
except OSError:
    print(f'\nPort {PORT} is busy. MyApp may already be running: open http://localhost:{PORT}/ in your browser.\n')
    sys.exit(1)
url = f'http://localhost:{PORT}/'
print(f'\nMyApp is running at {url}\nKeep this window open while you use it. Close it (or press Ctrl+C) to stop.\n')
threading.Timer(0.5, lambda: webbrowser.open(url)).start()
try:
    server.serve_forever()
except KeyboardInterrupt:
    pass
