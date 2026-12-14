#!/usr/bin/env python3
"""Check quiz recovery and tour history with Playwright and the bundled preview server.

Run python3 tools/test_studyden_demo.py, optionally followed by a deployed /studyden/ URL.
"""
import re
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright


def check_session(page, mobile):
    loc = page.locator
    play = loc("#exercise")

    def mode(name):
        loc(f"[data-mode={name}]").click()

    def act(name):
        play.locator(f"[data-do={name}]").click()

    def select(answer):
        act(f"pick{answer}")
        expect(play.locator(".answer")).to_be_visible()

    loc(".hero-actions .btn").click()
    expect(loc(".flash")).to_be_in_viewport(ratio=1)
    expect(loc("[data-do=next]")).to_be_in_viewport(ratio=1)
    if mobile:
        assert loc(".subject").evaluate(
            "el => el.getBoundingClientRect().right + 4 < document.querySelector('.note-toggle').getBoundingClientRect().left"
        )
    for subject in ("psych", "bio", "econ"):
        loc("#classroom").select_option(subject)
        terms = loc("#notes mark").all_text_contents()
        mode("quiz")
        questions = []
        # Miss the first two concepts, then look up the second answer mid-quiz.
        for index, pick in enumerate((1, 2, 1)):
            questions.append(play.locator("h3").inner_text())
            select(pick)
            if index == 0:
                expect(play.locator(".retry p")).to_contain_text(terms[pick], ignore_case=True)
                expect(loc("#notes .source mark")).to_have_text(terms[2])
            if index == 1:
                mode("guide")
                expect(loc(".guide strong").first).to_be_hidden()
                loc(".guide summary").first.click()
                expect(loc(".guide strong").first).to_have_text(terms[2])
                mode("lecture")
                expect(play.locator(".lecture")).to_be_visible()
                act("quiz")
                expect(play.locator("h3")).to_have_text(questions[index])
                expect(play.locator(".retry")).to_be_visible()
            act("next")
        expect(play.locator("h3")).to_have_text("1 of 3 correct")
        expect(play.locator(".result-link")).to_have_attribute("href", "#launch")
        act("cards")
        for term in (2, 0):
            act("flip")
            expect(loc(".flash strong")).to_have_text(terms[term])
            act("next" if term == 2 else "retry")
        # A new question per miss. Repeat only the one still proving difficult.
        for index, pick in enumerate((2, 1)):
            assert play.locator("h3").inner_text() not in questions
            expect(play.locator(".eyebrow")).to_have_text(f"Review {index+1} of 2")
            select(pick)
            act("next")
        expect(play.locator("h3")).to_have_text("1 of 2 correct")
        expect(play.locator(".round-label")).to_contain_text("1 of 3")
        act("cards")
        act("retry")
        expect(play.locator(".eyebrow")).to_have_text("Review 1 of 1")
        select(0)
        act("next")
        expect(play.locator("h3")).to_have_text("1 of 1 correct")
        expect(play.locator(".round-label")).to_contain_text("1 of 3")
        act("quiz")
        expect(play.locator(".eyebrow")).to_have_text("Question 1 of 3")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")



def check_tour(page, url, mobile):
    loc = page.locator

    def selected(name):
        fragment = "#quill" if name == "quill" else "#tour-" + name
        expect(page).to_have_url(url + fragment)
        expect(loc("#select-screen")).to_have_value(name)
        expect(loc(".stop[aria-pressed=true]")).to_have_attribute("data-page", name)
        expect(loc("#screen")).to_have_attribute("src", re.compile(rf"^shots/{name}\.webp\?v=[a-z0-9]+$"))
        loc("#screen").scroll_into_view_if_needed()
        loc("#screen").evaluate("image => image.decode()")

    loc('.essentials [data-show="plan"]').click()
    selected("plan")
    loc('.essentials [data-show="quill"]').click()
    selected("quill")
    page.go_back()
    selected("plan")
    page.reload()
    selected("plan")
    if mobile:
        loc('[data-step="1"]').click()
    else:
        loc('[data-page="today"]').click()
    selected("today")
    page.go_back()
    selected("plan")
    page.go_forward()
    selected("today")


def verify(url):
    with sync_playwright() as pw:
        for engine in (pw.chromium, pw.webkit):
            browser = engine.launch()
            for width, height in ((320, 568), (390, 844), (1280, 850)):
                mobile = width < 741
                page = browser.new_page(viewport={"width": width, "height": height}, has_touch=mobile,
                                        is_mobile=mobile, reduced_motion="reduce")
                page.set_default_timeout(5000)
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.on("request", lambda req: errors.append(req.url)
                        if urlsplit(req.url).netloc not in ("", urlsplit(url).netloc) else None)
                page.goto(url)
                page.evaluate("document.fonts.ready")
                check_session(page, mobile)
                check_tour(page, url, mobile)
                assert not errors, errors
                assert page.evaluate("!localStorage.length && !sessionStorage.length && !document.cookie")
                print("PASS", engine.name, width, "adaptive quiz, guide, resume, tour history", flush=True)
                page.close()
            browser.close()


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


if __name__ == "__main__":
    if len(sys.argv) > 1:
        verify(sys.argv[1])
    else:
        root = Path(__file__).resolve().parents[1]
        with ThreadingHTTPServer(("127.0.0.1", 0), partial(Handler, directory=str(root))) as server:
            Thread(target=server.serve_forever, daemon=True).start()
            try:
                verify(f"http://127.0.0.1:{server.server_port}/studyden/")
            finally:
                server.shutdown()
