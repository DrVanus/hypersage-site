"""Test the self-hosted StudyDen Plus sample and its interactive transcript."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import re
import sys
from threading import Thread
from urllib.parse import urljoin

from playwright.sync_api import expect, sync_playwright
from check_hero_carousel import REPO

CLIP = 'studyden/audio/20261214/quill-elara-v1.mp3'
QUESTION = ('You meet a new coworker named Sam on Friday. On Monday, you see him '
            'and his name comes to mind. Is that storage or retrieval?')


def check(browser, url, width):
    mobile = width < 1000
    page = browser.new_page(viewport={'width': width, 'height': 850},
                            is_mobile=mobile, has_touch=mobile,
                            reduced_motion='reduce' if mobile else 'no-preference')
    page.set_default_timeout(12000)
    errors, audio_requests = [], []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('request', lambda r: audio_requests.append(r.url)
            if r.url.endswith(('.mp3', '.m4a', '.wav')) or 'elevenlabs.io' in r.url else None)
    page.add_init_script("""
      Object.defineProperty(window, 'speechSynthesis', {
        get() { throw new Error('Unexpected browser speech'); }
      });
    """)
    page.goto(url, wait_until='domcontentloaded')
    loc = page.locator
    hero, play = loc('.spotlight-sample'), loc('#play-toggle')
    player = loc('#voice-audio')
    player.evaluate('a => a.muted = true')
    tab = loc('[data-group=studyden]')
    page.select_option('#showcase-app', label='StudyDen')
    expect(loc('#showcase-profile .spotlight-name')).to_have_text('Quill')
    expect(hero).to_have_accessible_name(re.compile('Play Quill.*Plus voice preview'))
    tab.click()
    expect(loc('[data-current-status]')).to_have_text('StudyDen Plus · Preview')
    expect(loc('#transcript')).to_have_text('“' + QUESTION + '”')
    expect(loc('#voices .timeline')).to_be_visible()
    assert not audio_requests
    assert not player.get_attribute('src')

    def start():
        expect(play).to_have_attribute('data-state', 'playing')
        page.wait_for_function("document.getElementById('progress').value > 0")
        assert player.evaluate("a => !a.paused && a.duration > 7 && a.duration < 9")
        assert player.evaluate('a => a.currentSrc') == urljoin(url, CLIP)

    if mobile:
        play.tap()
    else:
        play.press('Enter')
    start()
    expect(hero).to_have_attribute('data-icon', 'pause')
    play.press('Space')
    expect(play).to_have_attribute('data-state', 'paused')
    assert player.evaluate('a => a.paused')
    hero.click()
    start()
    loc('[data-answer=storage]').click()
    expect(loc('.quiz-feedback')).to_contain_text('Storage kept')
    assert player.evaluate('a => a.paused && a.currentTime === 0')
    loc('[data-answer=retrieval]').click()
    expect(loc('.quiz-feedback')).to_contain_text('Exactly')
    expect(loc('[data-answer=storage]')).to_have_attribute('aria-pressed', 'false')
    expect(loc('[data-answer=retrieval]')).to_have_attribute('aria-pressed', 'true')
    hero.click()
    start()
    page.select_option('#showcase-app', label='Alder')
    expect(play).to_have_attribute('data-state', 'paused')
    play.click()
    start()
    loc('[data-group=nightshelf]').click()
    expect(loc('#voice-quiz')).to_be_hidden()
    assert player.evaluate('a => a.paused')
    tab.click()
    expect(loc('.quiz-feedback')).to_be_empty()
    play.click()
    start()
    page.evaluate("window.dispatchEvent(new Event('pagehide'))")
    expect(play).to_have_attribute('data-state', 'paused')
    assert audio_requests and set(audio_requests) == {urljoin(url, CLIP)}, audio_requests
    assert not errors, errors
    page.close()


def check_fallbacks(browser, url):
    page = browser.new_page(reduced_motion='reduce')
    page.set_default_timeout(16000)
    page.route('**/' + CLIP, lambda r: r.fulfill(status=404))
    page.goto(urljoin(url, '?voice=quill#voice-preview'))
    play, player = page.locator('#play-toggle'), page.locator('#voice-audio')
    expect(page.locator('#voice-quiz')).to_be_visible()
    assert not player.get_attribute('src')
    player.evaluate('a => a.muted = true')
    play.click()
    expect(play).to_have_attribute('data-state', 'error')
    page.locator('[data-answer=storage]').click()
    expect(page.locator('.quiz-feedback')).to_contain_text('retrieval')
    page.unroute('**/' + CLIP)
    play.click()
    expect(play).to_have_attribute('data-state', 'ended', timeout=16000)
    assert player.evaluate('a => a.ended')
    play.click()
    expect(play).to_have_attribute('data-state', 'playing')
    assert player.evaluate('a => a.currentTime < 2')
    page.close()

    page = browser.new_page(java_script_enabled=False)
    page.goto(url)
    link = page.locator('.voice-fallback a[href="' + CLIP + '"]')
    expect(link).to_be_visible()
    expect(link.locator('..')).to_contain_text(QUESTION)
    page.close()


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def copyfile(self, *args):
        try:
            super().copyfile(*args)
        except (BrokenPipeError, ConnectionResetError):
            pass  # Switching samples can cancel an in-flight download.


if __name__ == '__main__':
    ThreadingHTTPServer.request_queue_size = 128
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Handler, directory=str(REPO)))
    port = server.server_port
    Thread(target=server.serve_forever, daemon=True).start()
    try:
        url = sys.argv[1] if len(sys.argv) > 1 else f'http://127.0.0.1:{port}/'
        with sync_playwright() as pw:
            for engine in (pw.webkit, pw.chromium):
                with engine.launch() as browser:
                    for width in (393, 820, 1440):
                        check(browser, url, width)
                        print('PASS', engine.name, width, 'quiz and audio controls', flush=True)
                    check_fallbacks(browser, url)
                    print('PASS', engine.name, 'retry, completion, replay and no JS', flush=True)
    finally:
        server.shutdown()
        server.server_close()
