"""Keep the static directory and enhanced product tours in catalog order.

Run with python3 tools/test_homepage_order.py after adding or promoting a product.
"""
from collections import Counter
import json
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
HTML = (ROOT / "index.html").read_text()


def records(name):
    return json.loads(re.search(rf"var {name} = (\[.*?\]);", HTML, re.S)[1])


def options(element):
    menu = re.search(rf'<select [^>]*id="{element}".*?</select>', HTML, re.S)[0]
    return re.findall(r'<option value="([^"]+)">([^<]+)</option>', menu)


class HomepageOrder(unittest.TestCase):
    def setUp(self):
        cards = re.findall(r'<article class="product".*?</article>', HTML, re.S)
        self.ids = [re.search(r'id="product-([^"]+)"', c)[1] for c in cards]
        self.titles = [re.search(r'class="product-title"[^>]*href="([^"]+)"[^>]*>([^<]+)</a>', c).groups()
                       for c in cards]
        self.assertTrue(cards)
        self.assertEqual(len(self.ids), len(set(self.ids)))

    def test_directory(self):
        self.assertEqual(re.findall(r'class="word" href="#product-([^"]+)"', HTML), self.ids)
        live = re.findall(r'<span class="status( live)?">', HTML)
        self.assertEqual(len(live), len(self.ids))
        self.assertEqual(live, sorted(live, reverse=True), "Place available products before previews")

    def test_counts(self):
        counts = Counter(re.findall(r'<article class="product"[^>]*data-category="([^"]+)"', HTML))
        counts["all"] = len(self.ids)
        chips = re.findall(r'class="filter-chip" data-filter="([^"]+)"[^>]*aria-label="[^"]*?, (\d+) [^"]*">'
                           r'[^<]*<span class="filter-total" aria-hidden="true">(\d+)</span>', HTML)
        self.assertCountEqual(chips, [(kind, str(n), str(n)) for kind, n in counts.items()])
        self.assertIn(f'aria-label="App 1 of {len(self.ids)}">1 / {len(self.ids)}</span>', HTML)
        self.assertIn(f'class="engine-counter" aria-hidden="true">01 / {len(records("cases"))}</span>', HTML)

    def test_catalog_assets(self):
        # Sources embedded in the enhanced tours are invisible to HTML link crawlers.
        images = [s["src"] for scene in records("scenes") for s in scene]
        images += [a["companion"]["src"] for a in records("apps") if "companion" in a]
        images += [item[key] for item in records("cases") for key in ("icon", "screen", "portrait") if key in item]
        for src in images:
            self.assertTrue((ROOT / src.split("?")[0]).is_file(), src)

    def test_showcase(self):
        apps, scenes = records("apps"), records("scenes")
        self.assertEqual([(a["href"], a["name"]) for a in apps], self.titles)
        self.assertEqual(options("showcase-app"), [(str(i), a["name"]) for i, a in enumerate(apps)])
        self.assertEqual(len(scenes), len(apps))
        for scene, (url, name) in zip(scenes, self.titles):
            self.assertEqual({(s["href"], s["app"]) for s in scene}, {(url, name)})
        stage = re.search(r'<div class="showcase-stage">.*?<div class="showcase-controls"', HTML, re.S)[0]
        self.assertEqual(re.findall(r'<img src="([^"]+)"', stage), [s["src"] for s in scenes[0]])

    def test_responsive_screens(self):
        # The first two screens must work alone on narrow displays.
        pairs = {"waddleton/": ["ipad", "iphone"], "fleet-app/": ["desktop", "ipad"]}
        scenes = {scene[0]["href"]: scene for scene in records("scenes")}
        for url, scene in scenes.items():
            with self.subTest(url=url):
                self.assertEqual(len(scene), 3)
                self.assertEqual(len({item["src"] for item in scene}), 3)
                self.assertEqual([i for i, item in enumerate(scene) if item.get("wideOnly")],
                                 [2] if url in pairs else [])
                if url in pairs:
                    devices = [item["device"] for item in scene]
                    self.assertEqual(devices[:2], pairs[url])
                    self.assertCountEqual(devices, ["desktop", "ipad", "iphone"])
                    for item in scene:
                        self.assertTrue(item["alt"] and item["name"] and item["caption"])
                        self.assertTrue((Path(__file__).resolve().parents[1] / item["src"]).is_file())

    def test_walkthroughs_and_voices(self):
        cases = records("cases")
        ids = [item["id"] for item in cases]
        self.assertEqual(ids, [key for key in self.ids if key in ids])
        self.assertEqual(re.findall(r'li class="proof-card" data-example="([^"]+)"', HTML), ids)
        self.assertEqual(options("example-product"), [(item["id"], item["name"]) for item in cases])
        self.assertIn(f'class="example-screen" href="{cases[0]["screen"]}"', HTML)
        tabs = re.findall(r'class="app-tab"[^>]*data-group="([^"]+)"', HTML)
        self.assertEqual(tabs, [key for key in self.ids if key in tabs])
        self.assertIn(f'data-selected-app data-app="{tabs[0]}"', HTML)
        self.assertIn(f'data-group="{tabs[0]}" aria-pressed="true"', HTML)


if __name__ == "__main__":
    unittest.main()
