#!/usr/bin/env python3
"""Build hypersage.ai/mythkin/index.html from the product's own source of truth.

WHY THIS IS GENERATED AND NOT HAND-WRITTEN.

The page it replaces carried a kin count in three places and a comment reading
"the number and the grid have now drifted twice, so change BOTH or neither."
They drifted again anyway: the page said thirty while the seed held 244, and on
2026-08-16 the seed went 244 -> 254 inside a single working session. A number
typed by hand into a marketing page is a promise that goes stale on somebody
else's commit.

So every count, every room name, every kin name and tagline on the built page is
read out of mythkin-api/app/characters/seed.py and mythkin-api/app/collections/
seed.py at build time — at API_REF, the commit the live server was deployed
from, never off the working tree (see API_REF). If the roster moves, you move
the pin and re-run this; you do not edit index.html. `--check` re-derives
everything and diffs it against the file on disk, so CI (or a pre-commit hook)
can fail when the two disagree rather than waiting for a human to notice.

    python3 tools/build_mythkin.py            # write index.html + copy assets
    python3 tools/build_mythkin.py --check    # fail if the page is stale
    python3 tools/build_mythkin.py --shots DIR-light --shots-dark DIR-dark
    python3 tools/build_mythkin.py --verify-live   # pin vs GET /v1/plans

WHAT IS DELIBERATELY *NOT* HERE: a price. Nothing in the client hardcodes one —
the store is the source — so printing one here would be a claim this script
cannot verify. The tiers are described by shape, from the same fields
GET /v1/plans serves.
"""
from __future__ import annotations

import argparse
import ast
import collections
import html
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent
OUT = SITE / "mythkin"
API = Path.home() / "Developer" / "DrVanus" / "mythkin-api"
APP = Path.home() / "Developer" / "DrVanus" / "mythkin-app"

# THE PAGE DESCRIBES THE DEPLOYED BACKEND, NOT WHATEVER IS IN SOMEBODY'S TREE.
# Every backend source below is read with `git show API_REF:<path>`, never off
# the mythkin-api working tree. The working tree is shared: on 2026-09-19 it
# held another session's uncommitted port of API-107, which deleted
# free_max_memories, so this script refused to build at all — and had it built,
# it would have described code no server runs. The reverse hazard is worse: a
# half-finished edit in that tree would have been printed on a public page as a
# fact, with every gate green.
#
# So the page is pinned to the commit the server was deployed FROM: Fly release
# v107 of mythkin-api (2026-09-14T18:08Z) was deployed from 3720f58 on
# claude/mythkin-api-107-fixes. Pinning is still parsing, not typing — every
# number is read out of that commit's config.py and plans.py. Move this pin in
# the same change that follows a deploy, and run `--verify-live` to prove the
# pin and the live GET /v1/plans agree before trusting it.
API_REF = "3720f58140c41dc04acf5f68aac2fc1743ffc9da"
PLANS_URL = "https://mythkin-api.fly.dev/v1/plans"


def api_text(rel: str, required: bool = True) -> str | None:
    """One file of mythkin-api AT API_REF, or None if that commit lacks it."""
    ok = subprocess.run(["git", "-C", str(API), "cat-file", "-e",
                         f"{API_REF}^{{commit}}"], capture_output=True)
    if ok.returncode:
        sys.exit(f"FAIL: mythkin-api has no commit {API_REF} — the page is "
                 f"pinned to the deployed backend. Fetch it into {API}, or "
                 "pass --api-ref for the commit the server now runs.")
    r = subprocess.run(["git", "-C", str(API), "show", f"{API_REF}:{rel}"],
                       capture_output=True, text=True)
    if r.returncode:
        if required:
            sys.exit(f"FAIL: {rel} not found at mythkin-api@{API_REF[:8]}")
        return None
    return r.stdout

SECTION_ORDER = ["Storybook", "Legends", "History", "Scripture", "Originals"]

# Room blurbs. Four of these are OURS — the app's own ROOM_NOTE strings are
# written for a reader who is already inside, and these say the same thing to
# somebody who has not installed anything yet.
#
# SCRIPTURE IS THE EXCEPTION: it is the app's own ROOM_NOTE string, copied
# verbatim from mythkin-app/app.js (const ROOM_NOTE, ~line 5325), and it must
# stay that way. This slot used to read "The Hebrew Bible and the Gospels,
# written as teachers rather than as converts." The app DELETED that exact
# enumeration and left a comment saying why: the room files a kin by WHERE THEY
# COME FROM ("canonical religious text -> Scripture", generically), so naming
# two corpora described 63 of the then-64 kin and implied the Pali Canon is not
# scripture — a claim about somebody's religion that a shelf caption has no
# business making. The seed proves it: app/characters/seed.py currently files
# Siddhartha Gautama, Mahapajapati Gotami, Thorani, Gargi Vachaknavi and Asiya
# bint Muzahim into Scripture, plus Peter, Paul of Tarsus, Priscilla, Barnabas
# and Lydia, who are not in the Gospels either. An enumeration also cannot
# survive the roster — it goes false the day one kin arrives from anywhere
# else, silently, with every gate green. DO NOT re-list corpora here; if the
# app's ROOM_NOTE changes, copy the new string, do not compose one.
# ONE LINE EACH, and they sit UNDER the heading rather than opposite it.
#
# These were three and four sentences, right-aligned across from the room title.
# Rendered, that put a four-line block of prose in the dead space between the
# heading and the rail — it pushed every rail most of a screen down, fought the
# left-aligned heading it was supposed to belong to, and read as a wall of text
# rather than a label. The editorial asides that made them long (who authored
# the Scripture room, why the Workshop cards are bylined) are real and worth
# saying, so they moved to the safety section where they have room to be
# sentences. A room label is a label.
SECTION_NOTE = {
    "Storybook": "Out of the classics — the detective, the whale, the girl who "
                 "went down the hole.",
    "Legends": "Gods, tricksters and monsters, out of the myths that kept being "
               "retold.",
    "History": "People who actually lived, written from the record and honest "
               "about where it runs thin.",
    "Scripture": "Figures whose stories reach us through scripture, written as "
                 "teachers — warm, story-first, and never here to convert you.",
    "Originals": "Characters we invented, bylined <em>Mythkin Workshop</em>.",
}

# The faces the page leads with. Recognisable, spread across rooms, and every id
# is checked against the roster and against the art on disk before it is used —
# a name here that has left the roster fails the build rather than shipping a
# broken tile.
MARQUEE_IDS = [
    "ch_sherlock", "ch_cleo", "ch_athena", "ch_ada", "ch_dracula", "ch_alice",
    "ch_merlin", "ch_curie", "ch_wukong", "ch_joan", "ch_loki", "ch_marcus",
    "ch_scheherazade", "ch_leonardo", "ch_anansi", "ch_babayaga", "ch_zeus",
    "ch_quixote", "ch_lizzy", "ch_creature", "ch_silver", "ch_beowulf",
    "ch_sappho", "ch_robin", "ch_caesar", "ch_seneca", "ch_spartacus",
    "ch_hadrian", "ch_augustus", "ch_livia",
]

# THE HERO ROTATES, AND THE CAST IS PROPORTIONAL TO THE ROOMS.
# It was one id — Sherlock — for the life of the page, which sold a roster of
# 254 with a single face and made the largest claim on the page ("254
# characters") the one thing the art never demonstrated. Reported from the
# phone: "it should be switching characters not every second but every so often
# so it's not just Sherlock all the time".
#
# Ten slides, weighted roughly by room size (Storybook 78, Legends 62,
# History 60, Scripture 38, Originals 16 → 3/2/3/1/1). Every id is checked
# against the roster AND against the art on disk at build time, so a name that
# leaves the seed fails the build rather than shipping a blank frame.
#
# Scripture is in the rotation ON PURPOSE and is the one judgement call here: a
# painted first-person line from a biblical figure is a stronger claim than a
# tagline, so the byline under every slide says the line was written for
# Mythkin rather than implying it is a quotation. Drop "ch_deborah" from this
# list if that call should go the other way — nothing else needs to change.
HERO_CAST = [
    "ch_sherlock", "ch_cleo", "ch_zeus", "ch_alice", "ch_curie",
    "ch_babayaga", "ch_marcus", "ch_deborah", "ch_wren", "ch_dracula",
]
HERO_MS = 7000         # dwell per slide; "every so often", not every second

PER_BAND = 12          # faces shown in each room's rail
MARQUEE_ROWS = 3       # drifting rows; the whole roster is dealt across them


# ---------------------------------------------------------------- source data
def _tuples(src: str, where: str, names: tuple[str, ...]) -> dict:
    """literal_eval the named module-level tuples.

    OFFICIAL_KIN is an AnnAssign (`OFFICIAL_KIN: tuple[dict, ...] = (`), not an
    Assign, and a walker that only handles ast.Assign silently reads ZERO
    entries and reports success — which is how a roster gate once validated the
    roster's absence. Both node types, on purpose.
    """
    tree = ast.parse(src)
    found: dict = {}
    for node in ast.walk(tree):
        target = None
        if isinstance(node, ast.AnnAssign):
            target = getattr(node.target, "id", None)
        elif isinstance(node, ast.Assign) and node.targets:
            target = getattr(node.targets[0], "id", None)
        if target in names and target not in found:
            try:
                found[target] = ast.literal_eval(node.value)
            except (ValueError, SyntaxError):
                pass
    missing = [n for n in names if n not in found]
    if missing:
        sys.exit(f"FAIL: could not read {missing} out of {where}")
    return found


