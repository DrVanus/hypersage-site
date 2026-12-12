#!/usr/bin/env python3
"""Loam launch-day flip: coming-soon -> live, in the safe order.

Usage:
  python3 tools/loam_launch_flip.py --check                # read-only anchor checks
  python3 tools/loam_launch_flip.py --app-id 1234567890    # perform the flip

What it does:
  1. Replace the five notification links and update the visible FAQ, its
     structured equivalent, the descriptions and the launch copy.
  2. Add a store link to Loam's card and update Loam's availability in
     the grid and the two AI examples on the studio homepage.
  3. Refresh the affected sitemaps and Loam's link preview. Render only
     after the page contains store links, then update all preview URLs.
  4. Audit Loam and the studio homepage and list remaining manual steps.

HARD PREFLIGHTS (the flip refuses without them):
  - the App Store URL returns 200 (a dead store link is a rejection)
  - loam-app store.js has PLUS_ENABLED = true (the site must never lead the
    binary on PRICING surfaces; the same release also rewrites the two
    plus-dark flow_drive checks — see loam-app/store/subscriptions.md)
  - loam-api /healthz still serves the limits block (tier-parity stays probed)

Deliberately NOT automated: dollar amounts (the site never prints one —
rowan pattern: 'price and renewal terms are shown in the App Store');
support and legal launch language (review and reword by hand); the fleet
site-contract facts entry (a numbered allowance claim may only ship once
the enforcing constant is live).
"""
from __future__ import annotations

import argparse
import datetime as dt
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LOAM_APP = Path(os.environ.get("STUDIO_PRIMARY_ROOT", "~/Developer/DrVanus")).expanduser() / "loam-app"
MAILTO = "mailto:support@hypersage.ai?subject=Notify%20me%20when%20Loam%20launches"

def store_url(app_id: str) -> str:
    return f"https://apps.apple.com/app/id{app_id}"

# (anchor-that-must-exist-today, replacement-template) — {URL} substituted.
PAGE_EDITS = [
    # nav CTA
    ('<a href="' + MAILTO + '" class="btn-nav">Get notified</a>',
     '<a href="{URL}" target="_blank" rel="noopener" class="btn-nav" aria-label="Download Loam on the App Store (opens in a new tab)">Download</a>'),
    # mobile menu
    ('<a href="' + MAILTO + '">Get notified at launch</a>',
     '<a href="{URL}" target="_blank" rel="noopener" aria-label="Download on the App Store (opens in a new tab)">Download on the App Store <span aria-hidden="true">↗</span></a>'),
    # hero button
    ('''<a href="''' + MAILTO + '''" class="btn-warm">
              <span>Be first to hear</span>
              <span aria-hidden="true">↗</span>
            </a>''',
     '''<a href="{URL}" target="_blank" rel="noopener" class="btn-warm" aria-label="Download Loam on the App Store (opens in a new tab)">
              <span>Download on the App Store</span>
              <span aria-hidden="true">↗</span>
            </a>'''),
    # eyebrow
    ('<span class="eyebrow">Coming to <span style="text-transform:none">iOS</span></span>',
     '<span class="eyebrow">Available now</span>'),
    # Keep the FAQ in sync with its JSON-LD equivalent.
    ('<p>Loam is being prepared for its first App Store release on iPhone. <a href="' + MAILTO + '">Email us</a> for a launch notice.</p>',
     '<p>Download <a href="{URL}" target="_blank" rel="noopener" aria-label="Loam on the App Store (opens in a new tab)">Loam on the App Store</a> for iPhone.</p>'),
    ('Loam is being prepared for its first App Store release on iPhone. Email us for a launch notice.',
     'Download Loam on the App Store for iPhone.'),
    ('Preparing for its first iPhone release.', 'Available on iPhone.'),
    # cta band
    ('''<p class="lede">Be first to hear when Loam reaches the App Store.</p>''',
     '''<p class="lede">Loam is on the App Store for iPhone.</p>'''),
    ('''<a href="''' + MAILTO + '''" class="btn-warm">
          <span>Get notified at launch</span>
          <span aria-hidden="true">↗</span>
        </a>''',
     '''<a href="{URL}" target="_blank" rel="noopener" class="btn-warm" aria-label="Download Loam on the App Store (opens in a new tab)">
          <span>Download on the App Store</span>
          <span aria-hidden="true">↗</span>
        </a>'''),
]

