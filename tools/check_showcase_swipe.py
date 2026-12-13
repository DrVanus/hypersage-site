#!/usr/bin/env python3
"""Check the homepage's phone gestures, profile and rotation in Playwright WebKit."""

from playwright.sync_api import sync_playwright

from check_hero_carousel import REPO, serve


def check(page, url):
    page.goto(url, wait_until="domcontentloaded")
    page.evaluate("document.fonts.ready")
    menu = page.locator("#showcase-app")
    profile = page.locator("#showcase-profile")
    count = menu.locator("option").count()
    assert count > 1

    def expect(index):
        page.wait_for_function(
            "i => document.querySelector('.showcase-count').textContent.startsWith(i + ' / ')",
            arg=index + 1, timeout=5000)
        assert menu.input_value() == str(index)

    # Deterministic distances and timestamps test the gesture classifier. Browser
    # scrolling and native gesture recognition still need a separate touch test.
    def drag(dx, dy=2, duration=100, end="end"):
        page.evaluate("""([dx, dy, ms, end]) => {
            const frames = document.querySelector('.showcase-frames');
            function send(type, x, y, time, fingers) {
                const event = new Event('touch' + type, { bubbles: true });
                const touch = { identifier: 3, clientX: x, clientY: y };
                Object.defineProperty(event, 'timeStamp', { value: time });
                event.touches = Array(fingers).fill(touch);
                event.changedTouches = [touch];
                frames.dispatchEvent(event);
            }
            send('start', 160, 100, 10, 1);
            if (end === 'pinch') send('start', 160, 100, 20, 2);
            send(end === 'cancel' ? 'cancel' : 'end', 160 + dx, 100 + dy, 10 + ms, 0);
        }""", [dx, dy, duration, end])

    drag(-36)
    expect(1)
    drag(70, duration=400)
    expect(0)
    drag(-36, duration=400)
    drag(-15)
    drag(-75, 120)
    drag(-90, end="cancel")
    drag(-90, end="pinch")
    drag(96)
    expect(count - 1)
    drag(-96)
    expect(0)

    for width, scale in [(320, 100), (375, 100), (402, 100), (393, 200)]:
        page.set_viewport_size({"width": width, "height": 852})
        page.evaluate("z => document.documentElement.style.fontSize = z + '%'", scale)
        positions = []
        for i in range(count):
            menu.select_option(str(i))
            expect(i)
            positions.append(profile.evaluate("""row => {
                const controls = row.nextElementSibling;
                const box = row.getBoundingClientRect();
                const stage = document.querySelector('.showcase-frames');
                if (box.top < stage.getBoundingClientRect().bottom ||
                    !controls.matches('.showcase-controls') ||
                    box.bottom > controls.getBoundingClientRect().top ||
                    row.scrollWidth > row.clientWidth + 1) throw Error('profile layout');
                return controls.getBoundingClientRect().top + scrollY;
            }"""))
        assert max(positions) - min(positions) < 1, (width, scale, positions)

    page.set_viewport_size({"width": 820, "height": 1180})
    page.locator(".hero-copy #showcase-profile").wait_for()
    assert profile.count() == 1
    expect(count - 1)


if __name__ == "__main__":
    server, port = serve(REPO)
    try:
        with sync_playwright() as pw:
            browser = pw.webkit.launch()
            page = browser.new_page(viewport={"width": 402, "height": 874},
                                    is_mobile=True, has_touch=True, reduced_motion="reduce")
            check(page, f"http://127.0.0.1:{port}/")
            browser.close()
            print("Showcase gestures and profile placement passed")
    finally:
        server.shutdown()
        server.server_close()