def load_roster() -> list[dict]:
    rel = "app/characters/seed.py"
    got = _tuples(api_text(rel), rel, ("OFFICIAL_KIN", "WORKSHOP_KIN"))
    kin = list(got["OFFICIAL_KIN"]) + list(got["WORKSHOP_KIN"])
    if not kin:
        sys.exit("FAIL: roster parsed as empty")
    return kin


SHOT_V = "20260919a"   # bump when any screenshot is re-exported
# 20260919a: re-shot on build 1.0 (23) (mythkin-app d2d90fa, captured from the
# claude/mythkin-1.0-b23-fixes working copy at 5f45e23, which differs from d2d90fa
# only under tools/). The 08-24 set showed a Discover with no "Legends to
# meet" line or Find/Read/Create row, a Create form still captioned "(the model
# reads every word)", and a chat whose last reply ran under the composer.
# Which captures reach the page, in order, with the caption each one earns.
# site_shots.py writes more than this; a gallery is an edit, not a dump.
SHOTS = [
    ("01-discover",
     "The Discover shelf: buttons to find a kin, read a story or create a kin, "
     "then a featured character of the week above a row of painted portraits "
     "and the collections.",
     "The shelf you open on."),
    ("02-chat",
     "A conversation with Sherlock Holmes, who is reasoning about a torn ticket "
     "found in a coat pocket.",
     "A character, mid-conversation."),
    ("04-create",
     "The New kin form, part filled in: a name and a one-line description, under "
     "a preview card with a silhouette where their portrait will be painted and "
     "a temperament reading warm, funny, steady and frank.",
     "A new kin, half written."),
]


def shot_figures() -> str:
    """Both schemes, same alt on each: only one is ever displayed, and
    display:none takes the other out of the accessibility tree too, so a
    screen-reader user hears the picture once and hears the right one."""
    out = []
    for key, alt, cap in SHOTS:
        imgs = "".join(
            f'<img class="{cls}" src="screens/{key}{suf}.jpg?v={SHOT_V}" '
            f'width="786" height="1704" loading="lazy" decoding="async" '
            f'alt="{e(alt)}">'
            for cls, suf in (("lt", ""), ("dk", "-dark")))
        out.append(f'<figure class="shot"><div class="pic">{imgs}</div>'
                   f'<figcaption>{e(cap)}</figcaption></figure>')
    return "".join(out)


def load_settings() -> dict[str, int]:
    """Every integer default in app/config.py's Settings, by field name."""
    got: dict[str, int] = {}
    for node in ast.walk(ast.parse(api_text("app/config.py"))):
        if isinstance(node, ast.AnnAssign) and isinstance(node.target, ast.Name) \
                and isinstance(node.value, ast.Constant) \
                and isinstance(node.value.value, int) \
                and not isinstance(node.value.value, bool):
            got[node.target.id] = node.value.value
    return got


# What the FAQ needs out of each tier of GET /v1/plans. `borrowedKin` is None on
# Plus (unlimited, "and the gate agrees"), so presence is checked, not value.
PLAN_KEYS = ("windowMessages", "windowHours", "createdKin", "borrowedKin",
             "memoryFacts", "paintedMoments")


def load_limits() -> dict:
    """The tier numbers, read from the settings that ENFORCE them — THROUGH the
    mapping GET /v1/plans serves.

    Same argument as the roster above, and the FAQ used to lose it: the answer
    said "a set number of replies in a rolling window" — true, and it named
    nothing, so a reader learned no more than that a limit existed. Meanwhile
    the standalone mythkin-site source carried a hand-typed "200 replies a day"
    against a server that allows 600. That is the drift this whole file exists
    to stop, so the cure is the same: parse the backend, never retype it.

    WHY plans.py AND NOT JUST config.py. This read config field names directly,
    so it had its own private copy of the plans route's field-to-tier mapping —
    and when API-107 replaced the free plan's fifty-fact memory cap with one
    10,000-fact ceiling for every plan (`memoryFacts: s.memory_storage_limit`
    on BOTH tiers), the page kept promising "fifty remembered facts" free and
    "no fifty-fact cap" on Plus: a paid upgrade the server does not sell. Now
    the tier dicts are read out of render_plans()'s own return statement and
    each `s.<field>` is resolved against config.py, so the page and the paywall
    cannot disagree about which setting belongs to which tier.

    Returns {"free": {...}, "plus": {...}, "settings": {...}}; the settings are
    for the two numbers the plans route does not carry (the paint window, and
    group_max_kin — a Hearth is 2..group_max_kin kin; routes.py enforces it).
    """
    cfg = load_settings()
    ret = None
    for node in ast.walk(ast.parse(api_text("app/plans.py"))):
        if isinstance(node, ast.FunctionDef) and node.name == "render_plans":
            for sub in ast.walk(node):
                if isinstance(sub, ast.Return) and isinstance(sub.value, ast.Dict):
                    ret = sub.value
    if ret is None:
        sys.exit("FAIL: app/plans.py has no render_plans() returning a dict — "
                 "the FAQ's numbers cannot be derived, so the page is not built")
    out: dict = {}
    for k, v in zip(ret.keys, ret.values):
        tier = k.value if isinstance(k, ast.Constant) else None
        if tier not in ("free", "plus") or not isinstance(v, ast.Dict):
            continue
        plan: dict = {}
        for fk, fv in zip(v.keys, v.values):
            key = fk.value if isinstance(fk, ast.Constant) else None
            if key not in PLAN_KEYS:
                continue
            if isinstance(fv, ast.Attribute) and isinstance(fv.value, ast.Name):
                if fv.attr not in cfg:
                    sys.exit(f"FAIL: plans.py serves {tier}.{key} from "
                             f"settings.{fv.attr}, which config.py does not "
                             "define as an integer")
                plan[key] = cfg[fv.attr]
            elif isinstance(fv, ast.Constant):
                plan[key] = fv.value
            else:
                sys.exit(f"FAIL: cannot resolve plans.py {tier}.{key} "
                         f"({ast.unparse(fv)}) to a number")
        missing = [k2 for k2 in PLAN_KEYS if k2 not in plan]
        if missing:
            sys.exit(f"FAIL: plans.py {tier} tier no longer serves {missing} — "
                     "the FAQ's numbers cannot be derived, so the page is not built")
        out[tier] = plan
    if set(out) != {"free", "plus"}:
        sys.exit("FAIL: plans.py render_plans() no longer returns free and plus")
    for name in ("moment_paint_window_hours", "group_max_kin"):
        if name not in cfg:
            sys.exit(f"FAIL: config.py no longer defines {name} — the page "
                     "is not built")
    out["settings"] = cfg
    return out


def verify_live(L: dict) -> int:
    """Prove the pin: every number the FAQ prints, against the running server.

    Not part of --check, because a gate that needs the network fails for the
    wrong reasons. Run it after moving API_REF, and whenever the API deploys.
    """
    import urllib.request
    try:
        with urllib.request.urlopen(PLANS_URL, timeout=30) as r:
            live = json.load(r)
    except Exception as exc:  # noqa: BLE001
        print(f"LIVE: could not read {PLANS_URL}: {exc}")
        return 1
    bad = [f"{t}.{k}: page {L[t][k]!r} vs live {live.get(t, {}).get(k)!r}"
           for t in ("free", "plus") for k in PLAN_KEYS
           if live.get(t, {}).get(k) != L[t][k]]
    if bad:
        print(f"LIVE: mythkin-api@{API_REF[:8]} is NOT what {PLANS_URL} "
              "serves — move API_REF to the deployed commit:")
        for b in bad:
            print("  " + b)
        return 1
    print(f"LIVE: {PLANS_URL} agrees with mythkin-api@{API_REF[:8]} on all "
          f"{2 * len(PLAN_KEYS)} plan numbers")
    return 0


# The page spells small numbers out; anything not here falls back to digits
# rather than inventing a spelling.
_WORDS = {1: "one", 2: "two", 3: "three", 4: "four", 5: "five", 6: "six",
          7: "seven", 8: "eight", 9: "nine", 10: "ten", 12: "twelve",
          20: "twenty", 24: "twenty-four", 30: "thirty", 50: "fifty",
          100: "a hundred", 200: "two hundred", 500: "five hundred",
          600: "six hundred"}


def _w(n: int) -> str:
    return _WORDS.get(n, f"{n:,}")


def _paint_window(L: dict) -> str:
    """720 hours is 30 days is 'a month'. Any other window says its own
    length rather than being rounded into a word that would be wrong."""
    days = L["settings"]["moment_paint_window_hours"] // 24
    return "a month" if days == 30 else f"every {_w(days)} days"


def _and(items: list[str]) -> str:
    return items[0] if len(items) == 1 else ", ".join(items[:-1]) + " and " + items[-1]


