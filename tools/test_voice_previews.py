"""Check that each updated character plays the same file on both websites."""
from functools import partial
from http.server import ThreadingHTTPServer
import json
from pathlib import Path
import re
import sys
from threading import Thread
from urllib.parse import urljoin

from playwright.sync_api import sync_playwright
from test_quill_voice import Handler, REPO


PROFILES = {
    "wingmate": ("Marcus", "Jade", "Eli", "Ava"),
    "quietoak": ("Sage", "River", "Sol"),
    "nightshelf": ("Ellis",),
    "storyvault": ("Adventurer", "Mystery"),
}


def button(page, app, name):
    if app == "wingmate":
        return page.get_by_role("button", name="Hear " + name, exact=True)
    if app == "quietoak":
        return page.locator(f'.comp-hear[data-companion="{name.lower()}"]')
    if app == "nightshelf":
        return page.locator(f'.voice-option[data-voice="{name.lower()}"]')
    return page.locator(f'button[data-sample="{name}"]')


def check(browser, base, width):
    mobile = width < 1000
    page = browser.new_page(viewport={"width": width, "height": 900},
                            has_touch=mobile, is_mobile=mobile, reduced_motion="reduce")
    page.set_default_timeout(10000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("response", lambda r: errors.append((r.status, r.url)) if r.status >= 400 else None)
    page.on("request", lambda r: errors.append(r.url) if "api.elevenlabs.io" in r.url else None)
    # The product pages create detached Audio elements. Capture the players while
    # keeping the browser's actual fetch, decode, playback and pause behavior.
    page.add_init_script("""
      window.players = new Set();
      const play = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function(...args) {
        if (this.tagName === 'AUDIO') { players.add(this); this.muted = true; }
        return play.apply(this, args);
      };
    """)

    def visit(path):
        page.goto(urljoin(base, path), wait_until="domcontentloaded")
        page.evaluate("document.fonts.ready")
        page.wait_for_function("document.documentElement.scrollWidth <= innerWidth")
        assert page.evaluate("!players.size"), (path, "autoplay")

    def press(locator):
        if mobile:
            locator.tap()
        else:
            locator.press("Enter")

    def playing(v):
        url = urljoin(base, v["src"])
        page.wait_for_function("""([src, rate]) => {
          const active = [...players].filter(p => !p.paused && !p.ended);
          return active.length === 1 && active[0].currentSrc === src &&
            active[0].currentTime > .1 && Math.abs(active[0].playbackRate - rate) < .001;
        }""", arg=[url, v["rate"]])
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), (width, url)

    visit("")
    data = json.loads(page.locator("#voice-data").text_content())
    voices = {(v["group"], v["name"]): v for v in data}
    for app, names in PROFILES.items():
        press(page.locator(f'.app-tab[data-group="{app}"]'))
        for name in names:
            v = voices[app, name]
            assert (Path(REPO) / v["src"]).is_file()
            press(page.locator(f'#voice-options [data-voice="{v["id"]}"]'))
            assert v["transcript"] in page.locator("#transcript").inner_text()
            press(page.locator("#play-toggle"))
            playing(v)
    press(page.locator("#play-toggle"))
    assert page.locator("#voice-audio").evaluate("a=>a.paused")
    for app, names in PROFILES.items():
        visit(app + "/")
        for name in names:
            press(button(page, app, name))
            playing(voices[app, name])
            if app == "nightshelf":
                gain = float(button(page, app, name).get_attribute("data-gain"))
                assert abs(gain - voices[app, name]["volume"]) < .000001
        # Pause or stop the final sample.
        last = button(page, app, names[-1]) if app != "wingmate" else page.locator(".listen[aria-pressed=true]")
        press(last)
        page.wait_for_function("[...players].every(a=>a.paused)")
    assert not errors, errors
    page.close()


if __name__ == "__main__":
    ThreadingHTTPServer.request_queue_size = 128
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(Handler, directory=str(REPO))) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        root = sys.argv[1] if len(sys.argv) > 1 else f"http://127.0.0.1:{server.server_port}/"
        try:
            with sync_playwright() as pw:
                for engine in (pw.webkit, pw.chromium):
                    with engine.launch() as browser:
                        for width in (393, 820, 1440):
                            check(browser, root, width)
                            print("PASS", engine.name, width, "ten voices across five pages", flush=True)
        finally:
            server.shutdown()
