#!/usr/bin/env python3
import http.server, os

DIST = "/root/safeping/web/dist"
PORT = 4173

class SPA(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=DIST, **kw)
    def do_GET(self):
        path = self.translate_path(self.path)
        if not os.path.exists(path) or (os.path.isdir(path) and not os.path.exists(os.path.join(path, 'index.html'))):
            self.path = '/index.html'
        super().do_GET()
    def log_message(self, *a):
        pass

print(f"Serving SPA on http://127.0.0.1:{PORT}")
http.server.HTTPServer(('127.0.0.1', PORT), SPA).serve_forever()