def free_answer(L: dict) -> str:
    """The "Is this free?" answer, every number out of GET /v1/plans' mapping.

    MEMORY IS SAID ONLY WHERE THE TIERS DIFFER. This printed "fifty remembered
    facts" for free and "memory with no fifty-fact cap" for Plus, and on
    2026-09-14 the server stopped selling that: API-107 serves one 10,000-fact
    ceiling to BOTH plans (plans.py: "Memory retention and recall are shared
    features, not a paid upgrade"). A limit both tiers share is not a reason to
    pay, and naming it in a sentence about what Plus raises would say it is.
    So the clause is derived from the comparison, not from a field: equal, and
    memory stays where it already is — in the list of what the free plan
    includes; unequal, and both halves say so.
    """
    free, plus = L["free"], L["plus"]
    h = free["windowHours"]
    free_lim = [f"{_w(free['windowMessages'])} replies every {_w(h)} hours"]
    if free["borrowedKin"] is not None:
        free_lim.append(f"{_w(free['borrowedKin'])} borrowed kin")
    per = "a day" if plus["windowHours"] == 24 else f"every {_w(plus['windowHours'])} hours"
    plus_lim = [f"{_w(plus['windowMessages'])} replies {per} with no {_w(h)}-hour window"]
    if free["memoryFacts"] != plus["memoryFacts"]:
        free_lim.append(f"{_w(free['memoryFacts'])} remembered facts")
        plus_lim.append(f"memory with no {_w(free['memoryFacts'])}-fact cap"
                        if plus["memoryFacts"] is None
                        else f"{_w(plus['memoryFacts'])} remembered facts")
    free_lim.append(f"{_w(free['paintedMoments'])} paintings {_paint_window(L)}")
    plus_lim += [f"{_w(plus['createdKin'])} characters of your own",
                 f"{_w(plus['paintedMoments'])} paintings {_paint_window(L)}"]
    own = free["createdKin"]
    return ("Yes. The free plan includes every character, the "
            "collections, the stories, Hearths, memory and "
            f"{_w(own)} {'character' if own == 1 else 'characters'} of your own. "
            f"It includes {_and(free_lim)}. Mythkin Plus raises "
            f"those to {_and(plus_lim)}. On Plus, characters answer on a more "
            "capable model, and you can publish a story to the marketplace. "
            "The app shows the price before you subscribe.")


def load_collections() -> list[tuple[str, str]]:
    src = api_text("app/collections/seed.py", required=False)
    if src is None:
        return []
    tree = ast.parse(src)
    for node in ast.walk(tree):
        target = None
        if isinstance(node, ast.AnnAssign):
            target = getattr(node.target, "id", None)
        elif isinstance(node, ast.Assign) and node.targets:
            target = getattr(node.targets[0], "id", None)
        if target and target.isupper():
            try:
                val = ast.literal_eval(node.value)
            except (ValueError, SyntaxError):
                continue
            if isinstance(val, (list, tuple)) and val and isinstance(val[0], dict) \
                    and "title" in val[0]:
                return [(c["title"], c.get("blurb", "")) for c in val]
    return []


def count_stories() -> int:
    src = api_text("app/stories/seed.py", required=False)
    if src is None:
        return 0
    return len(re.findall(r'^\s*"slug":', src, re.M)) or \
        len(re.findall(r'^\s*"title":', src, re.M))


def story_titles(n: int) -> list[str]:
    """The first n seeded story titles, read from the seed so the page can name
    stories that exist. A title typed here would outlive the story it names."""
    src = api_text("app/stories/seed.py", required=False)
    if src is None:
        return []
    return re.findall(r'^\s*"title":\s*"([^"]+)"', src, re.M)[:n]


FLEET_STATE = Path.home() / "Developer" / "DrVanus" / "fleet" / "state" / "current.json"

# WHAT THE PAGE MAY SAY ABOUT THE STORE, KEYED ON WHAT ASC ACTUALLY SAYS.
# The FAQ answered "Mythkin is an iPhone app in review" while App Store Connect
# had it at PREPARE_FOR_SUBMISSION with build 3 sitting unsubmitted — a typed
# status, on a page whose entire reason for being generated is that typed
# statuses go stale on somebody else's commit. Every other number here is
# derived; this one now is too.
#
# A state that is not in this table FAILS the build. That is the point: the
# alternative to failing is printing whichever sentence was nearest, and the
# defect being fixed is exactly a sentence that was nearest once and stopped
# being true.
STORE_ANSWER = {
    "PREPARE_FOR_SUBMISSION": (
        "Not yet. The iPhone app is finished and on its way to App Review. "
        "There is no Android version for now."),
    "WAITING_FOR_REVIEW": (
        "Not yet. The iPhone app is with Apple, waiting for review. "
        "There is no Android version for now."),
    "IN_REVIEW": (
        "Not yet. Apple is reviewing the iPhone app. "
        "There is no Android version for now."),
    # A REJECTION IS NOT ANNOUNCED HERE. The old sentence ("the last submission
    # came back with changes to make") was true and was a public page narrating
    # an App Review verdict, which is a claim about Apple's process on a page
    # meant for readers who only need to know whether they can download it.
    # "On its way" is true in every rejected state — the app is not on the
    # store and is being worked towards it — and says nothing more. It is still
    # keyed on ASC so it cannot outlive the state: WAITING/IN_REVIEW get their
    # own sentences back the moment the poller sees a resubmission.
    "REJECTED": (
        "Not yet. The iPhone app is on its way. There is no Android "
        "version for now."),
    "METADATA_REJECTED": (
        "Not yet. The iPhone app is on its way. There is no Android "
        "version for now."),
    "READY_FOR_SALE": (
        "Yes. Mythkin is on the App Store for iPhone. There is no Android "
        "version for now."),
}


def store_answer() -> tuple[str, str]:
    """The App Store FAQ answer, read out of the fleet poller's own state file.

    Returns (answer, state). Fails the build rather than guessing: a marketing
    page that invents a store status is the defect, and a missing poll is not a
    licence to invent one.
    """
    if not FLEET_STATE.exists():
        sys.exit(f"FAIL: {FLEET_STATE} not found — the App Store answer is "
                 "derived from it. Run `fleet status` to refresh, or check out "
                 "the fleet repo.")
    data = json.loads(FLEET_STATE.read_text())
    app = next((a for a in data.get("apps", []) if a.get("key") == "mythkin"), None)
    if not app or not app.get("versions"):
        sys.exit("FAIL: fleet state has no mythkin version — cannot derive the "
                 "App Store answer.")
    state = app["versions"][0].get("state", "")
    if state not in STORE_ANSWER:
        sys.exit(f"FAIL: App Store state {state!r} has no approved sentence in "
                 "STORE_ANSWER. Add one — do not let the page print the last "
                 "one that happened to be there.")
    return STORE_ANSWER[state], state


# ------------------------------------------------------------------- rendering
def e(s: str) -> str:
    return html.escape(str(s), quote=True)


HERO_QUOTE_BUDGET = 150


def hero_quote(greeting: str, budget: int = HERO_QUOTE_BUDGET) -> str:
    """As many whole sentences of an opening line as the frame can hold.

    THE FRAME IS FIXED AND THE GREETINGS ARE NOT. This printed the greeting
    whole, which was fine while Sherlock's was ~100 characters — and on
    2026-08-17 a rewrite ("54 kin stop opening the same way") took it to 274.
    Rendered, the quote climbed most of a square portrait, pushed out of the
    scrim it relies on for legibility, and left the face it is captioning
    barely visible.

    `first_sentence` is the wrong tool here and measuring proved it: Zeus opens
    "MORTAL." (7 characters) and Baba Yaga opens "So." (3). One sentence is not
    a quote. So: whole sentences, accumulated until the next would break the
    budget, and NEVER a cut inside a sentence — a pull quote that stops
    mid-clause reads as a rendering fault, and a quotation cut mid-word is a
    misquotation. A first sentence that is already over budget is kept whole
    for the same reason; the frame can wear one long line, and the gate
    measures the rendered block rather than trusting this arithmetic.

    An ellipsis marks a real elision, so a reader can see there is more.
    """
    text = " ".join(greeting.split())
    parts = re.split(r"(?<=[.!?…])\s+", text)
    out = parts[0]
    for nxt in parts[1:]:
        if len(out) + 1 + len(nxt) > budget:
            break
        out += " " + nxt
    return out if out == text else out.rstrip(" .") + "…"


def first_sentence(text: str, limit: int = 120) -> str:
    text = " ".join(text.split())
    cut = re.split(r"(?<=[.!?])\s", text)[0]
    if len(cut) > limit:
        cut = cut[:limit].rsplit(" ", 1)[0] + "…"
    return cut


