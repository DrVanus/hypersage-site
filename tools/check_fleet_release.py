#!/usr/bin/env python3
"""Check Fleet's static download surfaces against the shipped local archive.

Run after updating the Mac release, before publishing the site:
    python3 tools/check_fleet_release.py

The support page selects the current archive. This checks its actual Info.plist,
size and SHA-256 against the product page, structured data, download attributes
and SHA256SUMS.txt. Old archives/checksum entries may remain. No network, build,
application execution, or Fleet app-repository access is required.
"""

import argparse
import hashlib
import json
import plistlib
import re
import sys
import zipfile
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlsplit


ORIGIN = "https://hypersage.ai"
ARCHIVE_NAME = re.compile(r"Fleet-(\d+(?:\.\d+)*)-(\d+)-arm64\.zip")


class Page(HTMLParser):
    def __init__(self, source):
        super().__init__(convert_charrefs=True)
        self.links = []
        self.parts = []
        self.structured = []
        self.hidden = None
        self.json_parts = None
        self.feed(source)

    @property
    def text(self):
        return " ".join(" ".join(self.parts).split())

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "a":
            self.links.append(attrs)
        if tag in ("style", "script"):
            self.hidden = tag
            if tag == "script" and attrs.get("type") == "application/ld+json":
                self.json_parts = []

    def handle_endtag(self, tag):
        if tag == self.hidden:
            if self.json_parts is not None:
                self.structured.append("".join(self.json_parts))
                self.json_parts = None
            self.hidden = None

    def handle_data(self, data):
        if self.json_parts is not None:
            self.json_parts.append(data)
        elif self.hidden is None:
            self.parts.append(data)


def zip_links(page, base):
    return [(attrs, urljoin(base, attrs.get("href", "")))
            for attrs in page.links
            if urlsplit(urljoin(base, attrs.get("href", ""))).path.endswith(".zip")]


def objects(value):
    if isinstance(value, dict):
        yield value
        for child in value.values():
            yield from objects(child)
    elif isinstance(value, list):
        for child in value:
            yield from objects(child)


def os_version(value):
    """Treat macOS 14 and 14.0 as the same minimum."""
    parts = [int(part) for part in value.split(".")]
    while len(parts) > 1 and parts[-1] == 0:
        parts.pop()
    return parts


