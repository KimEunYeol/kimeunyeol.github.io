"""Print the built résumé with Playwright, Chromium, Korean fonts and Poppler."""

import os
import shutil
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]
ORIGIN = "https://kimeunyeol.github.io"


def serve_local_file(route):
    url = urlsplit(route.request.url)
    path = (ROOT / url.path.lstrip("/")).resolve()
    if url.netloc == "kimeunyeol.github.io" and (
        path == ROOT / "resume.html" or path.is_relative_to(ROOT / "assets")
    ) and path.is_file():
        route.fulfill(path=path)
    else:
        route.abort()


def main():
    assets = ROOT / "assets"
    with TemporaryDirectory(dir=assets) as temp:
        pdf = Path(temp) / "resume.pdf"
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(
                executable_path=os.environ.get("CHROME_BIN") or shutil.which("chromium")
            )
            page = browser.new_page(locale="ko-KR")
            page.route("**/*", serve_local_file)
            page.goto(f"{ORIGIN}/resume.html")
            page.emulate_media(media="print")
            page.evaluate("document.fonts.ready")
            page.pdf(path=pdf, format="A4", prefer_css_page_size=True, print_background=True)
            browser.close()

        info = subprocess.check_output(
            ["pdfinfo", str(pdf)], text=True, env={**os.environ, "LC_ALL": "C"}
        )
        fields = dict(line.split(":", 1) for line in info.splitlines() if ":" in line)
        if fields["Pages"].strip() != "1" or "(A4)" not in fields["Page size"]:
            raise ValueError("The résumé must fit on one A4 page. Check the print layout.")
        pdf.replace(assets / "resume.pdf")
        print("Generated assets/resume.pdf (A4, 1 page).")


if __name__ == "__main__":
    main()
