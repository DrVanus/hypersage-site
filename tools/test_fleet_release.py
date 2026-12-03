#!/usr/bin/env python3
"""Regression checks for incomplete static Fleet release updates.

    python3 -m unittest discover -s tools -p 'test_fleet_release.py'
"""

import hashlib
import json
import plistlib
import tempfile
import unittest
import zipfile
from pathlib import Path

from check_fleet_release import check_release


class FleetReleaseTests(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.addCleanup(self.directory.cleanup)
        self.root = Path(self.directory.name)
        self.product = self.root / "fleet-app/index.html"
        self.support = self.root / "fleet/support.html"
        self.sums = self.root / "fleet/downloads/SHA256SUMS.txt"
        self.product.parent.mkdir(parents=True)
        self.sums.parent.mkdir(parents=True)
        self.name = "Fleet-1.3-8-arm64.zip"
        self.url = "https://hypersage.ai/fleet/downloads/" + self.name
        self.archive = self.sums.parent / self.name
        with zipfile.ZipFile(self.archive, "w") as archive:
            archive.writestr("Fleet.app/Contents/Info.plist", plistlib.dumps({
                "CFBundleIdentifier": "ai.hypersage.fleet.mac",
                "CFBundleShortVersionString": "1.3",
                "CFBundleVersion": "8",
                "LSMinimumSystemVersion": "14.0",
            }))
        checksum = hashlib.sha256(self.archive.read_bytes()).hexdigest()
        app = {"@type": "SoftwareApplication", "name": "Fleet", "downloadUrl": self.url,
               "softwareVersion": "1.3", "operatingSystem": "macOS 14 or later on Apple silicon"}
        link = '<a href="%s" download="%s">Download Fleet 1.3 for Mac</a>' % (self.url, self.name)
        self.product.write_text('''<script type="application/ld+json">%s</script>
            <p>Fleet 1.3 for Mac</p>%s<p>macOS 14 or later</p>
            <p>Version 1.3 (8)</p><p>ZIP · %.1f MB</p>
            <p>SHA-256 of %s: <code>%s</code></p>''' %
            (json.dumps({"@graph": [app]}), link + link, self.archive.stat().st_size / 1_000_000,
             self.name, checksum), encoding="utf-8")
        self.support.write_text(link + '<p>macOS 14 or later</p><p>Fleet 1.3 (build 8)</p>', encoding="utf-8")
        self.sums.write_text(checksum + "  " + self.name + "\n", encoding="utf-8")

    def replace(self, path, old, new, count=-1):
        source = path.read_text(encoding="utf-8")
        self.assertIn(old, source)
        path.write_text(source.replace(old, new, count), encoding="utf-8")

    def assertFailure(self, fragment):
        self.assertTrue(any(fragment in error for error in check_release(self.root)),
                        check_release(self.root))

    def test_current_release_passes_with_old_checksums_retained(self):
        with self.sums.open("a") as out:
            out.write("0" * 64 + "  Fleet-1.3-3-arm64.zip\n")
        self.assertEqual(check_release(self.root), [])

    def test_root_relative_downloads_pass(self):
        for page in (self.product, self.support):
            self.replace(page, 'href="https://hypersage.ai/', 'href="/')
        self.assertEqual(check_release(self.root), [])

    def test_stale_hero_target_fails_even_when_other_cta_is_current(self):
        self.replace(self.product, 'href="' + self.url, 'href="' + self.url.replace('-8-', '-7-'), 1)
        self.assertFailure("stale/different download link")

    def test_stale_download_filename_fails(self):
        self.replace(self.product, 'download="' + self.name, 'download="Fleet-1.3-7-arm64.zip', 1)
        self.assertFailure("download attribute")

    def test_stale_structured_data_fails(self):
        self.replace(self.product, '"downloadUrl": "' + self.url,
                     '"downloadUrl": "' + self.url.replace('-8-', '-7-'))
        self.assertFailure("JSON-LD downloadUrl")

    def test_stale_support_build_fails(self):
        self.replace(self.support, 'Fleet 1.3 (build 8)', 'Fleet 1.3 (build 7)')
        self.assertFailure("visible Fleet build")

    def test_stale_visible_version_build_size_and_checksum_fail(self):
        for old, new, error in (("Fleet 1.3 for Mac", "Fleet 1.2 for Mac", "visible Fleet version"),
                                ("Version 1.3 (8)", "Version 1.3 (7)", "Version 1.3 (8)"),
                                ("ZIP · 0.0 MB", "ZIP · 27.7 MB", "ZIP · 0.0 MB"),
                                ("<code>", "<code>0", "expected SHA-256")):
            with self.subTest(error=error):
                original = self.product.read_text()
                self.replace(self.product, old, new, 1)
                self.assertFailure(error)
                self.product.write_text(original)

    def test_archive_metadata_cannot_be_hidden_by_renaming(self):
        with zipfile.ZipFile(self.archive, "w") as archive:
            archive.writestr("Fleet.app/Contents/Info.plist", plistlib.dumps({
                "CFBundleIdentifier": "ai.hypersage.fleet.mac",
                "CFBundleShortVersionString": "1.3", "CFBundleVersion": "7",
                "LSMinimumSystemVersion": "15.0",
            }))
        self.assertFailure("CFBundleVersion")
        self.assertFailure("macOS requirement")

    def test_missing_current_checksum_fails(self):
        self.sums.write_text("0" * 64 + "  Fleet-1.3-3-arm64.zip\n")
        self.assertFailure("SHA256SUMS.txt")

    def test_missing_archive_fails(self):
        self.archive.unlink()
        self.assertFailure("cannot inspect archive")


if __name__ == "__main__":
    unittest.main()