def build_html(kin: list[dict], collections_: list[tuple[str, str]],
               have_art: set[str], stories: int, store_line: str) -> str:
    by_id = {k["id"]: k for k in kin}
    by_section: dict[str, list[dict]] = collections.OrderedDict(
        (s, []) for s in SECTION_ORDER)
    for k in kin:
        by_section.setdefault(k.get("section", "Storybook"), []).append(k)

    # THE HEADLINE COUNTS WHAT IT CAN PROVE, WHICH IS THE PAINTED ONES.
    # `total = len(kin)` read the API seed straight, and on 2026-08-17 a
    # concurrent session added 30 kin ahead of their art. The page immediately
    # rendered "284 characters, written and painted by hand" in the eyebrow, the
    # meta description and the make-your-own sub — over five room rails whose
    # counts are filtered by `have_art` and still summed to 254. So the page
    # contradicted itself AND the larger of the two numbers was the one carrying
    # the word "painted", for thirty characters with no painting.
    # Every rail, every tile and every count below already filters on art. The
    # headline is the one place that did not, so it was the one place that could
    # lie. Under-reporting while art is in flight is the safe direction: a kin
    # appears on this page the day it has a face, not the day it has an id.
    painted = [k for k in kin if k["id"] in have_art]
    total = len(painted)
    by_section = collections.OrderedDict((s, []) for s in SECTION_ORDER)
    for k in painted:
        by_section.setdefault(k.get("section", "Storybook"), []).append(k)

    lead = [i for i in MARQUEE_IDS if i in by_id and i in have_art]
    if len(lead) < 20:
        sys.exit(f"FAIL: only {len(lead)} of the {len(MARQUEE_IDS)} lead kin "
                 "are still in the roster with art — update MARQUEE_IDS")

    cast = [i for i in HERO_CAST if i in by_id and i in have_art]
    if len(cast) < len(HERO_CAST):
        sys.exit(f"FAIL: hero cast {sorted(set(HERO_CAST) - set(cast))} is not in "
                 "the roster, or has no art — update HERO_CAST")

    # -- marquee: THE WHOLE ROSTER, dealt across the rows.
    # It used to take `pool[:26]` and `pool[26:52]` off an ALPHABETICAL sort, so
    # the strip that is supposed to say "254 of them" opened on Aaron, Abigail,
    # Abraham, Adam and Amos and never got past the Bs. Worse, `marquee` — the
    # hand-picked recognisable list, validated three lines up — was computed and
    # then never used: a dead variable guarding a list nothing read. Now the lead
    # faces really do lead, the rest follow in a stable order, and every kin with
    # art appears exactly once. Two rows became three because 254 across two rows
    # is a strip you cannot see the end of at any width.
    pool = [k for k in kin if k["id"] in have_art]
    pool.sort(key=lambda k: k["id"])          # stable: --check must be idempotent
    ordered = ([by_id[i] for i in lead]
               + [k for k in pool if k["id"] not in set(lead)])
    per = -(-len(ordered) // MARQUEE_ROWS)    # ceil, so the last row is the short one
    rows = []
    for r in range(MARQUEE_ROWS):
        chunk = ordered[r * per:(r + 1) * per]
        if not chunk:
            continue
        # Doubled so the -50% drift loops seamlessly; `loading="lazy"` means the
        # copies cost nothing until the row has actually drifted that far.
        # The marquee observer primes both edges of the moving strip for
        # the actual viewport, including the duplicate half of the reverse row.
        # NAME THE FACE UNDER THE CURSOR.
        # Reported: "not interactable if i move my mouse on it to show who it is
        # etc?" — and that was the whole flaw in the strip. A wall of 314
        # paintings that will not tell you who any of them are is a screensaver;
        # the moment it names them it becomes the roster, which is the argument
        # this page is making. Each tile now carries its name, revealed on hover,
        # and `.mrow:hover` stops that row so the tile does not slide out from
        # under the pointer before it can be read — a moving target cannot be
        # inspected, so the pause is part of the feature, not a nicety.
        #
        # The strip stays aria-hidden. 628 tiles is not navigation, and the
        # rooms below name their kin as real content for every reader; adding
        # 628 announced labels would make the page WORSE for the people
        # aria-hidden exists to protect. The name is a pointer affordance on top
        # of decoration, not the only place the information lives.
        imgs = "".join(
            f'<span class="mtile">'
            f'<img src="kin/{k["id"]}.jpg" width="256" height="256" '
            f'loading="lazy" decoding="async" alt="">'
            f'<b>{e(k["name"])}</b></span>'
            for k in chunk * 2)
        # THE DURATION HAS TO FOLLOW THE LENGTH. `drift` translates the row by
        # -50%, so a fixed 78s means SPEED is whatever the row happens to be:
        # tripling the roster tripled the pace to ~127px/s, which is a blur, not
        # a drift. 3s per tile holds the old ~39px/s at any roster size — and it
        # is the same class of bug as a ceiling typed once
        # ([[a-ceiling-typed-once-rots-in-a-day]]), so it is derived, not typed.
        dur = max(60, round(len(chunk) * 3.0))
        rows.append(f'<div class="mrow{" rev" if r % 2 else ""}" '
                    f'style="--drift:{dur}s">{imgs}</div>')

    # -- hero: every slide in the DOM, stacked, crossfaded by hero.js.
    # NO NAKED FIRST-PERSON QUOTE. Each slide's line is the character's real
    # greeting out of the seed — but a painted portrait with an unattributed
    # quotation under it is a claim that the person said it, and this rotation
    # now runs through Marie Curie, Cleopatra and a figure from the book of
    # Judges. The byline says who wrote it. ([[a-caption-is-a-claim-about-its-picture]])
    #
    # The chip carried the words "AI character" and has been given the room
    # instead: it was doing disclosure work that the badge row does better and
    # in a sentence ("Every chat labelled AI"), while telling a reader nothing
    # about the face they are looking at. The room is a fact about that face and
    # it changes with the slide.
    slides = []
    for n, kid in enumerate(cast):
        k = by_id[kid]
        line = hero_quote(k["greeting"])
        room = k.get("section", "Storybook")
        first = n == 0
        img = (f'<img src="kin/{kid}@512.jpg" width="512" height="512" '
               + ('fetchpriority="high" decoding="async"' if first
                  else 'loading="lazy" decoding="async"')
               + f' alt="{e(k["name"])}, painted in oils and lit from one side.">')
        cls = "slide on" if first else "slide"
        hide = "" if first else ' aria-hidden="true"'
        slides.append(
            f'<div class="{cls}"{hide}>'
            + img
            + f'<span class="room-chip">{e(room)}</span>'
            + '<figcaption class="quote">'
            + f'<p>&ldquo;{e(line)}&rdquo;</p>'
            + f'<span><b>{e(k["name"])}</b> &middot; opening line, '
              'written for Mythkin</span>'
            + '</figcaption></div>')

    # -- room bands
    bands = []
    for section in SECTION_ORDER:
        members = [k for k in by_section.get(section, []) if k["id"] in have_art]
        if not members:
            continue
        shown = members[:PER_BAND]
        figs = "".join(
            f'<figure><img src="kin/{k["id"]}.jpg" width="256" height="256" '
            f'loading="lazy" decoding="async" alt="">'
            f'<b>{e(k["name"])}</b><span>{e(k.get("tagline", ""))}</span></figure>'
            for k in shown)
        # WHERE THE RAIL ENDS, AND WHY. Twelve of seventy-eight scroll off the
        # right edge mid-card, which reads as a layout fault rather than as a
        # sample — the count beside the heading says 78 and the rail shows 12
        # with nothing joining the two numbers up. An end tile says it in the
        # place the reader hits the question.
        more = len(members) - len(shown)
        if more > 0:
            figs += (f'<figure class="band-more" aria-hidden="true">'
                     f'<b>+{more}</b><span>more in {e(section)}</span></figure>')
        bands.append(
            f'<div class="band">'
            f'<div class="band-head"><h3>{e(section)}</h3>'
            f'<span class="n">{len(members)}</span></div>'
            f'<p class="band-note">{SECTION_NOTE[section]}</p>'
            f'<div class="band-strip">{figs}</div></div>')

    # ALL OF THEM, AND NOT CUT MID-WORD. This printed eight of the thirty-one
    # under a heading that says "31 sets", each blurb hard-truncated at 120
    # characters — so the section that exists to show the roster has depth read
    # as "Gas-lit streets after dark — London mostly, Paris when it suits them:
    # the detectives, the monsters, and the respectable…". A heading that counts
    # 31 and a list that shows 8 is the same defect as a marquee that shows the
    # letter A: the page keeps claiming a scale it will not display.
    # 200 characters clears every blurb in the set today, and `first_sentence`
    # still breaks on a sentence end rather than a character count where it can.
    # SIX WITH THEIR ARGUMENT, THE REST BY NAME — and nothing cut mid-word.
    # This printed eight of the thirty-one under a heading that counts 31, each
    # blurb hard-truncated at 120 characters, so the section that exists to show
    # the roster has depth read as "…the detectives, the monsters, and the
    # respectable…". Printing all 31 at full length fixed the honesty and made a
    # 31-item wall of grey prose — the bottom of the page was already three text
    # sections in a row. Six carry the flavour; the other 25 are names, which is
    # the whole of what a reader needs to believe the number. Nothing truncates:
    # the longest blurb in the set is 202 characters, so 240 is a ceiling with
    # room rather than a cut. Measured, not guessed — and it will fail LOUD
    # rather than silently, because `first_sentence` marks a cut with an ellipsis
    # the CSS no longer hides behind a line clamp.
    FEATURED = 6
    sets = "".join(
        f'<div class="set"><b>{e(t)}</b><span>{e(first_sentence(b, 240))}</span></div>'
        for t, b in collections_[:FEATURED])
    rest = collections_[FEATURED:]
    setrest = ""
    if rest:
        # BEHIND A DISCLOSURE, AND THAT IS A LENGTH DECISION.
        # The roster went 31 -> 54 sets, so the flat chip list went from 25 names
        # to 48 — on a 390pt phone that is ~24 rows of small type, and the
        # collections section became the tallest thing on the page for the least
        # reason. A <details> is the right tool and needs no script: closed, the
        # section is six sets and one line; open, it is all 54, so nothing is
        # hidden from anyone who wants the proof of depth. Native, keyboard
        # operable, and announced as an expander without a line of ARIA.
        chips = "".join(f'<li>{e(t)}</li>' for t, _ in rest)
        # len(collections_), not ncoll: ncoll is bound eight lines BELOW this,
        # so naming it here is a NameError that only fires when a roster has
        # more sets than FEATURED — i.e. always, but silently never in a test
        # with a short fixture.
        setrest = (f'<details class="setall"><summary>See all {len(collections_)} sets'
                   f'<span> ({len(rest)} more)</span>'
                   f'</summary><ul class="setchips">{chips}</ul></details>')

    ncoll = len(collections_)
    nscript = len(by_section.get("Scripture", []))
    nwork = len(by_section.get("Originals", []))

    # Read here rather than passed in: the FAQ is the only consumer, and a
    # missing field must stop the build rather than print a blank number.
    L = load_limits()
    shots = shot_figures()
    titles = [html.escape(t) for t in story_titles(4)]
    titles_line = (", ".join(titles[:-1]) + " and " + titles[-1]) if len(titles) > 1 \
        else (titles[0] if titles else "")

    faq = [
        ("Is this free?", free_answer(L)),
        # SPARKS FAQ REMOVED 2026-08-22, and it must stay out until they can be
        # BOUGHT. Both consumables sit in MISSING_METADATA on App Store Connect
        # with no price schedule, so StoreKit prices neither and the app's own
        # sparks row — gated on SELLABLE-or-OWNED, app.js:8973 — correctly never
        # renders at 1.0. A public FAQ answering "what are sparks?" for a
        # feature nobody can reach or see is the site describing a product the
        # binary does not have. It also described their persistence in terms the
        # app contradicts on screen: the app says a reinstall leaves the balance
        # unreachable until support relinks it, not that it "stays on the
        # device". Restore this entry in the same change that gives the
        # consumables a price.
        ("Do the characters really remember?",
         "Yes, and you can see what they keep. Facts a character learns are "
         "listed on a memory screen, each linked to the message it came from, "
         "and you can edit or delete any of them. Deleting a conversation leaves "
         "its memories in place, on purpose. Forgetting happens on the memory "
         "screen, where you can see exactly what goes."),
        ("Can I make a character of a real person?",
         "Yes, if it is you, someone you know who has agreed, or someone who "
         "has died, like a parent or a friend you have lost. For everyone else "
         "the rule is a date: "
         "anyone who died before 1950 is fine, and anyone still living or who died "
         "in 1950 or later is refused, because the estate and the right of "
         "publicity outlive the person. Architects of genocide are refused whatever "
         "their dates."),
        ("What happens to a character I publish?",
         "Other people can borrow it and talk to it. You see how many — never a "
         "word of what anyone said. The same protection covers you when you borrow "
         "somebody else's."),
        ("Is it in the App Store?", store_line),
    ]
    faq_html = "".join(
        f"<details><summary>{e(q)}</summary><p>{e(a)}</p></details>" for q, a in faq)
    faq_ld = json.dumps({
        "@context": "https://schema.org", "@type": "FAQPage",
        "mainEntity": [{"@type": "Question", "name": q,
                        "acceptedAnswer": {"@type": "Answer", "text": a}}
                       for q, a in faq],
    }, indent=2)

    app_ld = json.dumps({
        "@context": "https://schema.org", "@type": "SoftwareApplication",
        "name": "Mythkin",
        "applicationCategory": "EntertainmentApplication",
        "operatingSystem": "iOS",
        "description": (
            f"Chat with {total} AI characters from history, myth, literature and scripture. "
            "Bring characters into a group chat, explore a story or create your own character. For adults 18+."),
        "url": "https://hypersage.ai/mythkin/",
        "contentRating": "18+",
        "author": {"@type": "Organization", "name": "HyperSage AI Labs LLC"},
    }, indent=2)

    # The meta description is the only copy most people ever read. It has to name
    # the category (so the search result is legible), the scale, and the one thing
    # that is different — in that order, inside ~155 characters.
    desc = (f"Chat with {total} AI characters from history, myth and literature. "
            "Invite them into a group chat, step into a story or create your own character. Ages 18+.")

    # THE EYEBROW (below) is ported from c6bf5e1, which corrected it in the
    # served HTML only and so turned --check red: the old wording claimed the
    # portraits were made by hand, and they are AI-generated. Its last clause
    # is ONE nowrap unit (.nw in style.css): at desktop width the eyebrow broke
    # at the hyphen, leaving "PORTRAITS AI-" over "GENERATED". The text sits in
    # its own <span> because .eyebrow is inline-flex: a bare .nw would become a
    # second flex item beside the text rather than a phrase inside it. The retired
    # wording stays out of every served comment — a comment is served.
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="theme-color" content="#FBF6EC" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#170F0C" media="(prefers-color-scheme: dark)">
<!-- GENERATED by hypersage-site/tools/build_mythkin.py — do not hand-edit.
     Every count, room name, kin name and tagline below is read out of
     mythkin-api's seed files at build time, because the hand-maintained
     version of this page drifted three times (thirty kin printed against a
     roster of 244, then 244 against 254 inside one session). Re-run the script;
     `--check` fails the build when the page and the roster disagree. -->
<!-- BLOCKING and in <head> on purpose: a deferred script runs after first
     paint, so a reader on a dark OS who chose Light watches the page render
     dark and flip. Stored RAW, not JSON, so these four lines need no parse. -->
<script>
(function(){{try{{var t=localStorage.getItem('mythkin.theme');
if(t==='light'||t==='dark')document.documentElement.dataset.theme=t;}}catch(e){{}}}})();
</script>
<title>Mythkin — talk to the people you never could</title>
<meta name="description" content="{e(desc)}">
<link rel="canonical" href="https://hypersage.ai/mythkin/">
<meta property="og:title" content="Mythkin — talk to the people you never could">
<meta property="og:description" content="{e(desc)}">
<meta property="og:url" content="https://hypersage.ai/mythkin/">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Mythkin">
<!-- BUMP THIS WHENEVER og-image.png IS RE-RENDERED. Deliberately typed and
     not a content hash of the PNG: build_app_og.py stamps the card with a
     hash of THIS PAGE, so a token derived from the image would change the
     page, which would stale the stamp, which would re-render the image —
     a loop with no fixed point. A date token converges in one pass.
     Facebook and iMessage cache the old bytes without it.
     It did NOT move for the 2026-08-17 pass: re-rendering produced a
     byte-identical PNG (the card's copy and tokens did not change, only the
     page hash it is stamped against), and a token that moves without the
     bytes moving costs every reader a refetch and makes the next person
     distrust the invariant. Token changes IFF the image changes. -->
<meta property="og:image" content="https://hypersage.ai/mythkin/og-image.png?v=20261213a">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="https://hypersage.ai/mythkin/og-image.png?v=20261213a">
<link rel="icon" type="image/png" sizes="192x192" href="app-icon-192.png?v=20261211b">
<link rel="apple-touch-icon" href="app-icon-180.png?v=20261211b">
<link rel="sitemap" type="application/xml" href="sitemap.xml">
<link rel="stylesheet" href="style.css?v=20261213portraits">
<script type="application/ld+json">
{app_ld}
</script>
<script type="application/ld+json">
{faq_ld}
</script>
</head>
<body>
<a class="skip" href="#main">Skip to content</a>

<header class="site"><div class="wrap">
  <a class="brand" href="index.html">
    <img src="app-icon-192.png?v=20261211b" width="256" height="256" alt=""><span>Mythkin</span></a>
  <nav aria-label="Sections">
    <a href="#rooms">The rooms</a>
    <a href="#make">What you can do</a>
    <a href="#safety-short">Safety</a>
    <a href="privacy.html">Privacy</a>
  </nav>
  <div class="themepick" id="themepick" role="group" aria-label="Color theme">
    <button type="button" data-theme-set="system" aria-pressed="true">Auto</button>
    <button type="button" data-theme-set="light" aria-pressed="false">Light</button>
    <button type="button" data-theme-set="dark" aria-pressed="false">Dark</button>
  </div>
</div></header>

<main id="main" tabindex="-1">

<section class="hero"><div class="wrap hero-grid">
  <div class="hero-copy">
    <span class="eyebrow"><span>{total} AI characters &middot; <span class="nw">AI-generated portraits</span></span></span>
    <!-- THE HOOK IS ACCESS TO THESE PEOPLE, not the memory feature.
         Two earlier drafts led on memory — "characters that remember you" — and
         that is the wrong argument twice over. It is table stakes (every
         assistant on the market keeps context now, so it wins nobody), and it
         buries the thing that actually makes somebody install this: you get to
         talk to Cleopatra. The cast IS the product. Memory is one line in the
         feature grid where it belongs.

         One complete sentence, split across two lines for the beat. The draft
         before this — "Talk to Sherlock Holmes. Next week, he'll remember." —
         left "remember" with no object, so the payoff only parsed for a reader
         who already knew the product had a memory feature: nobody arriving
         here for the first time.

         Alternates, all true of the product:
           "Talk to the people you never could."
           "You have always wanted to ask them something."
           "The best company in history, and none of it is alive." -->
    <h1>Every conversation <em>you never got to have.</em></h1>
    <p class="lede">Ask Cleopatra what it takes to rule. Invite Sherlock Holmes into the chat
    and see what he notices. Or create a character of your own.</p>
    <div class="cta">
      <a class="btn" href="#rooms">Browse characters</a>
      <a class="btn ghost" href="#make">Create your own</a>
    </div>
    <ul class="badges">
      <!-- "No sexual content, ever" used to sit in this slot, directly beside
           18+, and it raised the question instead of settling it: half the row
           was what the app refuses, on a page about Cleopatra and Sherlock.
           The refusal is not softened, only moved to where a reader who cares
           goes looking — it keeps its full sentence in the safety block below
           ("not as a tier, not as an unlock, not for verified adults") and its
           own heading on safety.html.
           What replaces it is a claim this repo can actually stand behind:
           `no_account` is an APPROVED absolute claim in
           mythkin/site-audit-contract.json, evidenced down to the line —
           identity is a client-minted device UUID in X-Device-Id
           (mythkin-api/app/deps.py), and the API has no auth routes, no email
           field and no password anywhere. Deliberately NOT a badge restating the eyebrow six lines above: a badge
           that repeats the headline is a badge doing nothing. -->
      <li>18+</li><li>No account, no email</li>
      <li>{'Available for iPhone' if store_line == STORE_ANSWER['READY_FOR_SALE'] else 'Coming to iPhone'}</li><li>Every chat labeled AI</li>
    </ul>
  </div>
  <figure class="lit" id="lit">
    <!-- The caption said "his opening line" with the name interpolated beside
         it — correct for exactly one hero and wrong for six of the ten now in
         the rotation. There is no gender in the seed and there does not need to
         be one: the byline names the writer, not the pronoun. -->
    <div class="lit-frame" id="lit-frame">{''.join(slides)}
      <!-- WCAG 2.2.2. Content that moves on its own for more than five seconds
           needs a way to stop it, and "we turn it off under Reduce Motion" is
           not that mechanism — it serves one group and leaves everyone else
           watching. Rendered by the page rather than injected by script so it
           exists even if hero.js never runs; hero.js is what gives it a job. -->
      <button type="button" class="lit-pause" id="lit-pause"
              aria-label="Pause the changing portrait" hidden></button>
    </div>
    <figcaption class="lit-controls" hidden>
      <button type="button" aria-label="Previous character" aria-controls="lit-frame">
        <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12H4m7-7-7 7 7 7"/></svg>
      </button>
      <span class="lit-position"></span>
      <button type="button" aria-label="Next character" aria-controls="lit-frame">
        <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16m-7-7 7 7-7 7"/></svg>
      </button>
      <span class="sr-only" role="status"></span>
    </figcaption>
  </figure>
</div></section>

<script>
/* Keep every real image URL in the markup. Without this enhancement the
   browser handles all portraits with ordinary lazy loading. */
(function(){{
  if(!('IntersectionObserver' in window)||!('loading' in HTMLImageElement.prototype))return;
  document.addEventListener('DOMContentLoaded',function(){{
    var m=document.querySelector('.marquee');
    // The rows move by transform, including one in reverse. Warm both
    // edges of the strip about five seconds ahead at full desktop speed.
    var tiles=new IntersectionObserver(function(entries){{
      entries.forEach(function(entry){{
        if(!entry.isIntersecting)return;
        entry.target.querySelector('img').loading='eager';
        tiles.unobserve(entry.target);
      }});
    }},{{root:m,rootMargin:'0px 200px'}});
    m.querySelectorAll('.mtile').forEach(function(tile){{tiles.observe(tile);}});
    new IntersectionObserver(function(entries){{
      m.classList.toggle('idle',!entries[entries.length-1].isIntersecting);
    }},{{rootMargin:'120px'}}).observe(m);

    // Only wake nearby rooms. Native lazy loading handles horizontal scroll.
    var rooms=new IntersectionObserver(function(entries){{
      entries.forEach(function(entry){{
        if(!entry.isIntersecting)return;
        entry.target.classList.add('nearby');
        rooms.unobserve(entry.target);
      }});
    }},{{rootMargin:'360px 0px'}});
    document.querySelectorAll('.band-strip').forEach(function(strip){{rooms.observe(strip);}});
  }});
  document.documentElement.classList.add('defer-portraits');
}})();
</script>
<div class="marquee" aria-hidden="true">{''.join(rows)}</div>

<section id="rooms" class="band-sec"><div class="wrap">
  <h2>Find someone to talk to</h2>
  <p class="sub">Browse the five rooms below. Each of the {total} characters has a voice, a temperament
  and a way of dodging a question. In Mythkin, we call them kin.</p>
  {''.join(bands)}
</div></section>

<section id="make"><div class="wrap">
  <!-- "Or invent somebody who never existed" was the heading here, and it
       described a corner of the feature as if it were the feature. Reported
       from the phone: the app "can create people that didn't exist ... but it's
       mostly about the characters that we already have listed, which are mostly
       based in realism or mythological people or historical figures, so it's
       not just about that, and they can create all of those as well if they
       think they can do it better than we did".
       That is three corrections in one sentence: the cast leads, the tool is
       not limited to invention, and the honest pitch for it is that it is the
       same tool we used. The heading now says what it does; the sub says what
       it is allowed to do. The limit it shares with ours lives in the refusals
       list and the FAQ below, not in the pitch. -->
  <h2>Create a character of your own</h2>
  <p class="sub">Start with the same tools we used to write the cast. Retell a legend from a different
  point of view or invent someone nobody has met yet.</p>
  <!-- MARKS, BECAUSE THE BOTTOM OF THIS PAGE HAD STOPPED BEING THE SAME PAGE.
       Above this line every section is paintings; from here down it was four
       text sections in a row — this grid, thirty-one set blurbs, the refusals
       and the FAQ — on one flat ground. Reported as "the bottom half of the
       website seems off", and that is the shape of it: not a bug in any one
       block, a page that runs out of pictures and does not change anything else
       to compensate.
       Stroked SVG in an ember disc, the same idiom the app's own rows use, and
       the ink is --on-tint because the disc IS the tint
       ([[accent-as-ink-on-its-own-tint]]). aria-hidden: each one repeats its own
       heading and adds nothing to a reader who cannot see it. -->
  <div class="feat">
    <div class="card"><span class="card-mark"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3.6h12a1 1 0 0 1 1 1v15.8l-7-4-7 4V4.6a1 1 0 0 1 1-1Z"/></svg></span><h3>Choose what they remember</h3>
      <p>Mention a book you love and a character can remember it the next time you talk.
      You can share memories across conversations.</p>
      <p>Open a memory to find the message it came from, correct a detail or delete it.</p></div>
    <div class="card"><span class="card-mark"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17.3 3.9 20.1 6.7 8.4 18.4 4 19.8l1.4-4.4L17.3 3.9Z"/><path d="M15.3 5.9l2.8 2.8"/></svg></span><h3>Give them a voice</h3>
      <!-- Both examples used to be invented people, which quietly repeated the
           heading's old mistake one level down: a historical figure and a god
           are the same three fields as a cottage witch.
           NAMED examples were drafted here and pulled — "Hypatia of Alexandria"
           and "a Norse goddess we never got to" both turned out to be ON the
           roster (Hypatia is seeded; so are Freyja, Skadi and Idun), so the
           copy would have advertised a gap that is not there. A KIND of
           character claims nothing a roster change can falsify. -->
      <p>A philosopher out of a footnote. A river god from your own county. A
      cottage witch who always has tea on. Set their warmth, humor, energy and
      candor. Write their backstory and their first line. Their portrait is
      painted the moment they exist.</p>
      <p>Or paint one from photographs of yourself, of someone who agreed, or of
      someone you have lost. The photos are deleted once the painting is done,
      and the kin stays private to you.</p></div>
    <div class="card"><span class="card-mark"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8.4h13.4"/><path d="M14.2 5.2 17.4 8.4l-3.2 3.2"/><path d="M20 15.6H6.6"/><path d="M9.8 12.4 6.6 15.6l3.2 3.2"/></svg></span><h3>Share a character</h3>
      <p>Publish a character so other people can chat with them.
      You can see how many people do, but their conversations stay private from you.</p>
      <p>When you chat with a character someone else created, the author can’t read your messages either.</p></div>
    <div class="card"><span class="card-mark"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11.4 4.6 6.8 8.3H3.6v7.4h3.2l4.6 3.7V4.6Z"/><path d="M15.4 9.2a4 4 0 0 1 0 5.6"/><path d="M18.1 6.5a7.8 7.8 0 0 1 0 11"/></svg></span><h3>Hear their first words</h3>
      <p>Tap a character’s greeting to hear the voice we chose for them.</p>
      <p>You decide when to listen. Audio never starts on its own.</p></div>
  </div>
</div></section>

<section id="collections"><div class="wrap">
  <h2>Explore {ncoll} collections</h2>
  <p class="sub">Meet the minds behind a philosophy, the cast of a favorite book or the rulers of an ancient city.</p>
  <div class="setlist">{sets}</div>
  {setrest}
</div></section>

<!-- TWO WAYS IN THAT THE STUDIO CARD PROMISED AND THIS PAGE NEVER MENTIONED
     (found 2026-09-04: the card said "Start a Hearth" and "44 stories", the
     page said neither, and the 44 was already counted by this generator and
     thrown away). Every number here is derived: {stories} from the seed,
     the Hearth cap from config.py's group_max_kin (routes.py enforces it),
     the titles from the seed. Neither feature is Plus-gated — the Hearth
     route checks a CLIENT capability ("can this app render a room"), not a
     plan, and stories list and read without one; only publishing a story
     as shared requires Plus (_require_plus_to_publish). -->
<section id="together"><div class="wrap">
  <h2>Bring characters together</h2>
  <p class="sub">Start a group chat or follow a story chapter by chapter. Both are included in the free plan.</p>
  <div class="feat">
    <div class="card"><span class="card-mark"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3c1.6 3 5 5.2 5 9.2a5 5 0 0 1-10 0c0-2 1-3.2 1-3.2s.4 2.2 2 2.2c0-3 2-5.2 2-8.2Z"/></svg></span><h3>Start a Hearth</h3>
      <p>Invite two to {_w(L['settings']['group_max_kin'])} characters into a shared chat called a Hearth.
      They reply to you and to each other. Ask a question and see where they disagree.</p></div>
    <div class="card"><span class="card-mark"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h7a2 2 0 0 1 2 2v13a2 2 0 0 0-2-2H4V5Z"/><path d="M20 5h-7a2 2 0 0 0-2 2v13a2 2 0 0 1 2-2h7V5Z"/></svg></span><h3>{stories} stories to step into</h3>
      <p>Explore {titles_line} with characters from Mythkin. With Plus,
      you can also share stories you write with other readers.</p></div>
  </div>
</div></section>

<!-- A SCREENSHOT IS A CLAIM. These are captures of the RUNNING app, posed by
     clicking what a user clicks (mythkin-app/tools/site_shots.py, pointed at
     the live API): the reply in the chat shot is whatever the model actually
     wrote, and any count on any screen is whatever the server held. Nothing is
     mocked and nothing may be retouched.
     RE-SHOOT WHEN THE INTERFACE CHANGES, and bump SHOT_V below — a screenshot
     of a build that no longer exists is a false claim rather than a stale
     asset, and a cache still serving the old one makes it a durable one.
     BOTH SCHEMES SHIP, and the swap is CSS rather than a <picture> with a
     prefers-color-scheme <source>: this page has an explicit theme picker, and
     a <picture> resolves before any attribute on <html> is read, so it would
     hand a reader who PICKED Dark the light screenshots. See .shot .pic in
     style.css. -->
<section id="screens"><div class="wrap">
  <h2>Inside Mythkin</h2>
  <p class="sub">See the characters, read a conversation and explore the app in light or dark mode.</p>
  <div class="shots">{shots}</div>
</div></section>

<section id="safety-short" class="safety"><div class="wrap">
  <div class="safety-grid">
    <div>
      <h2>What Mythkin will not do</h2>
      <p class="sub">Companion apps have a bad name for good reasons. These are
      the lines we drew.</p>
      <!-- SAME RULE AS SECTION_NOTE["Scripture"] ABOVE: no corpus is named
           here. This read "figures from the Hebrew Bible and the Gospels" over
           a room that also holds Siddhartha Gautama, Gargi Vachaknavi and Asiya
           bint Muzahim. Say WHERE THEY COME FROM generically, as the app's own
           ROOM_NOTE does, or say nothing. -->
      <p class="sub" style="margin:0">Mythkin is 18+.
      <a href="safety.html">The full safety page</a> sets out what
      happens when a conversation turns to self-harm.</p>
    </div>
    <ul class="refusals">
      <li>No sexual content — not as a tier, not as an unlock, not for verified adults.</li>
      <li>No characters who are minors, or written to read as under 18.</li>
      <li>No living public figures, and nobody who died in 1950 or later.</li>
      <li>No streaks, no guilt notifications, no character that acts hurt when you leave.</li>
      <li>No character that claims to be a person, a doctor or a therapist.</li>
    </ul>
  </div>
</div></section>

<section id="faq"><div class="wrap">
  <h2>Questions</h2>
  <div class="faq-section">{faq_html}</div>
</div></section>

</main>

<footer class="site"><div class="wrap">
  <span>&copy; HyperSage AI Labs LLC</span>
  <a href="privacy.html">Privacy</a>
  <a href="terms.html">Terms</a>
  <a href="support.html">Support</a>
  <a href="safety.html">Safety</a>
  <a href="https://hypersage.ai/">More from HyperSage</a>
</div></footer>

<script>
(function(){{
  var r=document.documentElement;
  function paint(v){{
    var bs=document.querySelectorAll('#themepick button');
    for(var i=0;i<bs.length;i++)
      bs[i].setAttribute('aria-pressed',String(bs[i].dataset.themeSet===v));
  }}
  var cur=null; try{{cur=localStorage.getItem('mythkin.theme')}}catch(e){{}}
  paint(cur==='light'||cur==='dark'?cur:'system');
  document.addEventListener('click',function(ev){{
    var b=ev.target.closest?ev.target.closest('#themepick button'):null;
    if(!b)return;
    var v=b.dataset.themeSet;
    /* Choosing System REMOVES the key rather than storing a third value, so the
       page goes back to following the OS — including when the OS flips at
       sunset. */
    if(v==='system'){{delete r.dataset.theme;
      try{{localStorage.removeItem('mythkin.theme')}}catch(e){{}}}}
    else {{r.dataset.theme=v;
      try{{localStorage.setItem('mythkin.theme',v)}}catch(e){{}}}}
    paint(v);
  }});
}})();
</script>
<script>
/* THE HERO ROTATES. Progressive enhancement all the way down: every slide is
   already in the HTML with the first one carrying `.on`, so with this script
   removed the page is exactly what it was — one composed portrait — rather
   than an empty frame waiting on JS. */
(function(){{
  var frame=document.getElementById('lit-frame');
  if(!frame)return;
  var slides=frame.querySelectorAll('.slide');
  if(slides.length<2)return;
  var btn=document.getElementById('lit-pause');
  var controls=document.querySelector('.lit-controls');
  var position=controls.querySelector('.lit-position');
  var status=controls.querySelector('[role="status"]');
  var revision=0,requested=0;
  var reduce=matchMedia('(prefers-reduced-motion: reduce)');
  var i=0,timer,fade,paused=false,hover=false,focused=false,visible=!('IntersectionObserver' in window);

  function moving(){{
    return visible && !paused && !hover && !focused && !document.hidden && !reduce.matches;
  }}
  // Manual browsing stays on the chosen introduction until Resume.
  async function advance(direction=1,manual=false){{
    var order=++revision;
    if(manual){{
      paused=true;
      sync();
    }}
    // Count rapid requests from the last destination, even while decoding.
    requested=((manual?requested:i)+direction+slides.length)%slides.length;
    for(var step=0;step<slides.length;step++){{
      var n=(requested+step*direction+slides.length)%slides.length;
      if(n===i)break;
      var image=slides[n].querySelector('img');
      image.loading='eager';
      try{{
        if(image.decode)await image.decode();
      }}catch(error){{
        if(order!==revision)return;
        continue;
      }}
      if(order!==revision)return;
      if(!manual && !moving() && slides[i].querySelector('img').naturalWidth){{
        requested=i;
        return;
      }}
      if(!image.complete || !image.naturalWidth)continue;
      var old=slides[i];
      old.classList.remove('on');
      old.setAttribute('aria-hidden','true');
      i=n;
      slides[i].classList.add('on');
      slides[i].removeAttribute('aria-hidden');
      // Only the picture dissolves. The quote and room label never double up.
      if(fade)fade.cancel();
      if(old.animate && !reduce.matches){{
        fade=old.animate([{{opacity:1,zIndex:2}},{{opacity:0,zIndex:2}}],
          {{duration:240,easing:'cubic-bezier(.42,0,.22,1)'}});
      }}
      break;
    }}
    requested=i;
    if(manual){{
      var quote=slides[i].querySelector('.quote');
      status.textContent=quote.querySelector('b').textContent+' — '+quote.querySelector('p').textContent;
    }}
    sync();
  }}
  function sync(){{
    clearTimeout(timer);
    position.textContent=(i+1)+' / '+slides.length;
    if(moving()){{
      slides[(i+1)%slides.length].querySelector('img').loading='eager';
      timer=setTimeout(advance,{HERO_MS});
    }}else if(fade && (reduce.matches || document.hidden || !visible))fade.cancel();
    btn.hidden=reduce.matches;
    btn.dataset.state=paused?'paused':'playing';
    btn.setAttribute('aria-label',
      paused?'Resume the changing portrait':'Pause the changing portrait');
  }}
  controls.hidden=false;
  controls.querySelectorAll('button').forEach(function(button,index){{
    button.addEventListener('click',function(){{advance(index?1:-1,true);}});
  }});
  controls.addEventListener('keydown',function(e){{
    if(e.altKey || e.metaKey || e.ctrlKey || e.shiftKey)return;
    if(e.key!=='ArrowLeft' && e.key!=='ArrowRight')return;
    e.preventDefault();
    advance(e.key==='ArrowLeft'?-1:1,true);
  }});
  // A scroll, pinch or tap on the pause button belongs to the browser.
  var start;
  frame.addEventListener('touchstart',function(e){{
    start=e.touches.length===1 && !e.target.closest('button') ? e.touches[0] : null;
  }},{{passive:true}});
  frame.addEventListener('touchcancel',function(){{start=null;}});
  frame.addEventListener('touchend',function(e){{
    if(!start)return;
    var end=e.changedTouches[0], dx=end.clientX-start.clientX, dy=end.clientY-start.clientY;
    start=null;
    if(!e.touches.length && Math.abs(dx)>42 && Math.abs(dx)>2*Math.abs(dy))
      advance(dx<0?1:-1,true);
  }},{{passive:true}});
  frame.addEventListener('pointerenter',function(e){{
    if(e.pointerType!=='touch'){{hover=true;sync();}}
  }});
  frame.addEventListener('pointerleave',function(){{hover=false;sync();}});
  frame.parentElement.addEventListener('focusin',function(){{focused=true;sync();}});
  frame.parentElement.addEventListener('focusout',function(){{focused=false;sync();}});
  document.addEventListener('visibilitychange',sync);
  if(reduce.addEventListener)reduce.addEventListener('change',sync);
  else reduce.addListener(sync);
  btn.addEventListener('click',function(){{
    paused=!paused;
    hover=focused=false;
    sync();
  }});
  if('IntersectionObserver' in window){{
    new IntersectionObserver(function(entries){{
      visible=entries[entries.length-1].isIntersecting;
      sync();
    }}).observe(frame);
  }}
  var first=slides[0].querySelector('img');
  first.addEventListener('error',function(){{advance();}},{{once:true}});
  if(first.complete&&!first.naturalWidth)advance();
  else sync();
}})();
</script>
</body>
</html>
"""


# --------------------------------------------------------------------- assets
def export_portraits(kin: list[dict], src_dir: Path, dst: Path,
                     wanted: set[str]) -> set[str]:
    """Copy the 256px portraits the page references, and a 512 for each hero slide.

    Only the referenced ids, because this repo's Pages deploy is size-fragile —
    the deploy step is killed at exactly 10:00 and the payload has been cut
    once already.

    The referenced set is now the WHOLE roster, because the marquee is: ~2.6MB
    of 256px portraits against sibling folders already carrying 6-8MB
    (quietoak 8.5, gemburrow 8.1), so the budget is not the constraint the
    docstring above was written against. What that note still buys is the rule
    that nothing ships unless the page asks for it — `wanted` is parsed back out
    of the built HTML, so an orphan is impossible by construction.
    """
    from PIL import Image
    dst.mkdir(parents=True, exist_ok=True)
    for old in dst.glob("*.jpg"):
        old.unlink()
    written = set()
    for k in kin:
        kid = k["id"]
        if kid not in wanted:
            continue
        src = src_dir / "256" / f"{kid}.jpg"
        if not src.exists():
            continue
        shutil.copy2(src, dst / f"{kid}.jpg")
        written.add(kid)
    # One 512 per hero slide, not one for the page. Re-encoded rather than
    # copied so a 37KB master does not become the thing that decides how fast
    # the largest element on the page paints.
    for kid in HERO_CAST:
        big = src_dir / "512" / f"{kid}.jpg"
        if not big.exists():
            continue
        im = Image.open(big).convert("RGB")
        im.save(dst / f"{kid}@512.jpg", "JPEG", quality=86, optimize=True)
    return written


def export_shots(light: Path | None, dark: Path | None, dst: Path) -> int:
    """PNG captures -> JPGs at the size the page declares.

    ONLY THE ONES THE PAGE SHOWS, and nothing else left behind. site_shots.py
    writes five screens and the gallery shows three, so this used to export all
    ten and 03-kin/05-story sat in screens/ unreferenced for a month: still
    served, still indexable, and a picture of a build that no longer exists is
    a claim whether or not a page links it. Same rule as export_portraits.
    """
    from PIL import Image
    if not light:
        return 0
    keys = {k for k, _, _ in SHOTS}
    dst.mkdir(parents=True, exist_ok=True)
    for old in dst.glob("*.jpg"):
        if old.stem.removesuffix("-dark") not in keys:
            old.unlink()
    n = 0
    for src_dir in (light, dark):
        if not src_dir or not src_dir.exists():
            continue
        for png in sorted(src_dir.glob("*.png")):
            if png.stem.removesuffix("-dark") not in keys:
                continue
            im = Image.open(png).convert("RGB")
            out = dst / (png.stem + ".jpg")
            im.save(out, "JPEG", quality=82, optimize=True, progressive=True)
            n += 1
    return n


# ----------------------------------------------------------------------- main
def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--check", action="store_true",
                    help="fail if index.html differs from what the roster implies")
    ap.add_argument("--shots", help="directory of light-scheme PNG captures")
    ap.add_argument("--shots-dark", help="directory of dark-scheme PNG captures")
    ap.add_argument("--api-ref", help="mythkin-api commit to read instead of "
                    "API_REF (to preview a deploy; move API_REF to commit it)")
    ap.add_argument("--verify-live", action="store_true",
                    help=f"also compare every plan number against {PLANS_URL}")
    args = ap.parse_args()
    if args.api_ref:
        global API_REF
        API_REF = args.api_ref

    kin = load_roster()
    colls = load_collections()
    stories = count_stories()
    art_dir = APP / "art" / "kin"
    have_art = {p.stem for p in (art_dir / "256").glob("*.jpg")}

    # Painted-only, to agree with the page. The unfiltered version printed a
    # room census the page does not render and cannot support.
    painted = [k for k in kin if k["id"] in have_art]
    by_section: dict[str, list[dict]] = {}
    for k in painted:
        by_section.setdefault(k.get("section", "Storybook"), []).append(k)
    waiting = [k["id"] for k in kin if k["id"] not in have_art]

    store_line, store_state = store_answer()
    page = build_html(kin, colls, have_art, stories, store_line)
    if args.verify_live and verify_live(load_limits()):
        return 1

    # THE EXPORT SET IS READ BACK OUT OF THE PAGE, not recomputed from the same
    # inputs a second time. Deriving it independently drifted immediately — the
    # marquee draws from an alphabetical slice while MARQUEE_IDS is a hand-picked
    # list, so a lead kin outside the first slice was exported and never
    # referenced. Parsing the built HTML makes "what ships" and "what the page
    # asks for" the same set by construction.
    referenced = {m.group(1) for m in re.finditer(r'src="kin/([a-z0-9_]+)\.jpg"', page)}
    target = OUT / "index.html"

    if args.check:
        if not target.exists():
            print("STALE: index.html does not exist")
            return 1
        current = target.read_text()
        if current != page:
            print("STALE: mythkin/index.html disagrees with the roster.")
            print(f"  roster now: {len(kin)} kin, "
                  f"{ {s: len(v) for s, v in by_section.items()} }")
            print(f"  collections: {len(colls)}   stories: {stories}")
            print("  run: python3 tools/build_mythkin.py")
            return 1
        missing = sorted(i for i in referenced
                         if not (OUT / "kin" / f"{i}.jpg").exists())
        if missing:
            print(f"STALE: {len(missing)} referenced portraits are not exported: "
                  f"{missing[:6]}")
            return 1
        # `{len(kin)} kin` here read 284 while the page it had just verified said
        # 254 everywhere — a green line printing the number the page is
        # deliberately NOT using. Report both, in the order the page cares about.
        print(f"OK: page matches the roster ({len(painted)} painted of "
              f"{len(kin)} seeded, {len(colls)} "
              f"collections, {stories} stories; mythkin-api@{API_REF[:8]}, "
              f"store {store_state})")
        return 0

    wrote = export_portraits(kin, art_dir, OUT / "kin", referenced)
    # Only if the page actually references them. The screenshot gallery was
    # removed — the cast is what sells this product, not chrome — and 10 orphan
    # JPGs is 1.2MB of a size-fragile Pages deploy carrying nothing.
    wants_shots = 'screens/' in page
    nshots = export_shots(Path(args.shots) if args.shots and wants_shots else None,
                          Path(args.shots_dark) if args.shots_dark and wants_shots else None,
                          OUT / "screens")
    target.write_text(page)

    print(f"roster      {len(painted)} painted of {len(kin)} seeded  "
          f"{ {s: len(by_section.get(s, [])) for s in SECTION_ORDER} }")
    print(f"backend     mythkin-api@{API_REF[:8]} (git show, not the working tree)")
    print(f"collections {len(colls)}")
    print(f"store       {store_state} (from fleet/state/current.json)")
    print(f"stories     {stories}")
    print(f"portraits   {len(wrote)} exported to mythkin/kin/")
    if nshots:
        print(f"screens     {nshots} JPGs written to mythkin/screens/")
    print(f"page        {len(page) // 1024}KB -> {target}")
    if waiting:
        # NOT a failure: art lands after the seed entry, routinely. But it
        # must be SAID, or "254" quietly becomes the number nobody
        # remembers was ever supposed to be 284.
        print(f"waiting     {len(waiting)} seeded kin have no portrait yet "
              f"and are held off the page: {', '.join(sorted(waiting)[:6])}"
              + (" ..." if len(waiting) > 6 else ""))
    missing = sorted(i for i in referenced if i not in wrote)
    if missing:
        print(f"WARNING: {len(missing)} referenced ids had no art: {missing[:8]}")
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
