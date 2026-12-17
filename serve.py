"""Serve the Pages root, viewer and avatar without exposing Git or build files."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent


class Site(SimpleHTTPRequestHandler):
    def translate_path(self, path):
        target = Path(super().translate_path(path)).resolve()
        if target == ROOT:
            return str(ROOT / "index.html")
        if target in (ROOT / "index.html", ROOT / "404.html"):
            return str(target)
        if ROOT / "docs" in target.parents or ROOT / "live" in target.parents:
            return str(target)
        if target in (ROOT / "docs", ROOT / "live"):
            return str(target)
        return str(ROOT / ".missing-page")

    def list_directory(self, path):
        self.send_error(404)


if __name__ == "__main__":
    with ThreadingHTTPServer(("0.0.0.0", 3000), Site) as server:
        server.serve_forever()