# Each FAQ entry appears once in HTML and once in structured data.
# The descriptions are for search, Open Graph and Twitter.
REPEATED_PAGE_EDITS = [
    ('When can I get it?', 'Where can I get it?', 2),
    ('The upcoming Free plan', 'The Free plan', 2),
    ('Will Loam offer a subscription?', 'Does Loam offer a subscription?', 2),
    ('Optional Loam Plus is planned with monthly or annual billing for the same features. Subscriptions are not yet on sale. The app will show',
     'Optional Loam Plus offers monthly or annual billing for the same features. The app shows', 2),
    ('Coming to iPhone.', 'Available on iPhone.', 3),
]

# Several products share these exact anchors. Only edit them inside Loam.
LOAM_CARD = re.compile(r'<article\b[^>]*\sid="product-loam"[^>]*>.*?</article>', re.S)
CARD_EDITS = [
    ('<span class="status">iOS · Coming soon</span>',
     '<span class="status live">iOS · Available</span>'),
    ('<div class="foot">',
     '<div class="foot">\n'
     '            <a class="app-store" aria-label="Download on the App Store: Loam (opens in a new tab)" href="{URL}" target="_blank" rel="noopener">'
     '<img src="badges/download-on-the-app-store.svg" alt="Download on the App Store" width="132" height="44" loading="lazy"></a>'),
]

# Loam's AI examples show availability independently of the grid.
LOAM_EXAMPLES = [
    re.compile(r'(<span>In Loam</span>\s*<span class="availability">)Coming soon(?=</span>)'),
    re.compile(r'("id":\s*"loam",[^{}]*?"availability":\s*")Coming soon(?=")'),
]

OG_KICKER = ('"kicker": "Notes, tended \\u00b7 Coming to iOS"', '"kicker": "Notes, tended \\u00b7 iOS"')

FACT_SNIPPET = {
    "id": "loam_free_allowance",
    "value": "five companion actions per device per local day",
    "evidence": [
        "loam-app/store.js FREE_DAILY_ACTIONS = 5 (the client meter the paywall interpolates)",
        "loam-api /healthz limits.device_daily_free (server breaker above it)",
    ],
    "surfaces": ["index.html"],
    "forbidden_values": ["ten companion actions a day"],
    "_why": "add ONLY if launch copy names the number; keep the sentence one prose run so the audit's raw-substring check can see it",
}