def check_release(root):
    errors = []
    paths = ("fleet-app/index.html", "fleet/support.html")
    try:
        pages = {path: Page((root / path).read_text(encoding="utf-8")) for path in paths}
    except OSError as exc:
        return [str(exc)]

    support = pages["fleet/support.html"]
    links = zip_links(support, ORIGIN + "/fleet/support.html")
    targets = {url for _, url in links}
    if len(targets) != 1:
        return ["fleet/support.html: expected one current ZIP target, found %d" % len(targets)]
    target = targets.pop()
    parsed = urlsplit(target)
    filename = Path(parsed.path).name
    match = ARCHIVE_NAME.fullmatch(filename)
    if (not match or parsed.scheme != "https" or parsed.netloc != "hypersage.ai"
            or parsed.path != "/fleet/downloads/" + filename or parsed.query or parsed.fragment):
        return ["fleet/support.html: expected https://hypersage.ai/fleet/downloads/Fleet-VERSION-BUILD-arm64.zip"]
    version, build = match.groups()
    archive = root / "fleet" / "downloads" / filename
    try:
        digest = hashlib.sha256()
        with archive.open("rb") as stream:
            for chunk in iter(lambda: stream.read(1024 * 1024), b""):
                digest.update(chunk)
        checksum = digest.hexdigest()
        size = archive.stat().st_size
        with zipfile.ZipFile(archive) as package:
            info = package.getinfo("Fleet.app/Contents/Info.plist")
            if info.file_size > 1024 * 1024:
                return [filename + ": unexpectedly large Info.plist"]
            metadata = plistlib.loads(package.read(info))
    except (OSError, KeyError, ValueError, zipfile.BadZipFile, plistlib.InvalidFileException) as exc:
        return ["%s: cannot inspect archive: %s" % (filename, exc)]
    if not isinstance(metadata, dict):
        return [filename + ": Info.plist must contain a dictionary"]
    for key, expected in (("CFBundleIdentifier", "ai.hypersage.fleet.mac"),
                          ("CFBundleShortVersionString", version), ("CFBundleVersion", build)):
        if metadata.get(key) != expected:
            errors.append("%s: %s is %r; filename/site expects %r" %
                          (filename, key, metadata.get(key), expected))
    minimum = metadata.get("LSMinimumSystemVersion", "")
    if not isinstance(minimum, str) or not re.fullmatch(r"\d+(?:\.\d+)*", minimum):
        errors.append(filename + ": missing or invalid LSMinimumSystemVersion")
        minimum = None

    for path, page in pages.items():
        downloads = zip_links(page, ORIGIN + "/" + path)
        if not downloads:
            errors.append(path + ": missing ZIP download link")
        for attrs, url in downloads:
            if url != target:
                errors.append("%s: stale/different download link %s; expected %s" % (path, url, target))
            if attrs.get("download") != filename:
                errors.append("%s: download attribute must name %s" % (path, filename))
        versions = re.findall(r"\bFleet (\d+(?:\.\d+)*)\b", page.text)
        if not versions or any(item != version for item in versions):
            errors.append("%s: visible Fleet version must be %s throughout" % (path, version))
        builds = re.findall(r"\bFleet \d+(?:\.\d+)* \(build (\d+)\)", page.text)
        if any(item != build for item in builds):
            errors.append("%s: visible Fleet build must be %s throughout" % (path, build))
        stated_minimums = re.findall(r"\bmacOS (\d+(?:\.\d+)*)", page.text)
        if not stated_minimums or (minimum and any(os_version(v) != os_version(minimum) for v in stated_minimums)):
            errors.append("%s: macOS requirement must match archive minimum %s" % (path, minimum))

    product = pages["fleet-app/index.html"]
    release_labels = re.findall(r"\bVersion (\d+(?:\.\d+)*) \((\d+)\)", product.text)
    if release_labels != [(version, build)]:
        errors.append("fleet-app/index.html: expected download detail 'Version %s (%s)'" % (version, build))
    size_labels = re.findall(r"ZIP\s*·\s*([\d.]+) MB", product.text)
    if size_labels != ["%.1f" % (size / 1_000_000)]:
        errors.append("fleet-app/index.html: expected ZIP · %.1f MB (%d bytes)" % (size / 1_000_000, size))
    checksums = re.findall(r"SHA-256 of ([^\s:]+):\s*([0-9a-fA-F]+)", product.text)
    if checksums != [(filename, checksum)]:
        errors.append("fleet-app/index.html: expected SHA-256 of %s: %s" % (filename, checksum))

    apps = []
    for source in product.structured:
        try:
            apps.extend(item for item in objects(json.loads(source))
                        if item.get("@type") == "SoftwareApplication" and item.get("name") == "Fleet")
        except (ValueError, TypeError) as exc:
            errors.append("fleet-app/index.html: invalid JSON-LD: %s" % exc)
    if len(apps) != 1:
        errors.append("fleet-app/index.html: expected one Fleet SoftwareApplication in JSON-LD")
    else:
        app = apps[0]
        if app.get("downloadUrl") != target:
            errors.append("fleet-app/index.html: JSON-LD downloadUrl must be " + target)
        if app.get("softwareVersion") != version:
            errors.append("fleet-app/index.html: JSON-LD softwareVersion must be " + version)
        stated = re.search(r"\bmacOS (\d+(?:\.\d+)*)", str(app.get("operatingSystem", "")))
        if not stated or (minimum and os_version(stated[1]) != os_version(minimum)):
            errors.append("fleet-app/index.html: JSON-LD operatingSystem must match archive minimum %s" % minimum)

    sums_path = root / "fleet/downloads/SHA256SUMS.txt"
    try:
        entries = re.findall(r"^([0-9a-fA-F]{64})[ \t]+\*?([^\r\n]+)$",
                             sums_path.read_text(encoding="utf-8"), re.M)
        current = [value.lower() for value, name in entries if name == filename]
        if current != [checksum]:
            errors.append("fleet/downloads/SHA256SUMS.txt: expected exactly one entry '%s  %s'" %
                          (checksum, filename))
    except OSError as exc:
        errors.append(str(exc))
    return errors


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=Path(__file__).resolve().parents[1],
                        help="site checkout (defaults to this script's repository)")
    args = parser.parse_args()
    errors = check_release(args.root)
    for error in errors:
        print("FAIL " + error)
    if errors:
        print("\nUpdate the release surfaces together before publishing.")
        return 1
    print("ok Fleet release links, metadata, size and checksums match the local ZIP")
    return 0


if __name__ == "__main__":
    sys.exit(main())