def preflight(app_id: str | None, strict: bool) -> list[str]:
    problems = []
    idx = (ROOT / "loam/index.html").read_text()
    root_idx = (ROOT / "index.html").read_text()
    og = (ROOT / "tools/build_app_og.py").read_text()

    def expect(where: str, source: str, anchor: str, count: int = 1) -> None:
        found = source.count(anchor)
        if found != count:
            problems.append(f"{where}: expected {count} occurrence(s), found {found}: {anchor[:70]!r}")

    for anchor, _ in PAGE_EDITS:
        expect("loam/index.html", idx, anchor)
    for anchor, _, count in REPEATED_PAGE_EDITS:
        expect("loam/index.html", idx, anchor, count)
    expect("loam/index.html", idx, MAILTO, 5)
    cards = LOAM_CARD.findall(root_idx)
    if len(cards) != 1:
        problems.append(f"index.html: expected one #product-loam card, found {len(cards)}")
    else:
        for anchor, _ in CARD_EDITS:
            expect("#product-loam", cards[0], anchor)
        expect("#product-loam", cards[0], '<article', 1)
        expect("#product-loam", cards[0], 'class="app-store"', 0)
        expect("#product-loam footer", cards[0].partition('<div class="foot">')[2], 'href="loam/"')
    for pattern in LOAM_EXAMPLES:
        if len(pattern.findall(root_idx)) != 1:
            problems.append(f"index.html: expected one Loam example matching {pattern.pattern!r}")
    expect("build_app_og.py", og, OG_KICKER[0])
    if strict and not problems:
        store = LOAM_APP / "store.js"
        if not store.is_file():
            problems.append(f"missing Loam store configuration: {store}")
        elif not re.search(r"^export const PLUS_ENABLED = true\b", store.read_text(), re.M):
            problems.append("loam-app store.js PLUS_ENABLED is not true — the site must not lead the binary on pricing surfaces")
        try:
            with urllib.request.urlopen("https://loam-api.fly.dev/healthz", timeout=10) as r:
                if "limits" not in json.load(r):
                    problems.append("loam-api /healthz lost its limits block")
        except Exception as e:
            problems.append(f"loam-api healthz unreachable: {e}")
        if app_id:
            req = urllib.request.Request(store_url(app_id), method="GET",
                                         headers={"User-Agent": "Mozilla/5.0"})
            try:
                with urllib.request.urlopen(req, timeout=15) as r:
                    if r.status != 200:
                        problems.append(f"store URL returned {r.status}")
            except Exception as e:
                problems.append(f"store URL failed: {e}")
    return problems


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--app-id", help="numeric App Store id (digits only)")
    ap.add_argument("--check", action="store_true", help="verify page anchors only, change nothing")
    args = ap.parse_args()

    if args.check:
        problems = preflight(args.app_id, strict=False)
        for p in problems: print("ANCHOR ROT:", p)
        print("check:", "FAIL" if problems else "ok — every flip anchor exists on today's pages")
        return 1 if problems else 0

    if not args.app_id or not args.app_id.isdigit():
        print("--app-id <digits> is required to flip"); return 2
    problems = preflight(args.app_id, strict=True)
    if problems:
        for p in problems: print("PREFLIGHT FAIL:", p)
        return 1

    url = store_url(args.app_id)
    today = dt.date.today().isoformat()

    page = ROOT / "loam/index.html"
    content = page.read_text()
    for anchor, repl in PAGE_EDITS:
        content = content.replace(anchor, repl.format(URL=url), 1)
    for anchor, repl, count in REPEATED_PAGE_EDITS:
        content = content.replace(anchor, repl, count)

    def flip_card(match: re.Match) -> str:
        card = match.group()
        for anchor, repl in CARD_EDITS:
            card = card.replace(anchor, repl.format(URL=url), 1)
        return card

    home = ROOT / "index.html"
    catalog = LOAM_CARD.sub(flip_card, home.read_text(), count=1)
    for pattern in LOAM_EXAMPLES:
        catalog = pattern.sub(r"\g<1>Live on iOS", catalog, count=1)

    # Render against a copy so missing Playwright or a failed render leaves
    # the pre-launch pages and their anchors intact.
    og = ROOT / "tools/build_app_og.py"
    image = ROOT / "loam/og-image.png"
    previous = image.read_bytes()
    with tempfile.TemporaryDirectory() as tmp:
        stage = Path(tmp)
        shutil.copytree(ROOT / "loam", stage / "loam")
        (stage / "loam/index.html").write_text(content)
        (stage / "tools").mkdir()
        preview = stage / "tools/build_app_og.py"
        preview.write_text(og.read_text().replace(*OG_KICKER))
        for render_args in (["loam"], ["--check", "loam"]):
            if subprocess.run([sys.executable, str(preview), *render_args], cwd=stage).returncode:
                print("Loam preview failed. No site files changed.")
                return 1
        for filename in ("tools/build_app_og.py", "loam/og-image.png", "loam/og-image.inputs.sha256"):
            shutil.copyfile(stage / filename, ROOT / filename)

    home.write_text(catalog)
    page.write_text(content)
    updated = image.read_bytes()
    loam_paths = ["loam/"]
    if updated != previous:
        # A date alone can reuse an earlier preview URL on the same day.
        stamp = today.replace("-", "") + hashlib.sha256(updated).hexdigest()[:8]
        for p in (ROOT / "loam").glob("*.html"):
            s = p.read_text()
            refreshed = re.sub(r"og-image\.png\?v=\w+", f"og-image.png?v={stamp}", s)
            if refreshed != s:
                p.write_text(refreshed)
                if p != page:
                    loam_paths.append(f"loam/{p.name}")

    for filename, paths in [
        ("sitemap-main.xml", [""]),
        ("loam/sitemap.xml", loam_paths),
        ("sitemap.xml", ["sitemap-main.xml", "loam/sitemap.xml"]),
    ]:
        sm = ROOT / filename
        s = sm.read_text()
        for path in paths:
            loc = re.escape(f"<loc>https://hypersage.ai/{path}</loc>")
            s = re.sub(rf"({loc}\s*<lastmod>)[0-9-]+", r"\g<1>" + today, s)
        sm.write_text(s)

    audit = subprocess.run([sys.executable, "tools/audit_sites.py", ".", "loam"], cwd=ROOT)
    print(f"""
FLIPPED to {url}. Still manual, same release:
  - review and update launch and subscription language in privacy.html, terms.html and support.html
  - if launch copy names the free allowance, add this fact to
    fleet/site-contracts/loam.json:\n{json.dumps(FACT_SNIPPET, indent=2)}
  - resolve any audit failures before publishing, then VERIFY the Pages run rebuilt and
    diff the live page against the commit (a green run is not proof)
  - re-scrape the og (bump ?v= done; use a link-preview debugger)
  - fleet tier-parity + store/subscriptions.md same-release checklist""")
    return audit.returncode


if __name__ == "__main__":
    sys.exit(main())
