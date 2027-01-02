#!/usr/bin/env python3
"""Dependency-free static quality checks for the portfolio website."""
from __future__ import annotations

import json
import posixpath
import re
import sys
import xml.etree.ElementTree as ET
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit

from build_homepage_css import SOURCES as HOMEPAGE_CSS_SOURCES, build_bundle

ROOT = Path(__file__).resolve().parents[1]
PUBLIC_PAGES = ["index.html", "about.html", "projects.html", "labs.html", "dashboard.html", "analytics.html", "architecture.html", "technologies.html", "playground.html", "algorithms.html", "data-structures.html", "timeline.html", "contrast.html", "ml-lab.html", "neural-lab.html", "workbench.html", "nexa-machine.html", "storyspace.html", "mac-os.html", "metro-dash.html", "journey.html", "focus.html", "notebook.html", "deep-dives.html", "changelog.html", "gallery.html", "dimension.html", "contact.html", "resume.html", "live.html"]
ALL_PAGES = PUBLIC_PAGES + ["404.html", "offline.html"]
errors: list[str] = []
passed = 0


def check(condition: bool, message: str) -> None:
    global passed
    if condition:
        passed += 1
    else:
        errors.append(message)


class PageAudit(HTMLParser):
    def __init__(self, path: str) -> None:
        super().__init__(convert_charrefs=True)
        self.path = path
        self.ids: set[str] = set()
        self.duplicates: set[str] = set()
        self.references: list[tuple[str, str]] = []
        self.aria_refs: list[tuple[str, str]] = []
        self.buttons_without_type = 0
        self.inputs_without_name = 0
        self.controls_without_aria_name: list[str] = []
        self.label_targets: set[str] = set()
        self.images_without_alt = 0
        self.external_blank_without_rel = 0
        self.main_count = 0
        self.h1_count = 0
        self.has_title = False
        self.has_description = False
        self.has_canonical = False
        self.meta_names: set[str] = set()
        self.meta_properties: set[str] = set()
        self.robots = ""
        self.tag_stack: list[str] = []
        self.tag_mismatches: list[str] = []
        self.heading_levels: list[int] = []

    VOID_TAGS = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"}

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag not in self.VOID_TAGS:
            self.tag_stack.append(tag)
        if len(tag) == 2 and tag[0] == "h" and tag[1] in "123456":
            self.heading_levels.append(int(tag[1]))
        data = {key.lower(): (value or "") for key, value in attrs}
        element_id = data.get("id", "")
        if element_id:
            if element_id in self.ids:
                self.duplicates.add(element_id)
            self.ids.add(element_id)

        if tag == "main":
            self.main_count += 1
        elif tag == "h1":
            self.h1_count += 1
        elif tag == "title":
            self.has_title = True
        elif tag == "button":
            if data.get("type", "").lower() not in {"button", "submit", "reset"}:
                self.buttons_without_type += 1
        elif tag in {"input", "textarea", "select"}:
            if data.get("type", "").lower() != "hidden" and not (
                data.get("aria-label") or data.get("aria-labelledby") or data.get("title")
            ):
                self.controls_without_aria_name.append(data.get("id", ""))
        elif tag == "img" and "alt" not in data:
            self.images_without_alt += 1

        if tag == "label" and data.get("for"):
            self.label_targets.add(data["for"])

        if tag == "meta":
            name = data.get("name", "").lower()
            prop = data.get("property", "").lower()
            if name:
                self.meta_names.add(name)
            if prop:
                self.meta_properties.add(prop)
            if name == "description" and data.get("content", "").strip():
                self.has_description = True
            if name == "robots":
                self.robots = data.get("content", "")
        if tag == "link" and "canonical" in data.get("rel", "").lower().split():
            self.has_canonical = True

        if tag == "a":
            if data.get("href"):
                self.references.append(("link", data["href"]))
            if data.get("target", "").lower() == "_blank":
                rel = set(data.get("rel", "").lower().split())
                if not {"noopener", "noreferrer"}.issubset(rel):
                    self.external_blank_without_rel += 1
        elif tag in {"script", "img"} and data.get("src"):
            self.references.append((tag, data["src"]))
        elif tag == "link" and data.get("href"):
            self.references.append(("asset", data["href"]))

        for attr in ("aria-controls", "aria-labelledby", "aria-describedby"):
            if data.get(attr):
                self.aria_refs.append((attr, data[attr]))

    def handle_startendtag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        depth = len(self.tag_stack)
        self.handle_starttag(tag, attrs)
        del self.tag_stack[depth:]

    def handle_endtag(self, tag: str) -> None:
        if tag in self.VOID_TAGS:
            return
        if self.tag_stack and self.tag_stack[-1] == tag:
            self.tag_stack.pop()
        elif tag in self.tag_stack:
            self.tag_mismatches.append(f"</{tag}> closes unclosed <{self.tag_stack[-1]}>")
            while self.tag_stack and self.tag_stack[-1] != tag:
                self.tag_stack.pop()
            if self.tag_stack:
                self.tag_stack.pop()
        else:
            self.tag_mismatches.append(f"stray </{tag}>")


def load_page(path: str) -> PageAudit:
    parser = PageAudit(path)
    try:
        parser.feed((ROOT / path).read_text(encoding="utf-8"))
        parser.close()
        parser.inputs_without_name = sum(
            1 for control_id in parser.controls_without_aria_name
            if not control_id or control_id not in parser.label_targets
        )
    except Exception as exc:
        errors.append(f"{path}: HTML parser error: {exc}")
    return parser


parsers = {path: load_page(path) for path in ALL_PAGES}
for path, page in parsers.items():
    check(not page.duplicates, f"{path}: duplicate IDs: {', '.join(sorted(page.duplicates))}")
    check(page.main_count == 1, f"{path}: expected one <main>, found {page.main_count}")
    check(page.h1_count == 1, f"{path}: expected one <h1>, found {page.h1_count}")
    check(not page.tag_mismatches and not page.tag_stack, f"{path}: unbalanced HTML tags: {'; '.join(page.tag_mismatches[:3])} unclosed={page.tag_stack[-3:]}")
    check(all(b <= a + 1 for a, b in zip(page.heading_levels, page.heading_levels[1:])), f"{path}: heading levels skip a rank: {page.heading_levels}")
    check(page.buttons_without_type == 0, f"{path}: {page.buttons_without_type} button(s) missing an explicit type")
    check(page.inputs_without_name == 0, f"{path}: {page.inputs_without_name} form control(s) missing an accessible name")
    for label_target in page.label_targets:
        check(label_target in page.ids, f"{path}: label references missing control ID '{label_target}'")
    check(page.images_without_alt == 0, f"{path}: {page.images_without_alt} image(s) missing alt text")
    check(page.external_blank_without_rel == 0, f"{path}: target=_blank link missing rel=noopener noreferrer")

    for attr, values in page.aria_refs:
        for value in values.split():
            check(value in page.ids, f"{path}: {attr} references missing ID '{value}'")

    for kind, href in page.references:
        parsed = urlsplit(href)
        if parsed.scheme or parsed.netloc or href.startswith(("data:", "javascript:")):
            continue
        target_path = unquote(parsed.path)
        if not target_path:
            resolved = path
        elif target_path.startswith("/"):
            resolved = target_path.lstrip("/")
        else:
            resolved = posixpath.normpath(posixpath.join(posixpath.dirname(path), target_path))
        if resolved in {"", "."}:
            resolved = "index.html"
        if resolved.endswith("/"):
            resolved += "index.html"
        target = ROOT / resolved
        check(target.is_file(), f"{path}: broken local {kind} reference '{href}' (expected {resolved})")
        if target.is_file() and parsed.fragment and target.suffix.lower() == ".html":
            target_page = parsers.get(resolved)
            if target_page is None:
                target_page = load_page(resolved)
            fragment = unquote(parsed.fragment)
            check(fragment in target_page.ids, f"{path}: broken fragment '{href}'")

# The completed-project record has a stable, directly addressable anchor.
project_anchor_ids = {"nexa-machine", "storyspace", "mac-os", "metro-dash"}
project_page = parsers["projects.html"]
for anchor in project_anchor_ids:
    check(anchor in project_page.ids, f"projects.html: missing shareable project anchor #{anchor}")

focus_page = parsers["focus.html"]
for anchor in ("systems", "software", "ai", "interfaces"):
    check(anchor in focus_page.ids, f"focus.html: missing homepage destination anchor #{anchor}")

# The project page has an explicit implementation breakdown and separate future-work section.
for anchor in ("build-notes", "next-projects"):
    check(anchor in project_page.ids, f"projects.html: missing section anchor #{anchor}")
for path in PUBLIC_PAGES:
    page = parsers[path]
    check(page.has_title, f"{path}: missing <title>")
    check(page.has_description, f"{path}: missing meta description")
    check(page.has_canonical, f"{path}: missing canonical URL")
    check("og:title" in page.meta_properties, f"{path}: missing Open Graph title")
    check("og:description" in page.meta_properties, f"{path}: missing Open Graph description")
    check("og:url" in page.meta_properties, f"{path}: missing Open Graph URL")
    check("twitter:card" in page.meta_names, f"{path}: missing Twitter card metadata")
    check("og:image" in page.meta_properties, f"{path}: missing Open Graph image")
    check("twitter:image" in page.meta_names, f"{path}: missing Twitter image")
    check("twitter:title" in page.meta_names, f"{path}: missing Twitter title")
    check("twitter:description" in page.meta_names, f"{path}: missing Twitter description")

check("noindex" in parsers["404.html"].robots.lower(), "404.html: expected noindex metadata")
check("noindex" in parsers["offline.html"].robots.lower(), "offline.html: expected noindex metadata")
check("LEARNING PATH" not in (ROOT / "projects.html").read_text(encoding="utf-8"), "projects.html: placeholder learning paths must not be presented as project cards")

try:
    sitemap = ET.parse(ROOT / "sitemap.xml").getroot()
    locations = {
        item.text.strip()
        for item in sitemap.findall(".//{http://www.sitemaps.org/schemas/sitemap/0.9}loc")
        if item.text and item.text.strip()
    }
    expected_suffixes = ["/Portfolio-Website/"] + [
        f"/Portfolio-Website/{path}" for path in PUBLIC_PAGES[1:]
    ]
    for suffix in expected_suffixes:
        check(any(location.endswith(suffix) for location in locations), f"sitemap.xml: missing {suffix}")
    check(not any(location.endswith("/404.html") for location in locations), "sitemap.xml: 404 page must not be indexed")
    check(not any(location.endswith("/offline.html") for location in locations), "sitemap.xml: offline fallback must not be indexed")
except Exception as exc:
    errors.append(f"sitemap.xml: could not parse sitemap: {exc}")

def relative_luminance(color: str) -> float:
    channels = [int(color[index : index + 2], 16) / 255 for index in (1, 3, 5)]
    linear = [
        value / 12.92 if value <= 0.04045 else ((value + 0.055) / 1.055) ** 2.4
        for value in channels
    ]
    return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2]


def contrast_ratio(foreground: str, background: str) -> float:
    first, second = relative_luminance(foreground), relative_luminance(background)
    return (max(first, second) + 0.05) / (min(first, second) + 0.05)


def css_color(block: str, variable: str) -> str | None:
    match = re.search(rf"--{re.escape(variable)}:\s*(#[0-9a-fA-F]{{6}})", block)
    return match.group(1) if match else None


try:
    css = (ROOT / "style.css").read_text(encoding="utf-8")
    check(css.count("{") == css.count("}"), "style.css: unbalanced curly braces")

    theme_blocks = [
        ("dark", re.search(r":root\s*\{([^}]*)\}", css)),
        ("light", re.search(r'html\[data-theme="light"\]\s*\{([^}]*)\}', css)),
    ]
    for theme_name, match in theme_blocks:
        check(match is not None, f"style.css: missing {theme_name} theme tokens")
        if not match:
            continue
        block = match.group(1)
        background = css_color(block, "bg")
        check(background is not None, f"style.css: {theme_name} theme is missing its background token")
        if not background:
            continue
        for token in ("text", "muted", "subtle", "accent", "cool"):
            foreground = css_color(block, token)
            readable = bool(foreground and contrast_ratio(foreground, background) >= 4.5)
            check(readable, f"style.css: {theme_name} --{token} contrast is below 4.5:1")

    coarse_present = bool(re.search(r"@media\s*\(hover:none\)\s*,\s*\(pointer:coarse\)\s*\{", css))
    check(coarse_present, "style.css: missing coarse-pointer touch-target rules")
    for selector, label in (
        (r"\.filter-button", ".filter-button"),
        (r"\.theme-button,\.copy-email", ".theme-button / .copy-email"),
    ):
        rules = re.findall(selector + r"\s*\{([^}]*)\}", css)
        heights = [
            int(match.group(1))
            for rule in rules
            if (match := re.search(r"min-height:\s*(\d+)px", rule))
        ]
        check(any(height >= 40 for height in heights), f"style.css: {label} touch target is smaller than 40px")
    back_top_rules = re.findall(r"\.back-top\s*\{([^}]*)\}", css)
    touch_size = any(
        all(
            (match := re.search(rf"{dimension}:\s*(\d+)px", rule))
            and int(match.group(1)) >= 44
            for dimension in ("width", "height")
        )
        for rule in back_top_rules
    )
    check(touch_size, "style.css: back-to-top touch target is smaller than 44px")
except Exception as exc:
    errors.append(f"style.css: could not read stylesheet: {exc}")

try:
    script = (ROOT / "script.js").read_text(encoding="utf-8")
    check("addEventListener('pageshow'" in script, "script.js: missing back-forward cache transition reset")
    check("new URLSearchParams(window.location.search)" in script, "script.js: project filters are not initialized from the URL")
    check("url.searchParams.set('category',category)" in script, "script.js: selected project filter is not shareable")
    check("addEventListener('popstate'" in script, "script.js: project filters do not respond to browser history navigation")
except Exception as exc:
    errors.append(f"script.js: could not read script: {exc}")

home_html = (ROOT / "index.html").read_text(encoding="utf-8")
check("home-work-question" in home_html, "index.html: featured projects must explain the question behind each build")
check("showcase-projects" in home_html or "home-art-label" in home_html, "index.html: hero project shortcuts are missing")
check("home-card-bottom" in home_html, "index.html: project cards must have clear calls to action")
check(home_html.count('class="home-work-item home-work-') == 4, "index.html: expected four featured project cards")
for project_page in ("nexa-machine.html", "storyspace.html", "mac-os.html", "metro-dash.html"):
    check(f'href="{project_page}"' in home_html, f"index.html: missing featured project link to {project_page}")
check('id="projectTabMetro"' in home_html and 'data-project="metro"' in home_html
      and 'id="projectPanelMetro"' in home_html and 'data-project-panel="metro"' in home_html
      and "Four flagships." in home_html and "metro-scene" in home_html,
      "index.html: Metro Dash 3D fourth flagship tab/panel missing")
check("project-visual-metro" in (ROOT / "home-depth.css").read_text(encoding="utf-8")
      and "metro-track" in (ROOT / "home-depth.css").read_text(encoding="utf-8"),
      "home-depth.css: Metro Dash flagship visual missing")
case_css = (ROOT / "case-study.css").read_text(encoding="utf-8")
for project_page in ("nexa-machine.html", "storyspace.html", "mac-os.html", "metro-dash.html"):
    project_html = (ROOT / project_page).read_text(encoding="utf-8")
    check('href="case-study.css?v=20261226-3"' in project_html, f"{project_page}: missing case-study 5.0 stylesheet")
    check('id="depth"' in project_html and 'href="#depth"' in project_html, f"{project_page}: missing engineering depth section")
    check('class="depth-diagram reveal"' in project_html and 'role="img"' in project_html, f"{project_page}: depth architecture diagram missing or unlabelled")
    check('class="depth-table"' in project_html and "Decisions I would defend in a design review" in project_html, f"{project_page}: depth trade-offs table missing")
    check('class="depth-evidence reveal"' in project_html, f"{project_page}: depth evidence strip missing")
check(case_css.count("{") == case_css.count("}"), "case-study.css: unbalanced curly braces")
check('"./case-study.css"' in (ROOT / "sw.js").read_text(encoding="utf-8"), "sw.js: case-study stylesheet must be cached offline")
metro_html = (ROOT / "metro-dash.html").read_text(encoding="utf-8")
check('class="case-study case-metro"' in metro_html and "body.case-metro{--case-accent:var(--aurora-amber)}" in case_css, "metro-dash.html: missing amber case-study accent")
check(all(token in metro_html for token in ("Dhaka Metro", "45 commits", "in-memory", "Node leaderboard API", "Honest limit")), "metro-dash.html: missing researched facts or honest limit")
check('href="metro-dash.html"' in (ROOT / "projects.html").read_text(encoding="utf-8"), "projects.html: Metro Dash card must link to its case study")
check('href="focus.html"' in home_html, "index.html: Focus page must be discoverable from the homepage")
check('href="notebook.html"' in home_html, "index.html: Notebook page must be discoverable from the homepage")
check('href="data-structures.html"' in home_html, "index.html: Data Structures Lab must be discoverable from the homepage")
check("focus.html" in (ROOT / "script.js").read_text(encoding="utf-8"), "script.js: Focus page is missing from quick navigation")
check("notebook.html" in (ROOT / "script.js").read_text(encoding="utf-8"), "script.js: Notebook page is missing from quick navigation")
check("dashboard.html" in (ROOT / "script.js").read_text(encoding="utf-8"), "script.js: Dashboard page is missing from quick navigation")
check("architecture.html" in (ROOT / "script.js").read_text(encoding="utf-8"), "script.js: Architecture Explorer is missing from navigation")
check("playground.html" in (ROOT / "script.js").read_text(encoding="utf-8"), "script.js: CPU Playground is missing from navigation")
check("analytics.html" in (ROOT / "script.js").read_text(encoding="utf-8"), "script.js: Portfolio Insights is missing from navigation")
check("data-structures.html" in (ROOT / "script.js").read_text(encoding="utf-8"), "script.js: Data Structures Lab is missing from navigation and command palette")
check("timeline.html" in (ROOT / "script.js").read_text(encoding="utf-8"), "script.js: Engineering Timeline is missing from navigation and command palette")
check("contrast.html" in (ROOT / "script.js").read_text(encoding="utf-8"), "script.js: Contrast Studio is missing from navigation and command palette")
check("workbench.html" in (ROOT / "script.js").read_text(encoding="utf-8"), "script.js: Workbench is missing from shared navigation")
check('href="contrast.html"' in (ROOT / "index.html").read_text(encoding="utf-8"), "index.html: Contrast Studio is missing from the interactive lab links")
check("architecture.html" in (ROOT / "script.js").read_text(encoding="utf-8"), "script.js: Architecture Explorer is missing from shared navigation and command palette")
for path in ALL_PAGES:
    page_text = (ROOT / path).read_text(encoding="utf-8")
    check("style.css?v=" in page_text, f"{path}: shared stylesheet reference is missing or unversioned")
    check(re.search(r"""<script\b[^>]*\bsrc=["']script\.js\?v=[^"']+["']""", page_text) is not None, f"{path}: shared script reference is missing or unversioned")


# Homepage CSS is bundled in the same order as its editable source layers.
home_html = (ROOT / "index.html").read_text(encoding="utf-8")
home_css = (ROOT / "homepage.css").read_text(encoding="utf-8")
check('href="homepage.css?v=20261226-3"' in home_html, "index.html: missing bundled homepage stylesheet")
check('id="now"' in home_html and 'datetime="2026-12-26"' in home_html, "index.html: Now section must exist and be dated")
check('id="services"' in home_html and "Spring Boot backends" in home_html and "process-strip" in home_html, "index.html: services section with process strip is missing")
check("Open to freelance" in home_html or "open to freelance" in home_html, "index.html: freelance/research availability must be stated")
check('class="sysblue"' in home_html and 'id="system-design"' in home_html and "flag-reactor" not in home_html
      and "home-cpu-console" not in home_html and "Run a tiny computer" not in home_html,
      "index.html: system-design blueprint missing or retired tiny computer still present")
check('flagship.css?v=20261229-7' in home_html and 'flagship.js?v=20261229-7' in home_html
      and "cpu-core.js" not in home_html,
      "index.html: flagship assets missing or CPU engine still loaded on homepage")
flag_js = (ROOT / "flagship.js").read_text(encoding="utf-8")
flag_css = (ROOT / "flagship.css").read_text(encoding="utf-8")
check("data-tier" in home_html and "activate" in flag_js and "prefers-reduced-motion" in flag_js
      and "IntersectionObserver" in flag_js and "eval(" not in flag_js,
      "flagship.js: blueprint tier core or motion guards missing")
check("preserve-3d" in flag_css and "prefers-reduced-motion" in flag_css
      and "forced-colors" in flag_css and "@media print" in flag_css
      and flag_css.count("{") == flag_css.count("}"),
      "flagship.css: blueprint or accessibility rules missing")
check('class="sys-toggle"' in home_html and 'id="sysControls"' in home_html and 'data-sky="midnight"' in home_html
      and "controls-open" in flag_js and "sys-compact" in flag_css,
      "index.html: Architecture City controls must collapse behind one toggle, midnight default")
check('preserveAspectRatio="xMidYMax meet"' in home_html and "Concept rebuild" in flag_css
      and ".sys-life,.sys-caption,.sys-stations{display:none!important}" in flag_css,
      "index.html: Architecture City must show the full uncropped city, clutter hidden by default")
check(all(f'"./flagship.{ext}"' in (ROOT / "sw.js").read_text(encoding="utf-8") for ext in ("css", "js")),
      "sw.js: flagship assets must be cached offline")
check('data-cam="tour"' in home_html and 'id="sysCamReadout"' in home_html and "sys-camframe" in home_html
      and "flyTo" in flag_js and "DISTRICT TOUR" in home_html and "data-cam" in flag_css,
      "index.html: city camera district fly-to missing")
check('data-sky="dawn"' in home_html and 'data-sky="blueprint"' in home_html and "sys-sky" in flag_js
      and 'data-sky="dawn"' in flag_css and 'data-sky="blueprint"' in flag_css,
      "index.html: city sky switcher missing")
check('data-sky="auto"' in home_html and 'id="sysClockTime"' in home_html and 'id="sysOrb"' in home_html
      and "Asia/Dhaka" in flag_js and "phaseFor" in flag_js and "sys-clockbar" in flag_css
      and "sys-arc-track" in flag_css,
      "index.html: Dhaka Time auto sky / live clock / celestial arc missing")
check('data-weather="monsoon"' in home_html and 'data-weather="mist"' in home_html and "sys-weather" in flag_js
      and 'data-weather="monsoon"' in flag_css and 'data-weather="mist"' in flag_css and "sys-rain" in flag_css,
      "index.html: city weather switcher missing")
check("sys-mirror" in home_html and "sys-mirror" in flag_css,
      "index.html: Aurora Mirror water glitter missing")
check("sys-life" in home_html and "sys-train" in home_html and "sys-boat" in home_html
      and "sysTrain" in flag_css and "sysBoatA" in flag_css and 'data-load="peak"' in flag_css,
      "index.html: river life layer missing")
check('data-lights="festival"' in home_html and 'data-lights="fireworks"' in home_html and "sys-lights" in flag_js
      and 'data-lights="festival"' in flag_css and 'data-lights="fireworks"' in flag_css and "sys-burst" in flag_css,
      "index.html: city lights switcher missing")
legacy_home_links = any(
    f'href="{source}"' in home_html or f'href="{source}?' in home_html
    for source in HOMEPAGE_CSS_SOURCES
)
check(not legacy_home_links, "index.html: legacy homepage stylesheets should not be loaded separately")
check(home_css.count("{") == home_css.count("}"), "homepage.css: unbalanced curly braces")
check(home_css == build_bundle(), "homepage.css: bundle is out of date; run python scripts/build_homepage_css.py")


playground_html = (ROOT / "playground.html").read_text(encoding="utf-8")
playground_script = (ROOT / "playground.js").read_text(encoding="utf-8")
cpu_core = (ROOT / "cpu-core.js").read_text(encoding="utf-8")
check('id="programEditor"' in playground_html, "playground.html: missing assembly editor")
check('id="runProgram"' in playground_html and 'id="stepProgram"' in playground_html, "playground.html: missing execution controls")
check('id="memoryGrid"' in playground_html and 'id="consoleOutput"' in playground_html, "playground.html: missing memory or output monitor")
check('src="cpu-core.js?v=' in playground_html, "playground.html: missing the shared CPU engine")
check("compileProgram" in cpu_core and "executeOne" in cpu_core, "cpu-core.js: missing assembler or single-step CPU execution")
check("new Uint8Array(256)" in cpu_core and "1000" in playground_script, "shared CPU engine: missing 256-byte RAM or instruction safety limit")
check("NexaCpuCore" in playground_script and "NexaCpuCore" not in (ROOT / "homepage.js").read_text(encoding="utf-8"), "playground must use the CPU engine; homepage must not")
check("eval(" not in cpu_core + playground_script and "new Function(" not in cpu_core + playground_script, "CPU engine: dynamic code execution is not allowed")

for lab_page in ("playground.html", "algorithms.html", "data-structures.html", "ml-lab.html", "neural-lab.html", "architecture.html", "analytics.html", "dashboard.html", "workbench.html", "contrast.html", "focus.html"):
    lab_html = (ROOT / lab_page).read_text(encoding="utf-8")
    check("AI/ML" in lab_html, f"{lab_page}: missing AI/ML identity chrome (content overhaul 4)")
    check("KEEP EXPLORING" not in lab_html and "SOFTWARE / SYSTEMS" not in lab_html, f"{lab_page}: old-voice filler remains (content overhaul 4)")

for page_name in ALL_PAGES:
    page_html = (ROOT / page_name).read_text(encoding="utf-8")
    check("AI/ML" in page_html, f"{page_name}: missing AI/ML identity chrome (content overhaul 5)")
    check("SOFTWARE / SYSTEMS" not in page_html and "Aspiring" not in page_html and "DLSS" not in page_html,
          f"{page_name}: old-voice filler remains (content overhaul 5)")

contact_html = (ROOT / "contact.html").read_text(encoding="utf-8")
check("freelance" in contact_html.lower() and "research" in contact_html.lower() and "Dhaka" in contact_html,
      "contact.html: missing freelance/research/Dhaka CTA (content overhaul 5)")
notebook_html = (ROOT / "notebook.html").read_text(encoding="utf-8")
check("trade-offs" in notebook_html and "Inspect" not in notebook_html,
      "notebook.html: missing honest trade-off framing (content overhaul 5)")

architecture_html = (ROOT / "architecture.html").read_text(encoding="utf-8")
architecture_script = (ROOT / "architecture.js").read_text(encoding="utf-8")
check('id="architectureStage"' in architecture_html and 'id="architectureInspector"' in architecture_html, "architecture.html: missing map or module inspector")
check('role="tablist"' in architecture_html and 'data-project="nexa"' in architecture_html and 'data-project="storyspace"' in architecture_html and 'data-project="mac"' in architecture_html, "architecture.html: missing accessible project tabs")
check("renderProject" in architecture_script and "inspect" in architecture_script, "architecture.js: missing project and module interactions")
check("Nexa_Machine" in architecture_script and "JAVA-OOPS" in architecture_script and "jamilatiktajwar-bracu/MAC" in architecture_script, "architecture.js: missing repository mappings")
check("noopener noreferrer" in architecture_script and "linkFor" in architecture_script, "architecture.js: source links must be opened safely")
check("eval(" not in architecture_script and "new Function(" not in architecture_script, "architecture.js: dynamic code execution is not allowed")

architecture_html = (ROOT / "architecture.html").read_text(encoding="utf-8")
architecture_script = (ROOT / "architecture.js").read_text(encoding="utf-8")
check('id="architecturePanel"' in architecture_html, "architecture.html: missing accessible architecture project panel")
check('id="architectureLanes"' in architecture_html and 'id="inspectorSources"' in architecture_html, "architecture.html: missing module map or source inspector")
check(all(f'data-project="{project}"' in architecture_html for project in ("nexa", "storyspace", "mac")), "architecture.html: missing a project selector")
check(all(project in architecture_script for project in ("nexa:", "storyspace:", "mac:")), "architecture.js: missing one or more project architecture maps")
check("function inspect(" in architecture_script and "function renderProject(" in architecture_script, "architecture.js: missing module inspector or project renderer")
check("linkFor(project.url,path)" in architecture_script and "module[6].forEach" in architecture_script, "architecture.js: source-file links are not rendered from the project map")
check("innerHTML" not in architecture_script and "eval(" not in architecture_script, "architecture.js: avoid HTML-string injection or dynamic code execution")

journey_html = (ROOT / "journey.html").read_text(encoding="utf-8")
journey_script = (ROOT / "journey.js").read_text(encoding="utf-8")
journey_css = (ROOT / "journey.css").read_text(encoding="utf-8")
check('id="milestone-tracker"' in journey_html and 'data-milestone-tracker' in journey_html, "journey.html: missing interactive milestone tracker")
check(journey_html.count("data-milestone-card") == 9, "journey.html: expected nine concrete engineering milestones")
check(all(f'data-project="{project}"' in journey_html for project in ("nexa", "storyspace", "mac")), "journey.html: missing a project milestone group")
check("localStorage" in journey_script and "jt-portfolio-milestones-v1" in journey_script, "journey.js: milestone choices must persist locally")
check("aria-pressed" in journey_script and "data-tracker-project" in journey_script, "journey.js: project filters must expose their selected state")
check('id="trackerExport"' in journey_html and 'id="trackerImport"' in journey_html, "journey.html: missing progress import and export controls")
check("jt-portfolio-milestones" in journey_script and "createObjectURL" in journey_script, "journey.js: missing portable JSON progress export")
check("file.text()" in journey_script and "validStates.has(state)" in journey_script, "journey.js: imported progress must be parsed and validated")
check("file.size > 65536" in journey_script, "journey.js: imported progress must have a size limit")
check("innerHTML" not in journey_script and "eval(" not in journey_script and "new Function(" not in journey_script, "journey.js: avoid HTML-string injection or dynamic code execution")
check(journey_css.count("{") == journey_css.count("}"), "journey.css: unbalanced curly braces")
check("prefers-reduced-motion" in journey_css and "forced-colors" in journey_css, "journey.css: missing reduced-motion or forced-colors support")
check("ledger-hero" in journey_html and "THE PROOF LEDGER" in journey_html, "journey.html: missing proof-ledger masthead")
check(journey_html.count("data-ledger=") == 4 and "04 / METRO DASH 3D" in journey_html, "journey.html: ledger must carry all four builds incl. Metro Dash 3D")
check("ledger-outline" in journey_css and "ledger-stats" in journey_css, "journey.css: missing ledger hero styles")
check("journey.css?v=20261226-1" in journey_html, "journey.html: journey stylesheet cache version not bumped")
journey3d_css = (ROOT / "journey-3d.css").read_text(encoding="utf-8")
check("ledger-aurora" in journey_html and "ledger-ring" in journey3d_css and "ledger-beam" in journey3d_css
      and "journey-3d.css?v=20261228-1" in journey_html,
      "journey: gorgeous ledger aurora layer missing")

dashboard_html = (ROOT / "dashboard.html").read_text(encoding="utf-8")
dashboard_script = (ROOT / "dashboard.js").read_text(encoding="utf-8")
check('data-metric="repositories"' in dashboard_html, "dashboard.html: missing repository metric")
check('data-repo-field="pushed"' in dashboard_html, "dashboard.html: missing per-project GitHub push metadata")
check('id="activityList"' in dashboard_html, "dashboard.html: missing public activity list")
check("/events/public?per_page=8" in dashboard_script, "dashboard.js: missing public GitHub activity integration")
check("Promise.allSettled" in dashboard_script, "dashboard.js: GitHub API failures are not handled independently")
check('id="workflowHealth"' in dashboard_html, "dashboard.html: missing live workflow-health section")
check('data-check-list="Nexa_Machine"' in dashboard_html, "dashboard.html: missing Nexa workflow list")
check('data-check-list="JAVA-OOPS"' in dashboard_html, "dashboard.html: missing StorySpace workflow list")
check('data-check-list="MAC"' in dashboard_html, "dashboard.html: missing MAC workflow list")
check("actions/runs?branch=main&per_page=100" in dashboard_script, "dashboard.js: missing main-branch workflow history lookup")
check("renderWorkflowChecks" in dashboard_script, "dashboard.js: missing workflow result renderer")
for workflow_path in (
    ".github/workflows/ci.yml", ".github/workflows/codeql.yml",
    ".github/workflows/storyspace.yml", ".github/workflows/storyspace-pages.yml",
    ".github/workflows/storyspace-android.yml", ".github/workflows/storyspace-ios.yml",
    ".github/workflows/validate-prototype.yml", ".github/workflows/build-iso.yml",
):
    check(workflow_path in dashboard_script, f"dashboard.js: missing verified workflow mapping {workflow_path}")


# Lighthouse audits are attached to successful Pages deployments.
try:
    lighthouse_config = json.loads((ROOT / "lighthouserc.json").read_text(encoding="utf-8"))
    assertions = lighthouse_config.get("ci", {}).get("assert", {}).get("assertions", {})
    for category, threshold in (
        ("performance", 0.7),
        ("accessibility", 0.9),
        ("best-practices", 0.9),
        ("seo", 0.9),
    ):
        rule = assertions.get(f"categories:{category}")
        check(
            isinstance(rule, list) and len(rule) == 2
            and rule[0] == "warn" and rule[1].get("minScore") == threshold,
            f"lighthouserc.json: missing {category} warning threshold",
        )
    workflow = (ROOT / ".github/workflows/lighthouse.yml").read_text(encoding="utf-8")
    check("branches: [main]" in workflow and "workflow_dispatch:" in workflow, "lighthouse.yml: must run on main pushes and support manual runs")
    check("actions: read" in workflow, "lighthouse.yml: missing permission to inspect Pages workflow runs")
    check("workflow_dispatch:" in workflow, "lighthouse.yml: missing manual trigger")
    check("workflow_dispatch:" in workflow, "lighthouse.yml: missing manual audit trigger")
    check("treosh/lighthouse-ci-action@v12" in workflow, "lighthouse.yml: missing Lighthouse CI action")
    check("configPath: ./lighthouserc.json" in workflow, "lighthouse.yml: missing Lighthouse assertion configuration")
    check("uploadArtifacts: true" in workflow, "lighthouse.yml: reports must be saved as workflow artifacts")
    check('workflows: ["pages build and deployment"]' in workflow and "workflow_run.conclusion == 'success'" in workflow, "lighthouse.yml: audit must follow successful Pages deployments")
    check("Wait for the matching GitHub Pages deployment" not in workflow, "lighthouse.yml: should not poll or block on its own Pages deployment")
    check("temporaryPublicStorage: true" in workflow, "lighthouse.yml: report links must be available to score history")
    check("steps.lighthouse.outputs.manifest" in workflow, "lighthouse.yml: missing Lighthouse result manifest")
    check("scripts/update_lighthouse_history.mjs" in workflow, "lighthouse.yml: missing history persistence step")
    check("contents: write" in workflow, "lighthouse.yml: missing permission to update score history")
    for page in ("projects.html", "dashboard.html", "architecture.html", "analytics.html", "playground.html", "algorithms.html", "data-structures.html", "timeline.html", "contrast.html", "contact.html"):
        check(f"/Portfolio-Website/{page}" in workflow, f"lighthouse.yml: missing {page} audit target")
except Exception as exc:
    errors.append(f"Lighthouse monitoring: could not validate configuration: {exc}")

# Portfolio insights use public repository metadata and persisted Lighthouse reports.
analytics_html = (ROOT / "analytics.html").read_text(encoding="utf-8")
analytics_script = (ROOT / "analytics.js").read_text(encoding="utf-8")
analytics_history = json.loads((ROOT / "data/lighthouse-history.json").read_text(encoding="utf-8"))
check('id="projectSignals"' in analytics_html, "analytics.html: missing project signal table")
check('id="activityChart"' in analytics_html, "analytics.html: missing public activity chart")
check('id="lighthouseChart"' in analytics_html, "analytics.html: missing Lighthouse history chart")
check('id="lighthousePage"' in analytics_html, "analytics.html: missing Lighthouse page filter")
check('id="siteStatsTitle"' in analytics_html and "This site, measured." in analytics_html, "analytics.html: missing measured site-stats section")
check("2,600+" in analytics_html and "TRACKING SCRIPTS" in analytics_html, "analytics.html: site stats must state validator floor and zero tracking")
check("Subway_surf" in analytics_script, "analytics.js: Metro Dash 3D missing from tracked project signals")
check("analytics.css?v=20261226-1" in analytics_html and "analytics.js?v=20261226-1" in analytics_html, "analytics.html: stale analytics asset versions")
check("not connected" in analytics_html.lower(), "analytics.html: visitor tracking must be clearly marked as unconfigured")
check("raw.githubusercontent.com/" in analytics_script and "lighthouse-history.json" in analytics_script, "analytics.js: missing persisted score history source")
check("fetchHistory" in analytics_script and "./data/lighthouse-history.json" in analytics_script, "analytics.js: missing local history fallback")
check("/events/public?per_page=100" in analytics_script, "analytics.js: missing public event feed")
check("subscribers_count" in analytics_script or "watchers_count" in analytics_script, "analytics.js: missing repository watcher metric")
check(analytics_history.get("schemaVersion") == 1 and isinstance(analytics_history.get("runs"), list), "data/lighthouse-history.json: invalid history schema")
history_writer = (ROOT / "scripts/update_lighthouse_history.mjs").read_text(encoding="utf-8")
check("isRepresentativeRun" in history_writer and "reportUrl" in history_writer, "Lighthouse history writer: missing representative scores or report links")
check("slice(-36)" in history_writer, "Lighthouse history writer: history retention is not bounded")

# Progressive web app manifest, install support and offline shell.
try:
    manifest = json.loads((ROOT / "manifest.webmanifest").read_text(encoding="utf-8"))
    check(manifest.get("name") == "Jamil Atik Tajwar — Engineering Portfolio", "manifest.webmanifest: missing app name")
    check(manifest.get("start_url") == "./index.html", "manifest.webmanifest: unexpected start URL")
    check(manifest.get("scope") == "./", "manifest.webmanifest: app scope must stay within the GitHub Pages project path")
    check(manifest.get("display") == "standalone", "manifest.webmanifest: app should open in standalone display mode")
    icon_paths = {icon.get("src") for icon in manifest.get("icons", [])}
    for required_icon in ("icon-192.png", "icon-512.png"):
        check(required_icon in icon_paths, f"manifest.webmanifest: missing {required_icon}")
        check((ROOT / required_icon).is_file(), f"manifest.webmanifest: missing icon asset '{required_icon}'")
except Exception as exc:
    errors.append(f"manifest.webmanifest: could not validate manifest: {exc}")

for path in ALL_PAGES:
    page_text = (ROOT / path).read_text(encoding="utf-8")
    check('rel="manifest" href="manifest.webmanifest"' in page_text, f"{path}: missing web app manifest")
    check('href="pwa.css?v=20261227-1"' in page_text, f"{path}: missing versioned PWA signal-station styles")
    check('src="pwa.js?v=20261227-1"' in page_text, f"{path}: missing versioned PWA registration script")
    check('name="apple-mobile-web-app-capable"' in page_text, f"{path}: missing iOS home-screen metadata")
    check('href="dashboard.html"' in page_text, f"{path}: missing dashboard navigation link")

try:
    algorithms_page = (ROOT / "algorithms.html").read_text(encoding="utf-8")
    algorithms_script = (ROOT / "algorithms.js").read_text(encoding="utf-8")
    check('id="algorithmSelect"' in algorithms_page and 'id="arrayBars"' in algorithms_page, "algorithms.html: missing algorithm controls or array visualization")
    check("const buildSortingTrace =" in algorithms_script and "const buildSearchTrace =" in algorithms_script, "algorithms.js: sorting/search trace builders are missing")
    check("eval(" not in algorithms_script and "new Function(" not in algorithms_script, "algorithms.js: visitor input must never be evaluated as code")
    race_script = (ROOT / "sorting-race.js").read_text(encoding="utf-8")
    check('id="raceSelectA"' in algorithms_page and 'id="raceSelectB"' in algorithms_page and 'id="raceResult"' in algorithms_page, "algorithms.html: sorting race controls/result missing")
    check('sorting-race.js?v=20261226-1' in algorithms_page and 'algorithms.css?v=20261226-1' in algorithms_page, "algorithms.html: sorting race asset versions missing")
    check("const ALGORITHMS" in race_script and "function buildTrace" in race_script and "function raceResult" in race_script, "sorting-race.js: race trace builders missing")
    for race_kind in ("bubble", "insertion", "selection", "merge", "quick"):
        check(race_kind + ":" in race_script, f"sorting-race.js: {race_kind} racer missing")
    check("eval(" not in race_script and "new Function(" not in race_script, "sorting-race.js: visitor input must never be evaluated as code")
    check("prefers-reduced-motion" in race_script, "sorting-race.js: reduced-motion handling missing")
except Exception as exc:
    errors.append(f"Algorithms lab: could not validate interactive assets: {exc}")

try:
    structures_page = (ROOT / "data-structures.html").read_text(encoding="utf-8")
    structures_script = (ROOT / "data-structures.js").read_text(encoding="utf-8")
    check('id="operationSelect"' in structures_page and 'id="structureCanvas"' in structures_page, "data-structures.html: missing operation control or structure visualizer")
    check("const runOperation =" in structures_script and "const orderedNodes =" in structures_script, "data-structures.js: operation engine or linked-list traversal is missing")
    check("eval(" not in structures_script and "new Function(" not in structures_script, "data-structures.js: visitor input must never be evaluated as code")
except Exception as exc:
    errors.append(f"Data structures lab: could not validate interactive assets: {exc}")

try:
    hash_page = (ROOT / "data-structures.html").read_text(encoding="utf-8")
    hash_script = (ROOT / "hash-table.js").read_text(encoding="utf-8")
    hash_css = (ROOT / "data-structures.css").read_text(encoding="utf-8")
    check('id="hashForm"' in hash_page and 'id="hashBuckets"' in hash_page and 'id="hashStatus"' in hash_page, "data-structures.html: hash table controls/buckets/status missing")
    check('data-hash-preset="collisions"' in hash_page and "Collision hunt" in hash_page, "data-structures.html: hash collision preset missing")
    check('hash-table.js?v=20261226-1' in hash_page and 'data-structures.css?v=20261226-1' in hash_page, "data-structures.html: hash lab asset versions missing")
    check(all(token in hash_script for token in ("function hashKey", "function insert", "function search", "function remove", "function resize", "LOAD_THRESHOLD")), "hash-table.js: hash/chaining/resize engine missing")
    check("prefers-reduced-motion" in hash_script and "aria-live" in hash_page, "hash-table.js: reduced-motion or live status handling missing")
    check("eval(" not in hash_script and "innerHTML" not in hash_script, "hash-table.js: unsafe dynamic HTML or code execution is not allowed")
    check('".' + '/hash-table.js"' in (ROOT / "sw.js").read_text(encoding="utf-8"), "sw.js: hash table lab missing from offline app shell")
    check(hash_css.count("{") == hash_css.count("}"), "data-structures.css: unbalanced curly braces")
except Exception as exc:
    errors.append(f"Hash table lab: could not validate interactive assets: {exc}")

try:
    cache_page = (ROOT / "architecture.html").read_text(encoding="utf-8")
    cache_script = (ROOT / "cache-sim.js").read_text(encoding="utf-8")
    cache_css = (ROOT / "architecture.css").read_text(encoding="utf-8")
    check('id="cacheSim"' in cache_page and 'id="cacheForm"' in cache_page and 'id="cacheAmat"' in cache_page, "architecture.html: cache simulator controls/AMAT readout missing")
    check('data-cache-preset="working-set"' in cache_page and 'data-cache-preset="random"' in cache_page, "architecture.html: cache pattern presets missing")
    check("LRU" in cache_page and "Honest limit" in cache_page, "architecture.html: cache eviction policy or honest limit missing")
    check('cache-sim.js?v=20261226-1' in cache_page and 'architecture.css?v=20261226-1' in cache_page, "architecture.html: cache lab asset versions missing")
    check(all(token in cache_script for token in ("function createCache", "function access", "function amat", "function presetSequence", "LEVELS")), "cache-sim.js: hierarchy/AMAT/preset engine missing")
    check("prefers-reduced-motion" in cache_script and "aria-live" in cache_page, "cache-sim.js: reduced-motion or live status handling missing")
    check("eval(" not in cache_script and "innerHTML" not in cache_script, "cache-sim.js: unsafe dynamic HTML or code execution is not allowed")
    check('".' + '/cache-sim.js"' in (ROOT / "sw.js").read_text(encoding="utf-8"), "sw.js: cache simulator missing from offline app shell")
    check(cache_css.count("{") == cache_css.count("}"), "architecture.css: unbalanced curly braces")
except Exception as exc:
    errors.append(f"Cache lab: could not validate interactive assets: {exc}")

try:
    worker = (ROOT / "sw.js").read_text(encoding="utf-8")
    pwa_script = (ROOT / "pwa.js").read_text(encoding="utf-8")
    pwa_css = (ROOT / "pwa.css").read_text(encoding="utf-8")
    check("addEventListener('install'" in worker and "cache.addAll" in worker, "sw.js: app shell is not precached")
    check("addEventListener('fetch'" in worker and "request.mode==='navigate'" in worker, "sw.js: missing offline navigation strategy")
    for page in PUBLIC_PAGES:
        check(f'"./{page}"' in worker, f"sw.js: {page} is missing from the offline app shell")
    check("beforeinstallprompt" in pwa_script, "pwa.js: missing browser install prompt support")
    check("navigator.serviceWorker.register" in pwa_script, "pwa.js: missing service worker registration")
    check("addEventListener('offline'" in pwa_script, "pwa.js: missing offline connection notice")
    check("addEventListener('online'" in pwa_script, "pwa.js: missing online connection notice")
    check("controllerchange" in pwa_script and "A new portfolio version is ready." in pwa_script, "pwa.js: missing service-worker update notice")
    check("connection-notice" in pwa_script and "connection-notice-actions" in pwa_css, "PWA assets: missing accessible connection notice UI")
    check('"./offline.html"' in worker, "sw.js: offline fallback page is missing from the precache")
    check("new URL('./offline.html',self.registration.scope)" in worker, "sw.js: offline navigation must use the dedicated fallback page")
    check("\"./homepage.css\"" in worker, "sw.js: homepage CSS bundle is missing from the offline app shell")
    check('"./homepage-premium.css"' in worker, "sw.js: premium homepage stylesheet is missing from the offline app shell")
    check('"./journey.css"' in worker, "sw.js: journey milestone stylesheet is missing from the offline app shell")
    check('"./architecture.html"' in worker, "sw.js: architecture page is missing from the offline app shell")
    check('"./architecture.css"' in worker, "sw.js: architecture stylesheet is missing from the offline app shell")
    check('"./architecture.js"' in worker, "sw.js: architecture explorer is missing from the offline app shell")
    check('"./analytics.html"' in worker, "sw.js: analytics page is missing from the offline app shell")
    check('"./analytics.css"' in worker, "sw.js: analytics stylesheet is missing from the offline app shell")
    check('"./analytics.js"' in worker, "sw.js: analytics script is missing from the offline app shell")
    check('"./data/lighthouse-history.json"' in worker, "sw.js: Lighthouse history is missing from the offline app shell")
    check('"./playground.css"' in worker, "sw.js: playground stylesheet is missing from the offline app shell")
    check('"./playground.js"' in worker, "sw.js: playground simulator is missing from the offline app shell")
    check('"./algorithms.css"' in worker, "sw.js: algorithms stylesheet is missing from the offline app shell")
    check('"./algorithms.js"' in worker, "sw.js: algorithms visualizer is missing from the offline app shell")
    check('"./sorting-race.js"' in worker, "sw.js: sorting race is missing from the offline app shell")
    check('"./contrast.html"' in worker, "sw.js: Contrast Studio is missing from the offline app shell")
    check('"./contrast.css"' in worker, "sw.js: Contrast Studio stylesheet is missing from the offline app shell")
    check('"./contrast.js"' in worker, "sw.js: Contrast Studio script is missing from the offline app shell")
    check('"./data-structures.css"' in worker, "sw.js: data structures stylesheet is missing from the offline app shell")
    check('"./data-structures.js"' in worker, "sw.js: data structures visualizer is missing from the offline app shell")
    check('"./timeline.html"' in worker, "sw.js: Engineering Timeline is missing from the offline app shell")
    check('"./timeline.css"' in worker, "sw.js: timeline stylesheet is missing from the offline app shell")
    check('"./timeline.js"' in worker, "sw.js: timeline script is missing from the offline app shell")
    check("min-height:44px" in pwa_css.replace(" ", ""), "pwa.css: install control must have a 44px touch target")
except Exception as exc:
    errors.append(f"PWA assets: could not validate progressive web app files: {exc}")

# Machine Learning Lab: local, inspectable k-nearest-neighbours classifier.
ml_html = (ROOT / "ml-lab.html").read_text(encoding="utf-8")
ml_script = (ROOT / "ml-lab.js").read_text(encoding="utf-8")
ml_css = (ROOT / "ml-lab.css").read_text(encoding="utf-8")
check('id="mlPlot"' in ml_html and 'id="kValue"' in ml_html, "ml-lab.html: missing interactive plot or k control")
check('id="classifyMode"' in ml_html and 'id="addMode"' in ml_html, "ml-lab.html: missing classify/add example modes")
check(all(token in ml_script for token in ("Math.hypot", "nearest", "query", "selected")), "ml-lab.js: missing distance and nearest-neighbour classification logic")
check("replaceChildren" in ml_script and "createElementNS" in ml_script, "ml-lab.js: plot must be rendered with safe DOM/SVG nodes")
check("eval(" not in ml_script and "new Function(" not in ml_script and "innerHTML" not in ml_script, "ml-lab.js: unsafe dynamic HTML or code execution is not allowed")
check(ml_css.count("{") == ml_css.count("}"), "ml-lab.css: unbalanced curly braces")
ml_train = (ROOT / "ml-train.js").read_text(encoding="utf-8")
check('id="trainPlot"' in ml_html and 'id="trainRun"' in ml_html and 'data-preset="xor"' in ml_html, "ml-lab.html: missing trainable perceptron demo")
check(all(token in ml_train for token in ("sigmoid", "trainEpoch", "accuracyOf", "PRESETS")), "ml-train.js: missing training math")
check("eval(" not in ml_train and "innerHTML" not in ml_train, "ml-train.js: unsafe dynamic HTML or code execution is not allowed")
check("hidden layers" in ml_html, "ml-lab.html: XOR honest-limit note missing")
check("ml-lab.html" in (ROOT / "sitemap.xml").read_text(encoding="utf-8"), "sitemap.xml: missing Machine Learning Lab")
homepage_ml = (ROOT / "index.html").read_text(encoding="utf-8")
check("INTERACTIVE EXPERIENCES / 01—08" in homepage_ml and 'class="home-lab-card home-lab-ml"' in homepage_ml, "index.html: missing seventh Machine Learning Lab showcase")
check('href="ml-lab.html"' in homepage_ml, "index.html: missing Machine Learning Lab navigation")

# Neural Network Lab: inspectable feedforward computation with deterministic weights.
neural_html = (ROOT / "neural-lab.html").read_text(encoding="utf-8")
neural_script = (ROOT / "neural-lab.js").read_text(encoding="utf-8")
neural_css = (ROOT / "neural-lab.css").read_text(encoding="utf-8")
check('id="networkSvg"' in neural_html and 'id="architectureSelect"' in neural_html, "neural-lab.html: missing network diagram or architecture selector")
check('id="activationSelect"' in neural_html and 'id="runForward"' in neural_html, "neural-lab.html: missing activation selector or forward-pass control")
check(all(token in neural_script for token in ("Math.sin", "Math.cos", "Math.tanh", "function calculate", "weightedSum", "replaceChildren")), "neural-lab.js: missing deterministic weights, activations or forward-pass calculation")
check("eval(" not in neural_script and "new Function(" not in neural_script and "innerHTML" not in neural_script, "neural-lab.js: unsafe dynamic HTML or code execution is not allowed")
check(neural_css.count("{") == neural_css.count("}"), "neural-lab.css: unbalanced curly braces")
check("neural-lab.html" in (ROOT / "sitemap.xml").read_text(encoding="utf-8"), "sitemap.xml: missing Neural Network Lab")
check('"./neural-lab.html"' in (ROOT / "sw.js").read_text(encoding="utf-8") and '"./neural-lab.js"' in (ROOT / "sw.js").read_text(encoding="utf-8"), "sw.js: Neural Network Lab is missing from the offline app shell")
neural_home = (ROOT / "index.html").read_text(encoding="utf-8")
check("INTERACTIVE EXPERIENCES / 01—08" in neural_home and 'class="home-lab-card home-lab-neural"' in neural_home, "index.html: missing eighth Neural Network Lab showcase")
check('href="neural-lab.html"' in neural_home, "index.html: missing Neural Network Lab homepage link")
xor_train = (ROOT / "xor-train.js").read_text(encoding="utf-8")
check('id="xorCanvas"' in neural_html and 'id="xorTrain"' in neural_html and 'data-xor-problem="xor"' in neural_html, "neural-lab.html: missing XOR backpropagation trainer")
check(all(token in xor_train for token in ("trainEpoch", "backpropagation", "Math.tanh", "createNet", "evaluate")), "xor-train.js: missing backpropagation training math")
check("eval(" not in xor_train and "innerHTML" not in xor_train, "xor-train.js: unsafe dynamic HTML or code execution is not allowed")
check('"./xor-train.js"' in (ROOT / "sw.js").read_text(encoding="utf-8"), "sw.js: XOR trainer missing from offline app shell")
check("neural-lab.html" in (ROOT / "script.js").read_text(encoding="utf-8"), "script.js: Neural Network Lab is missing from shared navigation and command palette")

# GitHub-backed engineering timeline is live, filterable and source-linked.
timeline_html = (ROOT / "timeline.html").read_text(encoding="utf-8")
timeline_script = (ROOT / "timeline.js").read_text(encoding="utf-8")
timeline_css = (ROOT / "timeline.css").read_text(encoding="utf-8")
check('id="timelineList"' in timeline_html and 'id="timelineStatus"' in timeline_html, "timeline.html: missing live activity list or status")
check('id="timelineSearch"' in timeline_html and 'id="timelineYear"' in timeline_html, "timeline.html: missing searchable and year-filtered feed")
check(all(f'data-filter="{project}"' in timeline_html for project in ("all", "portfolio", "nexa", "storyspace", "mac", "metro")), "timeline.html: missing repository filter controls")
check("commits?per_page=18" in timeline_script and "Promise.allSettled" in timeline_script, "timeline.js: missing recent GitHub commit feed or independent failure handling")
check(all(repo in timeline_script for repo in ("Portfolio-Website", "Nexa_Machine", "JAVA-OOPS", "MAC", "Subway_surf")), "timeline.js: missing one or more public repository sources")
check("innerHTML" not in timeline_script and "eval(" not in timeline_script and "new Function(" not in timeline_script, "timeline.js: unsafe dynamic HTML or code execution is not allowed")
check("noopener noreferrer" in timeline_script and "createElement" in timeline_script, "timeline.js: commit links must be created safely")
check(timeline_css.count("{") == timeline_css.count("}"), "timeline.css: unbalanced curly braces")
check("timeline.html" in (ROOT / "sitemap.xml").read_text(encoding="utf-8"), "sitemap.xml: missing Engineering Timeline")
check("tl-graph" in timeline_html and "FIVE LINES / ONE RECORD" in timeline_html, "timeline.html: missing five-line git-graph hero")
check("card.dataset.repo" in timeline_script and "timeline-month-num" in timeline_script, "timeline.js: events must carry repository colour and month numerals")
check(all(f"--repo-{name}" in timeline_css for name in ("nexa","storyspace","mac","metro","portfolio")), "timeline.css: missing per-repository line colours")
check("forced-colors" in timeline_css and "prefers-reduced-motion" in timeline_css, "timeline.css: missing forced-colours or reduced-motion rules")
# Content overhaul 3: about/journey/timeline/technologies speak in the bold voice with real facts.
for story_page in ("about.html", "journey.html", "timeline.html", "technologies.html"):
    story_html = (ROOT / story_page).read_text(encoding="utf-8")
    check("AI/ML · SYSTEMS DESIGN" in story_html, f"{story_page}: missing AI/ML systems identity")
    check("aspiring" not in story_html.lower() and "DLSS" not in story_html, f"{story_page}: banned filler or non-owned project present")
check("THE STAGE" in (ROOT / "about.html").read_text(encoding="utf-8"), "about.html: missing THE STAGE human detail")
about_html = (ROOT / "about.html").read_text(encoding="utf-8")
about_css = (ROOT / "about.css").read_text(encoding="utf-8")
check("Systems" in about_html and "Stage by night." in about_html and "about-vinyl" in about_html, "about.html: missing systems-by-day/stage-by-night poster hero")
check('href="metro-dash.html"' in about_html and about_html.count('class="about-project-card') == 4, "about.html: four builds must show four cards including Metro Dash 3D")
check('id="human"' in about_html and "CSE Research Day 2026" in about_html, "about.html: missing human-details section")
check('href="about.css?v=20261226-1"' in about_html, "about.html: about stylesheet cache version not bumped")
check(about_css.count("{") == about_css.count("}"), "about.css: unbalanced curly braces")
check("prefers-reduced-motion" in about_css and "forced-colors" in about_css and "@media print" in about_css, "about.css: missing reduced-motion, forced-colours or print rules")
check('"./about.css"' in (ROOT / "sw.js").read_text(encoding="utf-8"), "sw.js: about stylesheet is missing from the offline app shell")
notebook_html = (ROOT / "notebook.html").read_text(encoding="utf-8")
notebook_css = (ROOT / "notebook.css").read_text(encoding="utf-8")
check("proof in the margin" in notebook_html and notebook_html.count('class="nb-entry reveal"') == 8, "notebook.html: missing margin-notes manuscript treatment with eight entries")
check('id="metro-notes"' in notebook_html and "in-memory" in notebook_html, "notebook.html: Metro Dash 3D note with honest in-memory limit missing")
check('href="notebook.css?v=20261226-1"' in notebook_html, "notebook.html: notebook stylesheet cache version not bumped")
check(notebook_css.count("{") == notebook_css.count("}"), "notebook.css: unbalanced curly braces")
check("prefers-reduced-motion" in notebook_css and "forced-colors" in notebook_css and "@media print" in notebook_css, "notebook.css: missing reduced-motion, forced-colours or print rules")
check('"./notebook.css"' in (ROOT / "sw.js").read_text(encoding="utf-8"), "sw.js: notebook stylesheet is missing from the offline app shell")
focus_html = (ROOT / "focus.html").read_text(encoding="utf-8")
focus_css = (ROOT / "focus.css").read_text(encoding="utf-8")
check("fc-compass" in focus_html and "The questions I follow" in focus_html and focus_html.count('class="focus-topic reveal"') == 4, "focus.html: missing field-map compass treatment with four waypoints")
check('href="focus.css?v=20261226-1"' in focus_html, "focus.html: focus stylesheet cache version not bumped")
check(focus_css.count("{") == focus_css.count("}"), "focus.css: unbalanced curly braces")
check("prefers-reduced-motion" in focus_css and "forced-colors" in focus_css and "@media print" in focus_css, "focus.css: missing reduced-motion, forced-colours or print rules")
check('"./focus.css"' in (ROOT / "sw.js").read_text(encoding="utf-8"), "sw.js: focus stylesheet is missing from the offline app shell")
contrast_prism_html = (ROOT / "contrast.html").read_text(encoding="utf-8")
contrast_prism_css = (ROOT / "contrast.css").read_text(encoding="utf-8")
check("cs-prism" in contrast_prism_html and "Light," in contrast_prism_html and 'id="contrastScaleMarker"' in contrast_prism_html, "contrast.html: missing optical-bench prism hero or spectrum scale")
check('href="contrast.css?v=20261226-1"' in contrast_prism_html and 'src="contrast.js?v=20261226-1"' in contrast_prism_html, "contrast.html: contrast asset cache versions not bumped")
check("contrastScaleMarker" in (ROOT / "contrast.js").read_text(encoding="utf-8"), "contrast.js: spectrum scale marker is not updated live")
check("prefers-reduced-motion" in contrast_prism_css and "forced-colors" in contrast_prism_css and "@media print" in contrast_prism_css, "contrast.css: missing reduced-motion, forced-colours or print rules")
check("db-scope" in dashboard_html and "Four channels. Four questions." in dashboard_html and 'data-repo="Subway_surf"' in dashboard_html, "dashboard.html: missing flight-recorder scope or Metro Dash channel")
check('href="dashboard.css?v=20261226-1"' in dashboard_html and 'src="dashboard.js?v=20261226-1"' in dashboard_html, "dashboard.html: dashboard asset cache versions not bumped")
check("Subway_surf" in dashboard_script, "dashboard.js: Metro Dash repository is not wired into live cards")
check("prefers-reduced-motion" in (ROOT / "dashboard.css").read_text(encoding="utf-8") and "forced-colors" in (ROOT / "dashboard.css").read_text(encoding="utf-8") and "@media print" in (ROOT / "dashboard.css").read_text(encoding="utf-8"), "dashboard.css: missing reduced-motion, forced-colours or print rules")
check("jt-portfolio-shell-v230" in (ROOT / "sw.js").read_text(encoding="utf-8"), "sw.js: cache version not bumped for Aurora Ascent")
check(all(x not in (ROOT / "home-depth.js").read_text(encoding="utf-8") and x not in (ROOT / "home-depth.css").read_text(encoding="utf-8") for x in ("Aurora Tap Bloom","Aurora Comet Trail","Aurora Press Halo","Aurora Double-Tap Nova","Aurora Scroll Surge","Aurora Flick Stars","Aurora Pinch Bloom","Aurora Swirl Vortex","Aurora Horizon Lines","Aurora Chapter Seal","Aurora Constellation Rail","aurora-scroll-surge","initRail")),
      "home-depth: removed side/touch animations must stay removed (Jamil 2026-12-31)")
wb_html = (ROOT / "workbench.html").read_text(encoding="utf-8")
check("wb-pegwall" in wb_html and "Hang the work." in wb_html and "EVERY TOOL HAS ITS HOOK" in wb_html, "workbench.html: missing pegboard hero or tool tags")
check('href="workbench.css?v=20261226-1"' in wb_html, "workbench.html: workbench asset cache version not bumped")
wb_css = (ROOT / "workbench.css").read_text(encoding="utf-8")
check("wb-tag-queue" in wb_css and "prefers-reduced-motion" in wb_css and "forced-colors" in wb_css and "@media print" in wb_css, "workbench.css: missing pegboard tags or reduced-motion/forced-colours/print rules")
check("Metro Dash 3D" in (ROOT / "journey.html").read_text(encoding="utf-8"), "journey.html: missing Metro Dash 3D in the story")
# The Signal Station — offline receiver, signal-deck toast, manifest shortcuts.
station_html = (ROOT / "offline.html").read_text(encoding="utf-8")
station_css = (ROOT / "pwa.css").read_text(encoding="utf-8")
station_js = (ROOT / "offline.js").read_text(encoding="utf-8")
check("station-deck" in station_html and "Still on air." in station_html and station_html.count("station-preset band-") == 12,
      "offline.html: missing signal-station deck or its twelve presets")
check('src="offline.js?v=20261227-1"' in station_html and '"./offline.js"' in (ROOT / "sw.js").read_text(encoding="utf-8"),
      "offline station script must be versioned and precached")
check("statusFor" in station_js and "inventoryLine" in station_js and "caches.keys" in station_js,
      "offline.js: missing status core or cache inventory readout")
check(".connection-notice-signal" in station_css and "notice-bars" in station_css and "needle-sweep" in station_css
      and "prefers-reduced-motion" in station_css and "forced-colors" in station_css and "@media print" in station_css,
      "pwa.css: missing signal-deck toast, dial motion or reduced-motion/forced-colours/print rules")
check("TITLES" in (ROOT / "pwa.js").read_text(encoding="utf-8") and "data-kind" not in station_html,
      "pwa.js: missing signal-deck notice titles")
manifest = json.loads((ROOT / "manifest.webmanifest").read_text(encoding="utf-8"))
check(len(manifest.get("shortcuts", [])) == 4 and all(s["url"].startswith("./") for s in manifest["shortcuts"]),
      "manifest.webmanifest: expected four app shortcuts")
technologies_script = (ROOT / "technologies.js").read_text(encoding="utf-8")
check(all(skill in technologies_script for skill in ("Python", "C++20", "Java 17", "Spring Boot", "JavaScript", "React", "SQL", "Docker", "Machine Learning", "System Design", "Debian 13", "Git / GitHub")), "technologies.js: confirmed stack must be tied to proof cards")
technologies_html = (ROOT / "technologies.html").read_text(encoding="utf-8")
check(all(f'data-skill="{s}"' in technologies_html for s in ("python","cpp","java","spring","javascript","react","sql","docker","ml","system-design","linux","git","three","node")), "technologies.html: evidence map must list every confirmed skill")
check(technologies_html.count('class="evidence-project ') == 5, "technologies.html: evidence map must show five proof builds")
check("evidenceStatus" in technologies_html and "aria-pressed" in technologies_html, "technologies.html: evidence map needs live status and pressed state")
check(technologies_script.count('"],["') + 1 == 26, "technologies.js: expected 26 proof-tied technologies")
homepage_html = (ROOT / "index.html").read_text(encoding="utf-8")
check('id="sysMeter"' in homepage_html and 'data-load="peak"' in homepage_html and 'id="sysFlow"' in homepage_html and 'sys-windows-extra' in homepage_html, "index.html: rush-hour city load simulation missing")
check('id="sysJourney"' in homepage_html and 'id="sysRoute"' in homepage_html and 'id="sysProof"' in homepage_html and 'sys-station' in homepage_html, "index.html: living-city request journey missing")
check('id="system-design"' in homepage_html and 'class="sys-layer' in homepage_html and 'id="sysDetailTitle"' in homepage_html, "index.html: missing system-design blueprint")
check('id="projectPanelNexa"' in homepage_html and 'data-project="storyspace"' in homepage_html and 'data-project="mac"' in homepage_html, "index.html: missing selectable flagship project spotlights")
check('data-discipline="systems"' in homepage_html and 'data-discipline="interface"' in homepage_html, "index.html: missing interactive engineering disciplines")
check('id="sysDetailBody"' in homepage_html and 'id="disciplineDescription"' in homepage_html, "index.html: missing blueprint detail or discipline inspector")
check("INTERACTIVE EXPERIENCES / 01—08" in homepage_html, "index.html: expected seven featured interactive experiences")
for home_destination in ("architecture.html", "playground.html", "algorithms.html", "data-structures.html", "neural-lab.html", "contrast.html", "timeline.html"):
    check(f'href="{home_destination}"' in homepage_html, f"index.html: missing homepage learning-studio link to {home_destination}")
for home_card in ("home-lab-structures", "home-lab-neural", "home-lab-contrast", "home-lab-timeline"):
    check(f'class="home-lab-card {home_card}"' in homepage_html, f"index.html: missing showcase card {home_card}")
check('href="timeline.html">Timeline</a>' in homepage_html, "index.html: missing Timeline navigation link")
check('href="contrast.html">Contrast Studio</a>' in homepage_html, "index.html: missing Contrast Studio footer link")
homepage_styles = (ROOT / "homepage-premium.css").read_text(encoding="utf-8")
check(homepage_styles.count("{") == homepage_styles.count("}"), "homepage-premium.css: unbalanced curly braces")

projects_html = (ROOT / "projects.html").read_text(encoding="utf-8")
projects_script = (ROOT / "project-explorer.js").read_text(encoding="utf-8")
projects_css = (ROOT / "project-explorer.css").read_text(encoding="utf-8")
check('id="projectSearch"' in projects_html and 'id="projectResultCount"' in projects_html, "projects.html: missing project search or live result count")
check(all(f'data-project-filter="{kind}"' in projects_html for kind in ("all", "systems", "applications", "desktop", "games", "saved")), "projects.html: missing project category filters")
check(all(f'data-project-category="{kind}"' in projects_html for kind in ("systems", "applications", "desktop", "games")), "projects.html: each project must declare its category")
check(all(f'data-project-save="{project}"' in projects_html for project in ("nexa-machine", "storyspace", "mac-os", "metro-dash")), "projects.html: each project must expose an accessible save action")
check('id="savedProjectCount"' in projects_html and 'id="projectSaveStatus"' in projects_html, "projects.html: missing saved-project count or status")
check(all(token in projects_script for token in ("jt-portfolio-saved-projects-v1", "localStorage.setItem", "window.addEventListener('storage'", "saved.has(card.id)")), "project-explorer.js: saved projects must persist locally and synchronize across tabs")
check("aria-pressed" in projects_script and "is-saved" in projects_script, "project-explorer.js: saved state must be exposed to assistive technology")
check(".project-save-button:focus-visible" in projects_css and ".project-save-button.is-saved" in projects_css, "project-explorer.css: save controls need visible focus and saved states")
check('id="exportSavedProjects"' in projects_html and 'id="openSavedProjectsImport"' in projects_html and 'id="importSavedProjectsFile"' in projects_html, "projects.html: saved-project backup controls are missing")
check(all(token in projects_script for token in ("jamil-portfolio-saved-projects", "exportedAt", "portfolio-saved-projects.json", "createObjectURL", "revokeObjectURL")), "project-explorer.js: saved projects need a downloadable JSON backup")
check(all(token in projects_script for token in ("selectedFile.text()", "backup.version !== 1", "backup.projects.some", "saved = new Set([...saved, ...backup.projects])", "Nothing was imported")), "project-explorer.js: imports must validate version and IDs, then merge without overwriting saved items")
check(".project-backup-button:focus-visible" in projects_css, "project-explorer.css: backup actions need a visible keyboard focus state")
check("addEventListener('input'" in projects_script and "aria-pressed" in projects_script, "project-explorer.js: search and accessible filter state are required")
check(all(token in projects_script for token in ("URLSearchParams", "replaceState", "window.addEventListener('popstate'", "projectEmptyState", "projectReset")), "project-explorer.js: shareable URL state, browser navigation and reset/empty states are required")
check("document.addEventListener('keydown'" in projects_script and "event.key === '/'" in projects_script and "event.key === 'Escape'" in projects_script, "project-explorer.js: slash search shortcut and Escape clear action are required")
check('maxlength="80"' in projects_html and 'aria-describedby="projectSearchHint"' in projects_html, "projects.html: search length and keyboard-hint accessibility metadata are required")
check('id="projectReset"' in projects_html and 'id="projectEmptyState"' in projects_html, "projects.html: missing reset control or no-results state")
check(".project-empty-state[hidden]" in projects_css and ".project-reset-button:disabled" in projects_css, "project-explorer.css: empty state and reset disabled state are required")
check(projects_css.count("{") == projects_css.count("}"), "project-explorer.css: unbalanced curly braces")
resume_html = (ROOT / "resume.html").read_text(encoding="utf-8")
check("AI/ML &amp; Systems Designer" in resume_html and "class of 2030" in resume_html and "freelance" in resume_html.lower(), "resume.html: missing identity facts")
check(all(token in resume_html for token in ("Nexa Machine", "StorySpace", "MAC", "Metro Dash 3D", "Honest limit", "THE STAGE", "CSE Research Day")), "resume.html: missing builds or records")
check("DLSS" not in resume_html and "LinkedIn" not in resume_html, "resume.html: must not feature DLSS or invent LinkedIn")
check('href="resume.html"' in (ROOT / "contact.html").read_text(encoding="utf-8"), "contact.html: must link to the resume")
check('"./resume.html"' in (ROOT / "sw.js").read_text(encoding="utf-8") and '"./resume.css"' in (ROOT / "sw.js").read_text(encoding="utf-8"), "sw.js: resume page and stylesheet must be cached offline")
check("@media print" in (ROOT / "resume.css").read_text(encoding="utf-8"), "resume.css: missing print layout")
check('"./project-explorer.css"' in (ROOT / "sw.js").read_text(encoding="utf-8") and '"./project-explorer.js"' in (ROOT / "sw.js").read_text(encoding="utf-8"), "sw.js: project explorer assets must be cached offline")


# Contact composer: intent picker + prefilled mailto, no server round-trip.
contact_composer_html = (ROOT / "contact.html").read_text(encoding="utf-8")
contact_js = (ROOT / "contact.js").read_text(encoding="utf-8")
contact_css = (ROOT / "contact.css").read_text(encoding="utf-8")
check('id="composerForm"' in contact_composer_html and 'name="composerIntent"' in contact_composer_html,
      "contact.html: composer form with intent radios is required")
check(all(token in contact_composer_html for token in ('value="freelance"', 'value="research"', 'value="question"', 'id="composerSend"', 'id="composerCopy"')),
      "contact.html: composer needs freelance/research/question intents plus send and copy actions")
check('href="contact.css?v=20261226-1"' in contact_composer_html and 'src="contact.js?v=20261226-1"' in contact_composer_html,
      "contact.html: composer assets must be versioned")
check(all(token in contact_js for token in ("buildMessage", "encodeURIComponent", "Freelance build enquiry", "Research collaboration")),
      "contact.js: missing mailto builder or intent subjects")
check("innerHTML" not in contact_js and "eval(" not in contact_js and "fetch(" not in contact_js,
      "contact.js: composer must stay local-only with no unsafe HTML or network calls")
check('"./contact.css"' in (ROOT / "sw.js").read_text(encoding="utf-8") and '"./contact.js"' in (ROOT / "sw.js").read_text(encoding="utf-8"),
      "sw.js: composer assets must be cached offline")
check(contact_css.count("{") == contact_css.count("}"), "contact.css: unbalanced curly braces")
check("forced-colors" in contact_css and "@media print" in contact_css, "contact.css: forced-colours and print rules are required")


# 404 reroute game: blueprint sheet, ticket-stub mini-game, station route map.
lost_html = (ROOT / "404.html").read_text(encoding="utf-8")
lost_js = (ROOT / "not-found.js").read_text(encoding="utf-8")
lost_css = (ROOT / "not-found.css").read_text(encoding="utf-8")
check(all(token in lost_html for token in ('id="rerouteTrack"', 'id="rerouteStop"', 'id="reroutePause"', 'aria-live="polite"', 'class="route-line"')),
      "404.html: reroute game controls, live status and route map are required")
check(all(token in lost_html for token in ('href="playground.html"', 'href="ml-lab.html"', 'href="projects.html"', 'href="contact.html"')),
      "404.html: route map must link the real stations")
check('href="not-found.css?v=20261226-1"' in lost_html and 'src="not-found.js?v=20261226-1"' in lost_html,
      "404.html: reroute assets must be versioned")
check(all(token in lost_js for token in ("zoneForRound", "speedForRound", "judge", "applyResult", "PERFECT_POINTS")),
      "not-found.js: missing reroute game core")
check("innerHTML" not in lost_js and "eval(" not in lost_js and "fetch(" not in lost_js,
      "not-found.js: game must stay local-only with no unsafe HTML or network calls")
check('"./not-found.css"' in (ROOT / "sw.js").read_text(encoding="utf-8") and '"./not-found.js"' in (ROOT / "sw.js").read_text(encoding="utf-8"),
      "sw.js: reroute assets must be cached offline")
check(lost_css.count("{") == lost_css.count("}"), "not-found.css: unbalanced curly braces")
check("forced-colors" in lost_css and "@media print" in lost_css and "prefers-reduced-motion" in lost_css,
      "not-found.css: forced-colours, print and reduced-motion rules are required")


# WCAG Contrast Studio: standards math, safe suggestions and local-only interaction.
contrast_html = (ROOT / "contrast.html").read_text(encoding="utf-8")
contrast_script = (ROOT / "contrast.js").read_text(encoding="utf-8")
contrast_css = (ROOT / "contrast.css").read_text(encoding="utf-8")
check('id="foregroundPicker"' in contrast_html and 'id="backgroundPicker"' in contrast_html, "contrast.html: missing foreground/background colour pickers")
check('id="foregroundHex"' in contrast_html and 'id="backgroundHex"' in contrast_html, "contrast.html: missing editable HEX controls")
check(all(token in contrast_script for token in ("contrastRatio", "findAccessibleForeground", "0.2126", "0.7152", "0.0722")), "contrast.js: missing WCAG relative-luminance or AA suggestion logic")
check(all(token in contrast_script for token in ("minimum=4.5", "minimum:4.5", "minimum:7", "minimum:3")), "contrast.js: missing WCAG AA/AAA thresholds")
check("innerHTML" not in contrast_script and "eval(" not in contrast_script and "new Function(" not in contrast_script, "contrast.js: unsafe HTML or dynamic code execution is not allowed")
check("contrast.html" in (ROOT / "sitemap.xml").read_text(encoding="utf-8"), "sitemap.xml: missing Contrast Studio")
check("workbench.html" in (ROOT / "sitemap.xml").read_text(encoding="utf-8"), "sitemap.xml: missing Engineering Workbench")
check(contrast_css.count("{") == contrast_css.count("}"), "contrast.css: unbalanced curly braces")
contrast_tests = (ROOT / "scripts/test_contrast.cjs").read_text(encoding="utf-8")
check("contrastRatio('#000000','#FFFFFF')" in contrast_tests and "findAccessibleForeground" in contrast_tests, "Contrast Studio tests: missing canonical ratio and suggestion assertions")

robots_path = ROOT / "robots.txt"
check(robots_path.is_file() and "sitemap.xml" in robots_path.read_text(encoding="utf-8"), "robots.txt: missing sitemap declaration")



# Engineering Workbench backup format and import safety.
try:
    workbench_html = (ROOT / "workbench.html").read_text(encoding="utf-8")
    workbench_script = (ROOT / "workbench.js").read_text(encoding="utf-8")
    workbench_data = (ROOT / "workbench-data.js").read_text(encoding="utf-8")
    check('id="exportTasks"' in workbench_html and 'id="importTasks"' in workbench_html, "workbench.html: missing backup export/import controls")
    check('id="importFile"' in workbench_html and 'accept=".json,application/json"' in workbench_html, "workbench.html: missing constrained JSON backup input")
    check('id="backupStatus"' in workbench_html and 'aria-live="polite"' in workbench_html, "workbench.html: missing accessible backup status")
    check('src="workbench-data.js?v=20261224-2"' in workbench_html, "workbench.html: missing backup validation module")
    for feature in ("WorkbenchData.createBackup", "WorkbenchData.parseBackup", "file.size > 262144", "file.text()", "window.confirm", "tasks.length >= 300"):
        check(feature in workbench_script, f"workbench.js: missing safe backup feature {feature}")
    for feature in ("schemaVersion", "Number.isSafeInteger", "Duplicate task ID", "MAX_TASKS = 300", "PROJECTS", "PRIORITIES", "endsAt"):
        check(feature in workbench_data, f"workbench-data.js: missing validation rule {feature}")
    check("MAX_BACKUP_BYTES" in workbench_data and "256 KB file limit" in workbench_data, "workbench-data.js: missing parser-level backup size limit")
    check("localStorage.setItem(STORAGE_KEY" in workbench_script, "workbench.js: backup import must persist before replacing the current board")
    check("innerHTML" not in workbench_script and "eval(" not in workbench_script and "new Function(" not in workbench_script, "workbench.js: unsafe HTML or dynamic code execution is not allowed")
    check('id="taskDueDate"' in workbench_html and 'id="weeklyCompleted"' in workbench_html, "workbench.html: missing task deadline or weekly summary")
    check("isDateOnly" in workbench_data and "isIsoTimestamp" in workbench_data and "completedAt" in workbench_data, "workbench-data.js: missing validated due-date and completion metadata")
    check("task.completedAt = checkbox.checked" in workbench_script and "overdueCount" in workbench_script, "workbench.js: missing completion history or overdue tracking")
    check("taskSort === 'due'" in workbench_script and "weeklyCompleted" in workbench_script, "workbench.js: missing deadline sorting or weekly summary")
    workbench_tests = (ROOT / "scripts/test_workbench.cjs").read_text(encoding="utf-8")
    check("parseBackup" in workbench_tests and "legacy backups without focus metadata" in workbench_tests and "Duplicate task ID" in workbench_tests, "Workbench tests: missing legacy and invalid-data assertions")
    command_palette = (ROOT / "script.js").read_text(encoding="utf-8")
    check("'workbench.html','Workbench'" in command_palette, "script.js: Workbench is missing from command-palette search")
    check("shortcutOverlay" in command_palette and "event.key==='?'" in command_palette, "script.js: keyboard shortcuts overlay (?) is missing")
    check("shortcutDestinations" in command_palette and "'projects.html','All projects','Work'" in command_palette, "script.js: vim-style g navigation destinations are missing")
    check("isTypingTarget" in command_palette, "script.js: shortcuts must pause while typing in a field")
    shared_css = (ROOT / "style.css").read_text(encoding="utf-8")
    check(".shortcut-overlay" in shared_css and ".shortcut-pending" in shared_css, "style.css: keyboard shortcuts overlay styles are missing")
    check("@media print" in shared_css and ".shortcut-overlay,.shortcut-pending" in shared_css, "style.css: shortcuts overlay must stay out of print output")
    check("section-rail" in command_palette and "railProgress" in command_palette, "script.js: section indicator rail is missing")
    check(".section-rail" in shared_css and "@media(min-width:1180px)" in shared_css, "style.css: section rail must be wide-screen only")
    check('aria-current' in command_palette and "railLinks.forEach" in command_palette, "script.js: section rail must track the active section")
    check(".section-rail{display:none!important}" in shared_css, "style.css: section rail must stay out of print output")
    check("@view-transition{navigation:auto}" in shared_css, "style.css: cross-document page transitions are missing")
    check("view-transition-name:site-header" in shared_css and "::view-transition-new(root)" in shared_css, "style.css: page transition must keep the header persistent over a root crossfade")
    check(shared_css.count("::view-transition-group(*)") >= 2, "style.css: page transitions must opt out for reduced-motion and forced-colours")
except Exception as exc:
    errors.append(f"Workbench validation: could not inspect backup handling: {exc}")


# Service-worker updates remain staged until the visitor explicitly accepts them.
try:
    service_worker = (ROOT / "sw.js").read_text(encoding="utf-8")
    shell_match = re.search(r"const APP_SHELL\s*=\s*\[(.*?)\];", service_worker, re.S)
    check(shell_match is not None, "sw.js: missing a readable app-shell asset list")
    if shell_match:
        shell = shell_match.group(1)
        shell_assets = re.findall(r"""["']([^"']+)["']""", shell)
        check(len(shell_assets) == len(set(shell_assets)), "sw.js: app-shell asset list contains duplicate URLs")
        for path in PUBLIC_PAGES + ["404.html", "offline.html"]:
            check(f'"./{path}"' in shell, f"sw.js: app shell is missing {path}")
        for asset in (
            "./style.css", "./script.js", "./pwa.css", "./pwa.js",
            "./manifest.webmanifest", "./icon-192.png", "./icon-512.png",
            "./data/lighthouse-history.json", "./workbench-data.js",
        ):
            check(f'"{asset}"' in shell, f"sw.js: app shell is missing {asset}")
    check(re.search(r"""const CACHE_NAME\s*=\s*["']jt-portfolio-shell-v\d+["']""", service_worker) is not None, "sw.js: app-shell cache name must use a numbered version")
    e2e_spec = (ROOT / "tests" / "e2e" / "site.spec.cjs").read_text(encoding="utf-8")
    check(re.search(r"jt-portfolio-shell-v\d", e2e_spec) is None, "tests/e2e/site.spec.cjs: must not hard-code the app-shell cache version (it breaks CI on every cache bump)")
    check("await self.skipWaiting()" not in service_worker, "sw.js: new versions must wait for visitor approval")
    check("event.data?.type==='SKIP_WAITING'" in service_worker and "self.skipWaiting()" in service_worker, "sw.js: missing explicit update activation message")
    check("offline.html" in service_worker and "cache.match(request,{ignoreSearch:true})" in service_worker, "sw.js: missing cached-page and offline fallback handling")
    check("const response=await fetch(request);" in service_worker and "await cache.match(request)" in service_worker, "sw.js: static assets must refresh online and use cache fallback offline")

    pwa_script = (ROOT / "pwa.js").read_text(encoding="utf-8")
    for feature in ("navigator.onLine", "addEventListener('online'", "addEventListener('offline'", "registration.waiting", "updatefound", "statechange", "postMessage({ type: 'SKIP_WAITING' })", "controllerchange", "updateRequested"):
        check(feature in pwa_script, f"pwa.js: missing {feature} support")
    pwa_styles = (ROOT / "pwa.css").read_text(encoding="utf-8")
    check(pwa_styles.count("{") == pwa_styles.count("}"), "pwa.css: unbalanced curly braces")
except Exception as exc:
    errors.append(f"PWA validation: could not inspect offline updates: {exc}")


# The Observatory — labs index (24h session, 2026-12-26 22:20)
labs_html = (ROOT / "labs.html").read_text(encoding="utf-8")
labs_css = (ROOT / "labs.css").read_text(encoding="utf-8")
labs_js = (ROOT / "labs.js").read_text(encoding="utf-8")
check("Twelve instruments." in labs_html and "One observatory." in labs_html and 'id="obsDome"' in labs_html,
      "labs.html: missing observatory hero or dome star chart")
check(labs_html.count('data-lab=') == 12 and labs_html.count('class="obs-star') >= 12,
      "labs.html: expected twelve instrument cards and twelve chart stars")
for lab_href in ("playground.html", "architecture.html", "algorithms.html", "data-structures.html", "ml-lab.html",
                 "neural-lab.html", "contrast.html", "focus.html", "dashboard.html", "analytics.html", "workbench.html", "dimension.html"):
    check(f'href="{lab_href}"' in labs_html, f"labs.html: missing instrument link to {lab_href}")
check('href="labs.css?v=20261226-1"' in labs_html and 'src="labs.js?v=20261226-1"' in labs_html,
      "labs.html: observatory asset cache versions missing")
check('id="obsSearch"' in labs_html and 'id="obsRandom"' in labs_html and 'aria-live="polite"' in labs_html,
      "labs.html: missing search, surprise-me or live result count")
check("prefers-reduced-motion" in labs_css and "forced-colors" in labs_css and "@media print" in labs_css,
      "labs.css: missing reduced-motion, forced-colours or print rules")
check(labs_css.count("{") == labs_css.count("}"), "labs.css: unbalanced curly braces")
check("filterLabs" in labs_js and "sanitiseVisited" in labs_js and "jt-labs-visited-v1" in labs_js,
      "labs.js: missing filter core or visited-stamp storage")
check("eval(" not in labs_js and "new Function(" not in labs_js and "innerHTML" not in labs_js,
      "labs.js: unsafe HTML or dynamic code execution is not allowed")
check('"./labs.html"' in (ROOT / "sw.js").read_text(encoding="utf-8") and '"./labs.css"' in (ROOT / "sw.js").read_text(encoding="utf-8") and '"./labs.js"' in (ROOT / "sw.js").read_text(encoding="utf-8"),
      "sw.js: observatory page and assets must be cached offline")
check("labs.html" in (ROOT / "sitemap.xml").read_text(encoding="utf-8"), "sitemap.xml: missing labs observatory")
check('href="labs.html"' in (ROOT / "index.html").read_text(encoding="utf-8"),
      "index.html: labs observatory must be discoverable from the homepage")
shared_script = (ROOT / "script.js").read_text(encoding="utf-8")
check("labs.html" in shared_script and "'l','labs.html'" in shared_script,
      "script.js: labs observatory missing from command palette or g-l shortcut")

# The Orrery — labs 3D orbital motion (2026-12-27).
orr_css = (ROOT / "labs-3d.css").read_text(encoding="utf-8")
orr_js = (ROOT / "labs-3d.js").read_text(encoding="utf-8")
check('href="labs-3d.css?v=20270102-1"' in labs_html and 'src="labs-3d.js?v=20261227-1"' in labs_html,
      "labs.html: orrery asset cache versions missing")
check("orr-sat" in orr_css and "orr-flip" in orr_css and "orrShoot" in orr_css and "preserve-3d" in orr_css,
      "labs-3d.css: missing satellites, flip plates, shooting star or 3D dome")
check("prefers-reduced-motion" in orr_css and "forced-colors" in orr_css and "@media print" in orr_css,
      "labs-3d.css: missing reduced-motion, forced-colours or print rules")
check(orr_css.count("{") == orr_css.count("}"), "labs-3d.css: unbalanced curly braces")
check("orbitPos" in orr_js and "trailDeg" in orr_js and "tiltFor" in orr_js and "IntersectionObserver" in orr_js,
      "labs-3d.js: missing orbit core or visibility pausing")
check("eval(" not in orr_js and "new Function(" not in orr_js and "innerHTML" not in orr_js,
      "labs-3d.js: unsafe HTML or dynamic code execution is not allowed")
check('"./labs-3d.css"' in (ROOT / "sw.js").read_text(encoding="utf-8") and '"./labs-3d.js"' in (ROOT / "sw.js").read_text(encoding="utf-8"),
      "sw.js: orrery assets must be cached offline")

# Constellation Route Scenes — guided route cards carry star charts
for _route in ("route-descent", "route-ascent", "route-loop"):
    check(f'class="route-scene {_route}"' in labs_html and f".{_route}" in orr_css,
          f"labs.html/labs-3d.css: constellation route scene {_route} missing")
check(labs_html.count('class="route-scene ') == 3 and "Constellation Route Scenes" in orr_css
      and "route-orbit" in orr_css and ".route-ascent .boundary" in orr_css
      and ".route-descent .packet" in orr_css,
      "labs-3d: constellation scenes must cover Descent, Ascent and Loop")

# Command palette 2.0 — the Switchboard (script-built on every page).
palette_script = (ROOT / "script.js").read_text(encoding="utf-8")
check("paletteFuzzy" in palette_script and "paletteRank" in palette_script and "paletteSanitizeRecents" in palette_script,
      "script.js: switchboard fuzzy core missing")
check("jt-palette-recents-v1" in palette_script and "SWITCHBOARD" in palette_script and "switchboard-preview" in palette_script,
      "script.js: switchboard recents, masthead or preview pane missing")
check(all(href in palette_script for href in ("labs.html", "metro-dash.html", "resume.html", "action:theme", "action:email")),
      "script.js: switchboard catalogue is incomplete")
palette_css = (ROOT / "style.css").read_text(encoding="utf-8")
check(".command-dialog.switchboard" in palette_css and "lamp-pulse" in palette_css and "forced-colors" in palette_css,
      "style.css: switchboard styles, lamps or forced-colours rules missing")
for page in ALL_PAGES:
    page_html = (ROOT / page).read_text(encoding="utf-8")
    check('style.css?v=20261227-5' in page_html and 'script.js?v=20270101-1' in page_html and 'site-nav.css?v=20261230-1' in page_html and 'site-nav.js?v=20261230-1' in page_html,
          f"{page}: integrated navigation asset cache versions not bumped")

# The Halo Field — physics cursor companion + magnetic controls (fine pointers only).
check("haloMagnetic" in palette_script and "haloVerb" in palette_script and "halo-ring" in palette_script and "is-magnetic" in palette_script,
      "script.js: halo field core, ring or magnetic pull missing")
check("finePointer&&!reduceMotion" in palette_script and "forced-colors: active" in palette_script,
      "script.js: halo field must stay off for touch, reduced motion and forced colours")
check(".halo-ring" in palette_css and "halo-pulse" in palette_css and ".magnetic-home" in palette_css and "@media print" in palette_css,
      "style.css: halo ring, pulse, magnetic spring or print rules missing")

# The Thumb Deck — mobile bottom dock + safe-area + 44px targets.
check("thumbDeckSection" in palette_script and "thumb-deck" in palette_script and "is-tucked" in palette_script,
      "script.js: thumb deck core, dock or scroll-tuck missing")
check(".thumb-deck" in palette_css and "safe-area-inset-bottom" in palette_css and "min-height:44px" in palette_css and "deck-item.is-active" in palette_css,
      "style.css: thumb deck, safe-area or tap-target rules missing")
for page in ALL_PAGES:
    check("viewport-fit=cover" in (ROOT / page).read_text(encoding="utf-8"),
          f"{page}: viewport-fit=cover missing for the thumb deck safe area")


# The Service Manual — three deep-dive chapters (24h session, 2026-12-27).
manual_html = (ROOT / "deep-dives.html").read_text(encoding="utf-8")
manual_css = (ROOT / "deep-dives.css").read_text(encoding="utf-8")
manual_js = (ROOT / "deep-dives.js").read_text(encoding="utf-8")
check("The Service" in manual_html and "MANUAL NO." in manual_html and "JT-2026-03" in manual_html,
      "deep-dives.html: missing service-manual cover")
check(manual_html.count('class="man-chapter ') == 3 and manual_html.count('data-callout=') == 12
      and manual_html.count('class="man-step"') == 12,
      "deep-dives.html: expected three chapters, twelve callouts and twelve procedure steps")
check(all(token in manual_html for token in ("demand paging", "BCrypt", "1,806,630,912", "CAUTION — HONEST LIMIT")),
      "deep-dives.html: chapter evidence or caution boxes missing")
check("DLSS" not in manual_html and "aspiring" not in manual_html.lower(),
      "deep-dives.html: banned filler or non-owned project present")
check('href="deep-dives.css?v=20261227-1"' in manual_html and 'src="deep-dives.js?v=20261227-1"' in manual_html,
      "deep-dives.html: manual asset cache versions missing")
check("prefers-reduced-motion" in manual_css and "forced-colors" in manual_css and "@media print" in manual_css,
      "deep-dives.css: missing reduced-motion, forced-colours or print rules")
check(manual_css.count("{") == manual_css.count("}"), "deep-dives.css: unbalanced curly braces")
check(all(token in manual_js for token in ("sanitiseRead", "toggleRead", "calloutTarget", "jt-manual-read-v1")),
      "deep-dives.js: missing callout/read-stamp core")
check("eval(" not in manual_js and "new Function(" not in manual_js and "innerHTML" not in manual_js,
      "deep-dives.js: unsafe HTML or dynamic code execution is not allowed")
check(all(f'"./deep-dives.{ext}"' in (ROOT / "sw.js").read_text(encoding="utf-8") for ext in ("html", "css", "js")),
      "sw.js: service manual page and assets must be cached offline")
check("deep-dives.html" in (ROOT / "sitemap.xml").read_text(encoding="utf-8"),
      "sitemap.xml: missing service manual")
check('href="deep-dives.html"' in (ROOT / "notebook.html").read_text(encoding="utf-8")
      and 'href="deep-dives.html"' in (ROOT / "index.html").read_text(encoding="utf-8"),
      "notebook/index: service manual must be discoverable")
check("deep-dives.html" in palette_script and "thumbDeckSection" in palette_script,
      "script.js: service manual missing from command palette")

# The Dispatch Tape — changelog from the real git log (24h session, 2026-12-27).
tape_html = (ROOT / "changelog.html").read_text(encoding="utf-8")
tape_css = (ROOT / "changelog.css").read_text(encoding="utf-8")
tape_js = (ROOT / "changelog.js").read_text(encoding="utf-8")
check("SHIPPED," in tape_html and "PROMISED" in tape_html and "Dispatch Tape" in tape_html
      and "WIRE №" in tape_html,
      "changelog.html: missing dispatch-tape cover or headline")
check(tape_html.count('class="tape-strip"') >= 30
      and tape_html.count('data-copy-sha=') == tape_html.count('class="tape-strip"')
      and tape_html.count("/commit/") >= 30,
      "changelog.html: expected 30+ dispatches, each with copy button and commit link")
check(all(token in tape_html for token in ('id="tapeSearch"', 'data-filter="lab"',
      'data-filter="fix"', 'id="tapeCount"', 'id="tapeCopyStatus"', 'aria-live="polite"',
      "24-HOUR SESSION", "26 DEC — REDESIGN DAY", "LEDGER — CLOSED 27 DEC 2026")),
      "changelog.html: filter/search/copy hooks, sessions or ledger missing")
check(all(token in tape_html for token in ("af07f17", "dc58df8", "8b87778", "3de7af0")),
      "changelog.html: anchor dispatches from the git log missing")
tape_main = tape_html.split("<main", 1)[1].split("</main>", 1)[0].lower()
check("dlss" not in tape_main
      and re.search(r"\b(passionate|aspiring|explore|discover)\b", tape_main) is None,
      "changelog.html: banned filler or non-owned project present")
check('href="changelog.css?v=20261227-1"' in tape_html and 'src="changelog.js?v=20261227-1"' in tape_html,
      "changelog.html: dispatch tape asset cache versions missing")
check("prefers-reduced-motion" in tape_css and "forced-colors" in tape_css and "@media print" in tape_css,
      "changelog.css: missing reduced-motion, forced-colours or print rules")
check(tape_css.count("{") == tape_css.count("}"), "changelog.css: unbalanced curly braces")
check(all(token in tape_js for token in ("sanitiseCategory", "filterEntries", "entryMatches",
      "parseState", "stateToQuery", "data-copy-sha")),
      "changelog.js: missing filter/search/copy core")
check("eval(" not in tape_js and "new Function(" not in tape_js and "innerHTML" not in tape_js,
      "changelog.js: unsafe HTML or dynamic code execution is not allowed")
check(all(f'"./changelog.{ext}"' in (ROOT / "sw.js").read_text(encoding="utf-8") for ext in ("html", "css", "js")),
      "sw.js: dispatch tape page and assets must be cached offline")
check("changelog.html" in (ROOT / "sitemap.xml").read_text(encoding="utf-8"),
      "sitemap.xml: missing dispatch tape")
check('href="changelog.html"' in (ROOT / "notebook.html").read_text(encoding="utf-8")
      and 'href="changelog.html"' in (ROOT / "index.html").read_text(encoding="utf-8"),
      "notebook/index: dispatch tape must be discoverable")
check("changelog.html" in palette_script and "changelog shipped dispatch releases history" in palette_script
      and "'technologies.html','deep-dives.html','gallery.html','changelog.html','resume.html'" in palette_script,
      "script.js: dispatch tape missing from command palette or thumb deck proof list")

# The Specimen Cabinet — verbatim code gallery (24h session, 2026-12-27).
cab_html = (ROOT / "gallery.html").read_text(encoding="utf-8")
cab_css = (ROOT / "gallery.css").read_text(encoding="utf-8")
cab_js = (ROOT / "gallery.js").read_text(encoding="utf-8")
check("Specimen Cabinet" in cab_html and "JT-2026-08" in cab_html and "pinned" in cab_html,
      "gallery.html: missing specimen-cabinet cover")
check(cab_html.count('class="cab-specimen"') == 8
      and cab_html.count("data-copy-specimen=") == 8
      and cab_html.count("HONEST LIMIT") == 8,
      "gallery.html: expected eight specimens, copy buttons and honest limits")
check(all(token in cab_html for token in ("value &amp; 255", "h * 31", "dOut = out - label",
      "0.2126*red", "paletteFuzzy", "left[i] &lt;= right[j]", "VERBATIM")),
      "gallery.html: verbatim specimen code missing")
cab_main = cab_html.split("<main", 1)[1].split("</main>", 1)[0].lower()
check("dlss" not in cab_main
      and re.search(r"\b(passionate|aspiring|explore|discover)\b", cab_main) is None,
      "gallery.html: banned filler or non-owned project present")
check('href="gallery.css?v=20261227-1"' in cab_html and 'src="gallery.js?v=20261227-1"' in cab_html,
      "gallery.html: specimen cabinet asset cache versions missing")
check("prefers-reduced-motion" in cab_css and "forced-colors" in cab_css and "@media print" in cab_css,
      "gallery.css: missing reduced-motion, forced-colours or print rules")
check(cab_css.count("{") == cab_css.count("}"), "gallery.css: unbalanced curly braces")
check(all(token in cab_js for token in ("sanitiseWing", "filterSpecimens", "tokenizeCode",
      "parseState", "stateToQuery", "data-copy-specimen")),
      "gallery.js: missing filter/search/copy/tokenizer core")
check("eval(" not in cab_js and "new Function(" not in cab_js and "innerHTML" not in cab_js,
      "gallery.js: unsafe HTML or dynamic code execution is not allowed")
check(all(f'"./gallery.{ext}"' in (ROOT / "sw.js").read_text(encoding="utf-8") for ext in ("html", "css", "js")),
      "sw.js: specimen cabinet page and assets must be cached offline")
cab3d_css = (ROOT / "gallery-3d.css").read_text(encoding="utf-8")
check("cab-lamp" in cab_html and "cab-shaft" in cab3d_css and "cab-halo" in cab3d_css
      and "cab-mote" in cab3d_css and "gallery-3d.css?v=20261228-1" in cab_html
      and '"./gallery-3d.css"' in (ROOT / "sw.js").read_text(encoding="utf-8"),
      "gallery: gorgeous cabinet lamplight layer missing")
check("gallery.html" in (ROOT / "sitemap.xml").read_text(encoding="utf-8"),
      "sitemap.xml: missing specimen cabinet")
check('href="gallery.html"' in (ROOT / "notebook.html").read_text(encoding="utf-8")
      and 'href="gallery.html"' in (ROOT / "index.html").read_text(encoding="utf-8"),
      "notebook/index: specimen cabinet must be discoverable")
check("gallery.html" in palette_script and "code gallery specimens source" in palette_script
      and "'technologies.html','deep-dives.html','gallery.html','changelog.html','resume.html'" in palette_script,
      "script.js: specimen cabinet missing from command palette or thumb deck proof list")

# The Dimension Engine — software 3D renderer lab (24h session, 2026-12-27, 3D direction).
dim_html = (ROOT / "dimension.html").read_text(encoding="utf-8")
dim_css = (ROOT / "dimension.css").read_text(encoding="utf-8")
dim_js = (ROOT / "dimension.js").read_text(encoding="utf-8")
check("Depth," in dim_html and "computed" in dim_html and 'id="dimCanvas"' in dim_html
      and "NO WEBGL" in dim_html,
      "dimension.html: missing hologram cover or canvas stage")
check(dim_html.count("data-mesh=") == 5 and dim_html.count("data-mode=") == 4
      and "Honest limit" in dim_html and "painter" in dim_html,
      "dimension.html: expected five meshes, four modes and honest limit")
dim_main = dim_html.split("<main", 1)[1].split("</main>", 1)[0].lower()
check("dlss" not in dim_main
      and re.search(r"\b(passionate|aspiring|explore|discover)\b", dim_main) is None,
      "dimension.html: banned filler or non-owned project present")
check('href="dimension.css?v=20261227-1"' in dim_html and 'src="dimension.js?v=20261227-1"' in dim_html,
      "dimension.html: dimension asset cache versions missing")
check("prefers-reduced-motion" in dim_css and "forced-colors" in dim_css and "@media print" in dim_css,
      "dimension.css: missing reduced-motion, forced-colours or print rules")
check(dim_css.count("{") == dim_css.count("}"), "dimension.css: unbalanced curly braces")
check(all(token in dim_js for token in ("buildMesh", "renderFrame", "faceNormal", "torusKnot",
      "metroTrain", "sanitiseState", "culled")),
      "dimension.js: missing renderer pipeline core")
check("eval(" not in dim_js and "new Function(" not in dim_js and "innerHTML" not in dim_js
      and "webgl" not in dim_js.lower().replace("no webgl", ""),
      "dimension.js: unsafe code or WebGL shortcut is not allowed")
check(all(f'"./dimension.{ext}"' in (ROOT / "sw.js").read_text(encoding="utf-8") for ext in ("html", "css", "js")),
      "sw.js: dimension page and assets must be cached offline")
check("dimension.html" in (ROOT / "sitemap.xml").read_text(encoding="utf-8"),
      "sitemap.xml: missing dimension engine")
check('href="dimension.html"' in (ROOT / "labs.html").read_text(encoding="utf-8")
      and 'href="dimension.html"' in (ROOT / "index.html").read_text(encoding="utf-8"),
      "labs/index: dimension engine must be discoverable")
check('id="depthField"' in home_html and 'home-depth.css?v=20270102-1' in home_html
      and 'home-depth.js?v=20261231-10' in home_html and home_html.count("data-tilt") >= 6,
      "index.html: depth field canvas, assets or tilt panels missing")
depth_js = (ROOT / "home-depth.js").read_text(encoding="utf-8")
depth_css = (ROOT / "home-depth.css").read_text(encoding="utf-8")
check("makeField" in depth_js and "project" in depth_js and "tiltAngles" in depth_js
      and "prefers-reduced-motion" in depth_js and "IntersectionObserver" in depth_js,
      "home-depth.js: 3D field core or motion guards missing")
check("innerHTML" not in depth_js and "eval(" not in depth_js,
      "home-depth.js: unsafe code is not allowed")
check("preserve-3d" in depth_css and "prefers-reduced-motion" in depth_css
      and "forced-colors" in depth_css and "@media print" in depth_css,
      "home-depth.css: depth layers or accessibility rules missing")
check(depth_css.count("{") == depth_css.count("}"), "home-depth.css: unbalanced curly braces")
# Lab Scenes — each homepage lab card carries a CSS miniature of its lab
for _scene in ("scene-arch", "scene-cpu", "scene-algo", "scene-struct",
               "scene-ml", "scene-neural", "scene-contrast", "scene-time"):
    check(f'class="lab-scene {_scene}"' in home_html and f".{_scene}" in depth_css,
          f"index.html/home-depth.css: lab scene {_scene} missing")
check(home_html.count('class="lab-scene ') == 8 and ".lab-scene" in depth_css
      and "lab-swap" in depth_css and "lab-disc" in depth_css,
      "home-depth: lab scenes must cover all eight homepage lab cards")
# Proof Scenes — evidence cards carry proof miniatures; Metro Dash is the 4th proof
for _proof in ("proof-ci", "proof-cinema", "proof-iso", "proof-metro"):
    check(f'class="proof-scene {_proof}"' in home_html and f".{_proof}" in depth_css,
          f"index.html/home-depth.css: proof scene {_proof} missing")
check(home_html.count('class="proof-scene ') == 4 and "Proof Scenes" in depth_css
      and "proof-ring" in depth_css and "proof-disc" in depth_css and "proof-train" in depth_css,
      "home-depth: proof scenes must cover all four evidence cards")
check("04 / METRO DASH 3D" in home_html and "PLAYABLE · LEADERBOARD API" in home_html
      and "Durable leaderboard storage" in home_html
      and "repeat(4,minmax(0,1fr))" in depth_css,
      "index.html: Metro Dash proof card or four-column proof grid missing")
# Now Scenes — every NOW card carries a living miniature of the work itself
for _now in ("now-stream", "now-ship", "now-study", "now-ai"):
    check(f'class="now-scene {_now}"' in home_html and f".{_now}" in depth_css,
          f"index.html/home-depth.css: now scene {_now} missing")
check(home_html.count('class="now-scene ') == 4 and "Now Scenes" in depth_css
      and "now-rung" in depth_css and "now-seal" in depth_css and "now-screen" in depth_css,
      "home-depth: now scenes must cover all four NOW cards")
# Offer Scenes — every service card carries a living miniature of the offer
for _offer in ("offer-web", "offer-api", "offer-rank", "offer-metal"):
    check(f'class="offer-scene {_offer}"' in home_html and f".{_offer}" in depth_css,
          f"index.html/home-depth.css: offer scene {_offer} missing")
check(home_html.count('class="offer-scene ') == 4 and "Offer Scenes" in depth_css
      and "offer-pane" in depth_css and "offer-packet" in depth_css and "offer-ring" in depth_css,
      "home-depth: offer scenes must cover all four service cards")
# Route Scenes — every Start Here route card carries a living miniature
for _route in ("route-judge", "route-build", "route-read", "route-run"):
    check(f'class="route-scene {_route}"' in home_html and f".{_route}" in depth_css,
          f"index.html/home-depth.css: route scene {_route} missing")
check(home_html.count('class="route-scene ') == 4 and "Route Scenes" in depth_css
      and "route-float" in depth_css and ".route-run .cube" in depth_css and ".route-read .page" in depth_css,
      "home-depth: route scenes must cover all four route cards")
# Method Scenes — every How I Work step card carries a living miniature
for _method in ("method-map", "method-build", "method-test", "method-publish"):
    check(f'class="method-scene {_method}"' in home_html and f".{_method}" in depth_css,
          f"index.html/home-depth.css: method scene {_method} missing")
check(home_html.count('class="method-scene ') == 4 and "Method Scenes" in depth_css
      and "method-float" in depth_css and ".method-map .pin" in depth_css and ".method-publish .flag" in depth_css,
      "home-depth: method scenes must cover all four method steps")
# Notebook Scenes — every notebook card carries a living miniature of its note
for _note in ("note-states", "note-layers", "note-proof"):
    check(f'class="note-scene {_note}"' in home_html and f".{_note}" in depth_css,
          f"index.html/home-depth.css: notebook scene {_note} missing")
check(home_html.count('class="note-scene ') == 3 and "Notebook Scenes" in depth_css
      and "note-float" in depth_css and ".note-states .keyring" in depth_css and ".note-proof .chain" in depth_css,
      "home-depth: notebook scenes must cover all three notebook cards")
# Discipline Scenes — every Arsenal layer card carries a living miniature
for _disc in ("disc-systems", "disc-software", "disc-algorithms", "disc-intelligence", "disc-interface"):
    check(f'class="disc-scene {_disc}"' in home_html and f".{_disc}" in depth_css,
          f"index.html/home-depth.css: discipline scene {_disc} missing")
check(home_html.count('class="disc-scene ') == 5 and "Discipline Scenes" in depth_css
      and "disc-float" in depth_css and ".disc-systems .chip" in depth_css and ".disc-interface .cursor" in depth_css,
      "home-depth: discipline scenes must cover all five Arsenal layers")
# Ledger Scenes — every Briefing proof-ledger stat carries a living miniature
for _ledger in ("ledger-builds", "ledger-commits", "ledger-labs", "ledger-pages"):
    check(f'class="ledger-scene {_ledger}"' in home_html and f".{_ledger}" in depth_css,
          f"index.html/home-depth.css: ledger scene {_ledger} missing")
check(home_html.count('class="ledger-scene ') == 4 and "Ledger Scenes" in depth_css
      and "ledger-rise" in depth_css and ".ledger-builds .tower" in depth_css and ".ledger-pages .sheet" in depth_css,
      "home-depth: ledger scenes must cover all four Briefing stats")
# Atlas Scenes — every site-map territory carries a living miniature
for _atlas in ("atlas-start", "atlas-work", "atlas-labs", "atlas-story", "atlas-proof"):
    check(f'class="atlas-scene {_atlas}"' in home_html and f".{_atlas}" in depth_css,
          f"index.html/home-depth.css: atlas scene {_atlas} missing")
check(home_html.count('class="atlas-scene ') == 5 and "Atlas Scenes" in depth_css
      and "atlas-orbit" in depth_css and ".atlas-start .arch" in depth_css and ".atlas-proof .seal" in depth_css,
      "home-depth: atlas scenes must cover all five site-map territories")
# Lens Scenes — every Briefing audience panel carries a living miniature
for _lens in ("lens-recruiter", "lens-freelance", "lens-research"):
    check(f'class="lens-scene {_lens}"' in home_html and f".{_lens}" in depth_css,
          f"index.html/home-depth.css: lens scene {_lens} missing")
check(home_html.count('class="lens-scene ') == 3 and "Lens Scenes" in depth_css
      and "lens-scan" in depth_css and ".lens-recruiter .lens" in depth_css and ".lens-research .scope" in depth_css,
      "home-depth: lens scenes must cover all three Briefing panels")
# Trio Scenes — every evidence-strip plate carries a living miniature
for _trio in ("trio-flagships", "trio-labs", "trio-pages"):
    check(f'class="trio-scene {_trio}"' in home_html and f".{_trio}" in depth_css,
          f"index.html/home-depth.css: trio scene {_trio} missing")
check(home_html.count('class="trio-scene ') == 3 and "Trio Scenes" in depth_css
      and "trio-cell" in depth_css and ".trio-flagships .gem-train" in depth_css and ".trio-pages .seal" in depth_css,
      "home-depth: trio scenes must cover all three evidence plates")
# Why Scenes — every offer-why plate carries a living miniature
for _why in ("why-direct", "why-proof", "why-limits", "why-commits"):
    check(f'class="why-scene {_why}"' in home_html and f".{_why}" in depth_css,
          f"index.html/home-depth.css: why scene {_why} missing")
check(home_html.count('class="why-scene ') == 4 and "Why Scenes" in depth_css
      and "why-travel" in depth_css and ".why-proof .seal" in depth_css and ".why-limits .flag" in depth_css,
      "home-depth: why scenes must cover all four offer-why plates")
# Process Scenes — every process-strip step carries a living miniature
for _proc in ("proc-discover", "proc-design", "proc-build", "proc-test", "proc-ship"):
    check(f'class="proc-scene {_proc}"' in home_html and f".{_proc}" in depth_css,
          f"index.html/home-depth.css: process scene {_proc} missing")
check(home_html.count('class="proc-scene ') == 5 and "Process Scenes" in depth_css
      and "proc-launch" in depth_css and ".proc-test .shield" in depth_css and ".proc-ship .rocket" in depth_css,
      "home-depth: process scenes must cover all five process steps")
# Finale Scenes — every way-to-work plate in the contact panel carries a living miniature
for _fin in ("fin-build", "fin-research", "fin-bridge"):
    check(f'class="fin-scene {_fin}"' in home_html and f".{_fin}" in depth_css,
          f"index.html/home-depth.css: finale scene {_fin} missing")
check(home_html.count('class="fin-scene ') == 3 and "Finale Scenes" in depth_css
      and "fin-cross" in depth_css and ".fin-research .flask" in depth_css and ".fin-bridge .packet" in depth_css,
      "home-depth: finale scenes must cover all three ways to work")
# Colophon Scenes — the closing motto plates carry living miniatures
for _col in ("col-design", "col-build", "col-prove"):
    check(f'class="col-scene {_col}"' in home_html and f".{_col}" in depth_css,
          f"index.html/home-depth.css: colophon scene {_col} missing")
check(home_html.count('class="col-scene ') == 3 and "Colophon Scenes" in depth_css
      and "col-spin" in depth_css and ".col-build .brick" in depth_css and ".col-prove .seal" in depth_css,
      "home-depth: colophon scenes must cover Design, Build and Prove")
# Orbit Chip Scenes — each hero flagship chip carries its living miniature
for _orb in ("orb-nexa", "orb-story", "orb-mac", "orb-metro"):
    check(f'class="orb-scene {_orb}"' in home_html and f".{_orb}" in depth_css,
          f"index.html/home-depth.css: orbit chip scene {_orb} missing")
check(home_html.count('class="orb-scene ') == 4 and "Orbit Chip Scenes" in depth_css
      and "orb-slide" in depth_css and ".orb-nexa .die" in depth_css and ".orb-metro .train" in depth_css,
      "home-depth: orbit chip scenes must cover all four flagships")
# Broadcast Plate Scenes — live strip commit graph + flagship ticker
for _tick in ("tick-nexa", "tick-story", "tick-mac", "tick-metro"):
    check(f'class="tick {_tick}"' in home_html and f".{_tick} i" in depth_css,
          f"index.html/home-depth.css: broadcast ticker {_tick} missing")
check(home_html.count('class="tick tick-') == 4 and "Broadcast Plate Scenes" in depth_css
      and "cast-packet" in depth_css and ".cast-scene .packet" in depth_css
      and 'class="cast-scene"' in home_html,
      "home-depth: broadcast plate must carry commit graph and four flagship ticks")
check("if(menuClickPending){" in (ROOT / "script.js").read_text(encoding="utf-8")
      and "event.detail!==0&&menuClickPending" not in (ROOT / "script.js").read_text(encoding="utf-8"),
      "script.js: MAP trailing click must be swallowed regardless of detail (dead-tap guard)")
check("now-beacon" in depth_css and "initNow" in depth_js and "--nmx2" in depth_css,
      "home-depth: Now Aurora layer missing")
check('class="aurora-orbit"' in home_html and home_html.count("orbit-chip") >= 4
      and ".aurora-orbit" in depth_css and "orbit-spin" in depth_css,
      "home-depth: Aurora Orbit hero layer missing")
check(home_html.count("aurora-curtain") >= 3 and "shooting-star" in home_html
      and "curtain-sway" in depth_css and "@media(max-width:1024px)" in depth_css
      and "max-width:1024px){.home-page-main .aurora-orbit{display:none}" not in depth_css,
      "home-depth: Aurora Curtain + phone orbit scene missing")
check(home_html.count("prism-beam") >= 3 and "prism-falls" in home_html and "prism-shard" in (ROOT / "home-depth.css").read_text(encoding="utf-8"), "index.html: Prism Falls flagship layer missing")
check("hero-aurora" in home_html and "hero-ring" in depth_css and "--scene-x" in depth_css and "--scene-x" in depth_js,
      "home-depth: gorgeous cinematic layer missing")
check("initGestures" in depth_js and "Gesture Orbit" in depth_css and "--spin" in depth_css, "home-depth: Gesture Orbit polish missing")
check("initLabs" in depth_js and "Instrument Deck" in depth_css and "--lry" in depth_css, "home-depth: Instrument Deck labs layer missing")
check("initProof" in depth_js and "Proof Vault" in depth_css and "--pry" in depth_css and "proof-beacon" in depth_css, "home-depth: Proof Vault evidence layer missing")
check("initNotes" in depth_js and "Margin Notes" in depth_css and "--nry" in depth_css and "counter(note)" in depth_css, "home-depth: Margin Notes notebook layer missing")
check("initFinale" in depth_js and "Signal Finale" in depth_css and "finale-pulse" in depth_css and "--fmx" in depth_css, "home-depth: Signal Finale contact layer missing")
check("initMethod" in depth_js and "Method Orbit" in depth_css and "method-orbit" in depth_css and "--method-hue" in depth_css and "orbit-ring" in home_html, "home-depth: Method Orbit about layer missing")
check("initAtlas" in depth_js and "Atlas Constellation" in depth_css and "--atlas" in depth_css and "atlas-live" in home_html and home_html.count("atlas-count") == 5, "home-depth: Atlas Constellation site-map layer missing")
check("initSignal" in depth_js and "ON AIR Signal Rail" in depth_css and "--sry" in depth_css and "signal-eq" in home_html, "home-depth: ON AIR Signal Rail live strip layer missing")
check("initTriptych" in depth_js and "Proof Triptych" in depth_css and "--tmx" in depth_css and "triptych-pulse" in depth_css and 'class="evidence-item" data-tilt href="labs.html"' in home_html, "home-depth: Proof Triptych evidence layer missing")
check("initColophon" in depth_js and "Aurora Colophon" in depth_css and "--cmx" in depth_css
      and "colophon-pulse" in depth_css and 'class="footer colophon"' in home_html
      and 'id="colophonClock"' in home_html and "Asia/Dhaka" in depth_js
      and '<a href="metro-dash.html">Metro Dash 3D</a></div>' in home_html,
      "home-depth: Aurora Colophon footer layer missing")
check("initBeacon" in depth_js and "Beacon Deck" in depth_css and "--bmx" in depth_css
      and "beacon-pulse" in depth_css and "showcase-projects" in home_html,
      "home-depth: Beacon Deck hero layer missing")
check("initSwipeDeck" in depth_js and "Flagship Swipe Deck" in depth_css
      and "deck-in-next" in depth_css and "deck-hint" in depth_js
      and "touch-action:pan-y" in depth_css and "project-stage" in home_html,
      "home-depth: Flagship Swipe Deck layer missing")
check("initSignature" in depth_js and "Aurora Signature" in depth_css
      and "sig-flow" in depth_css and "--smx" in depth_css
      and "home-button-primary" in home_html,
      "home-depth: Aurora Signature CTA layer missing")
check("initMasthead" in depth_js and "Masthead Aurora" in depth_css
      and "--mast-x" in depth_css and "mast-shine" in depth_css
      and "mast-beacon" in depth_css and 'id="homeTitle"' in home_html,
      "home-depth: Masthead Aurora hero layer missing")
check("initRoutes" in depth_js and "Route Constellation" in depth_css and "--rry" in depth_css, "home-depth: Route Constellation layer missing")
check("initArsenal" in depth_js and "Arsenal Stack" in depth_css and "--arsenal" in depth_css, "home-depth: Arsenal Stack 3D layer missing")
check("Arsenal Aurora Deck" in depth_css and "arsenal-flow" in depth_css and "arsenal-pulse" in depth_css
      and "discipline-hint" in home_html and "is-pulsed" in depth_js,
      "home-depth: Arsenal Aurora Deck polish missing")
check(all(f'"./home-depth.{ext}"' in (ROOT / "sw.js").read_text(encoding="utf-8") for ext in ("css", "js")),
      "sw.js: depth field assets must be cached offline")
check("dimension.html" in palette_script and "3d dimension renderer hologram" in palette_script
      and "'architecture.html','dimension.html','contrast.html','focus.html'" in palette_script,
      "script.js: dimension engine missing from command palette or thumb deck labs list")

# The Coverflow Deck — projects page full 3D.
projects_html = (ROOT / "projects.html").read_text(encoding="utf-8")
check('id="deck3dStage"' in projects_html and projects_html.count("deck3d-card") >= 4
      and 'projects-3d.css?v=20261229-1' in projects_html
      and 'projects-3d.js?v=20261229-1' in projects_html,
      "projects.html: coverflow deck stage, cards or assets missing")
deck_js = (ROOT / "projects-3d.js").read_text(encoding="utf-8")
deck_css = (ROOT / "projects-3d.css").read_text(encoding="utf-8")
check("coverflowTransform" in deck_js and "clampIndex" in deck_js
      and "prefers-reduced-motion" in deck_js and "IntersectionObserver" in deck_js
      and "ArrowLeft" in deck_js,
      "projects-3d.js: coverflow core, keyboard or motion guards missing")
check("innerHTML" not in deck_js and "eval(" not in deck_js,
      "projects-3d.js: unsafe code is not allowed")
check("preserve-3d" in deck_css and "perspective" in deck_css
      and "prefers-reduced-motion" in deck_css and "forced-colors" in deck_css
      and "@media print" in deck_css,
      "projects-3d.css: 3D layers or accessibility rules missing")
check(deck_css.count("{") == deck_css.count("}"), "projects-3d.css: unbalanced curly braces")
check("deck3d-spot" in projects_html and "deck3d-cone" in deck_css and "deck3d-pool" in deck_css
      and "is-dragging" in deck_js and "velocity" in deck_js and "data-accent" in deck_js,
      "projects spotlight stage / drag-follow gesture missing")
check(".page-intro.intro-visible{filter:blur(0)" in (ROOT / "signature-motion.css").read_text(encoding="utf-8"),
      "signature-motion.css: mobile intro must un-blur when visible")
check("proj-aurora" in projects_html and "proj-ring" in deck_css and "proj-beam" in deck_css,
      "projects: cinematic aurora layer missing")
labs_html = (ROOT / "labs.html").read_text(encoding="utf-8")
labs3d_css = (ROOT / "labs-3d.css").read_text(encoding="utf-8")
check("obs-nebula" in labs_html and "obs-ring" in labs3d_css and "obs-beam" in labs3d_css
      and "labs-3d.css?v=20270102-1" in labs_html,
      "labs: gorgeous nebula layer missing")
about_html = (ROOT / "about.html").read_text(encoding="utf-8")
about3d_css = (ROOT / "about-3d.css").read_text(encoding="utf-8")
check("stage-aurora" in about_html and "stage-ring" in about3d_css and "stage-beam" in about3d_css
      and "about-3d.css?v=20261228-1" in about_html,
      "about: gorgeous stage aurora layer missing")
check(all(f'"./projects-3d.{ext}"' in (ROOT / "sw.js").read_text(encoding="utf-8") for ext in ("css", "js")),
      "sw.js: coverflow deck assets must be cached offline")

# The Diorama — case-study pages full 3D.
for case_page in ("nexa-machine.html", "storyspace.html", "mac-os.html", "metro-dash.html"):
    case_html = (ROOT / case_page).read_text(encoding="utf-8")
    check('case-3d.css?v=20261228-2' in case_html and 'case-3d.js?v=20261228-2' in case_html,
          f"{case_page}: diorama 3D assets missing")
dio_js = (ROOT / "case-3d.js").read_text(encoding="utf-8")
dio_css = (ROOT / "case-3d.css").read_text(encoding="utf-8")
check("tiltAngles" in dio_js and "parallaxShift" in dio_js and "dio-cube" in dio_js
      and "prefers-reduced-motion" in dio_js and "IntersectionObserver" in dio_js,
      "case-3d.js: diorama core, cube or motion guards missing")
check("innerHTML" not in dio_js and "eval(" not in dio_js,
      "case-3d.js: unsafe code is not allowed")
check("preserve-3d" in dio_css and "translateZ(84px)" in dio_css and "dio-spin" in dio_css
      and "prefers-reduced-motion" in dio_css and "forced-colors" in dio_css
      and "@media print" in dio_css,
      "case-3d.css: 3D layers or accessibility rules missing")
check(dio_css.count("{") == dio_css.count("}"), "case-3d.css: unbalanced curly braces")
check(all(f'"./case-3d.{ext}"' in (ROOT / "sw.js").read_text(encoding="utf-8") for ext in ("css", "js")),
      "sw.js: diorama assets must be cached offline")
check("dio-aurora" in dio_js and "dio-ring" in dio_css and "dio-beam" in dio_css,
      "case: gorgeous silicon aurora layer missing")
check("dio-chip" in dio_js and "CHIPS" in dio_js and "DEMAND PAGING" in dio_js
      and "DHAKA METRO" in dio_js,
      "case-3d.js: signature scene chips missing")
check("dio-halo" in dio_css and "dio-spark" in dio_css and "dio-bob" in dio_css
      and "dio-rise" in dio_css,
      "case-3d.css: signature scene halo/sparks missing")
check("DLSS" not in dio_js and "DLSS" not in dio_css,
      "case: DLSS must never be featured")


# The Kinetic Loom — site-wide animation system.
for loom_page in ALL_PAGES:
    loom_html = (ROOT / loom_page).read_text(encoding="utf-8")
    check(('motion.css?v=20261227-2' in loom_html or 'signature-motion.css?v=20261228-1' in loom_html) and 'motion.js?v=20261227-2' in loom_html,
          f"{loom_page}: kinetic loom assets missing")
loom_js = (ROOT / "motion.js").read_text(encoding="utf-8")
loom_css = (ROOT / "motion.css").read_text(encoding="utf-8")
check(all(k in loom_js for k in ("staggerDelay", "magneticOffset", "particleStep",
      "scrollProgress", "km-intro", "km-ticker", "IntersectionObserver",
      "prefers-reduced-motion", "pointer: fine", "visibilitychange")),
      "motion.js: loom core, intro, ticker or motion guards missing")
check("innerHTML" not in loom_js and "eval(" not in loom_js,
      "motion.js: unsafe code is not allowed")
check(all(k in loom_css for k in ("km-sweep", "km-word-in", "km-marquee",
      "km-drift-a", "km-shine", "prefers-reduced-motion", "forced-colors",
      "@media print")),
      "motion.css: loom animations or accessibility rules missing")
check(loom_css.count("{") == loom_css.count("}"), "motion.css: unbalanced curly braces")
check(all(f'"./motion.{ext}"' in (ROOT / "sw.js").read_text(encoding="utf-8") for ext in ("css", "js")),
      "sw.js: kinetic loom assets must be cached offline")

# The Signal Trace — timeline oscilloscope 3D/animation layer (2026-12-27).
trace_css = (ROOT / "timeline-3d.css").read_text(encoding="utf-8")
trace_js = (ROOT / "timeline-3d.js").read_text(encoding="utf-8")
check('href="timeline-3d.css?v=20261228-1"' in timeline_html and 'src="timeline-3d.js?v=20261227-1"' in timeline_html,
      "timeline.html: signal trace asset cache versions missing")
check(all(k in trace_css for k in ("st-scope", "st-pulse", "stScan", "stFlipIn",
      "stStation", "preserve-3d", "prefers-reduced-motion", "forced-colors", "@media print")),
      "timeline-3d.css: missing scope, pulses, flip plates or accessibility rules")
check(trace_css.count("{") == trace_css.count("}"), "timeline-3d.css: unbalanced curly braces")
check("tl-aurora" in timeline_html and "tl-stream" in trace_css and "tl-ring" in trace_css
      and "tl-ember" in trace_css and "timeline-3d.css?v=20261228-1" in timeline_html,
      "timeline: gorgeous chronicle aurora layer missing")
check(all(k in trace_js for k in ("pulseFrac", "tiltFor", "staggerDelay", "countValue",
      "IntersectionObserver", "MutationObserver", "visibilitychange")),
      "timeline-3d.js: missing trace core, feed watching or visibility pausing")
check("eval(" not in trace_js and "new Function(" not in trace_js and "innerHTML" not in trace_js,
      "timeline-3d.js: unsafe HTML or dynamic code execution is not allowed")
check(all(f'"./timeline-3d.{ext}"' in (ROOT / "sw.js").read_text(encoding="utf-8") for ext in ("css", "js")),
      "sw.js: signal trace assets must be cached offline")

# The Proof Reactor — technologies 3D/animation layer (2026-12-27).
reactor_css = (ROOT / "technologies-3d.css").read_text(encoding="utf-8")
reactor_js = (ROOT / "technologies-3d.js").read_text(encoding="utf-8")
check('href="technologies-3d.css?v=20261228-1"' in technologies_html and 'src="technologies-3d.js?v=20261227-1"' in technologies_html
      and 'src="technologies.js?v=20261227-1"' in technologies_html,
      "technologies.html: proof reactor asset cache versions missing")
check(all(k in reactor_css for k in ("pr-reactor", "pr-cube", "prSpin", "prOrbitA",
      "prProofPop", "prFlipIn", "preserve-3d", "prefers-reduced-motion",
      "forced-colors", "@media print")),
      "technologies-3d.css: missing reactor, cube, orbits or accessibility rules")
check(reactor_css.count("{") == reactor_css.count("}"), "technologies-3d.css: unbalanced curly braces")
check("pr-aurora" in technologies_html and "pr-prism" in reactor_css and "pr-halo" in reactor_css
      and "pr-spark" in reactor_css and "technologies-3d.css?v=20261228-1" in technologies_html
      and all(k in reactor_css for k in ("prefers-reduced-motion", "forced-colors", "@media print")),
      "technologies: prismatic proof aurora layer or fallbacks missing")
check("C++20 · NEXA" in technologies_html and "SPRING · STORYSPACE" in technologies_html
      and "THREE.JS · METRO DASH" in technologies_html,
      "technologies: prism proof chips missing")
check(all(k in reactor_js for k in ("tiltFor", "staggerDelay", "countValue",
      "parseFact", "formatFact", "IntersectionObserver", "MutationObserver",
      "visibilitychange")),
      "technologies-3d.js: missing reactor core, grid watching or visibility pausing")
check("eval(" not in reactor_js and "new Function(" not in reactor_js and "innerHTML" not in reactor_js,
      "technologies-3d.js: unsafe HTML or dynamic code execution is not allowed")
check(all(f'"./technologies-3d.{ext}"' in (ROOT / "sw.js").read_text(encoding="utf-8") for ext in ("css", "js")),
      "sw.js: proof reactor assets must be cached offline")
check("32-page site" in technologies_html and "31-page site" in technologies_script,
      "technologies: portfolio page count must stay current")


# The 60-Second Briefing — attractive-info dossier (2026-12-27).
briefing_css = (ROOT / "briefing.css").read_text(encoding="utf-8")
briefing_js = (ROOT / "briefing.js").read_text(encoding="utf-8")
check('id="briefing"' in home_html and 'briefing.css?v=20261229-2' in home_html
      and 'briefing.js?v=20261229-2' in home_html
      and all(k in home_html for k in ("briefPanelRecruiter", "briefPanelFreelance",
              "briefPanelResearch", "SKILL → PROOF MAP", "COPY THE BRIEFING",
              "VERIFIED", "data-count=\"100\"")),
      "index.html: 60-second briefing section or assets missing")
check("<strong>12</strong><span>INTERACTIVE LABS</span>" in home_html
      and "<strong>32</strong><span>PAGES, HAND-BUILT</span>" in home_html,
      "index.html: evidence strip counts must stay current (12 labs, 32 pages)")
check(all(k in briefing_css for k in ("briefing-board", "bfScan", "bfPanel",
      "briefing-stamp", "bf-reveal", "prefers-reduced-motion",
      "forced-colors", "@media print")),
      "briefing.css: missing board, scan, tabs, reveal or accessibility rules")
check(briefing_css.count("{") == briefing_css.count("}"), "briefing.css: unbalanced curly braces")
check(all(k in briefing_js for k in ("summaryText", "countValue", "formatCount",
      "tiltFor", "nextTabIndex", "IntersectionObserver", "clipboard")),
      "briefing.js: missing briefing core, tabs, count-up or copy wiring")
check("eval(" not in briefing_js and "new Function(" not in briefing_js and "innerHTML" not in briefing_js,
      "briefing.js: unsafe HTML or dynamic code execution is not allowed")
check(all(f'"./briefing.{ext}"' in (ROOT / "sw.js").read_text(encoding="utf-8") for ext in ("css", "js")),
      "sw.js: briefing assets must be cached offline")
check('data-lens="recruiter"' in home_html and "briefing-swipe" in home_html
      and 'data-count="32"' in home_html and "7,400+ validator checks" in home_html
      and all(k in briefing_css for k in ("--lens", "bf-from-right", "bf-from-left",
              "briefing-swipe", "--mx"))
      and all(k in briefing_js for k in ("swipeDirection", "LENSES", "data-lens")),
      "briefing lens deck: lens hues, swipe switch, spotlight or fresh counts missing")
check("Dossier Aurora" in briefing_css and "--bf-x" in briefing_css
      and "bfShine" in briefing_css and "bfBeacon" in briefing_css
      and "--row" in briefing_css and "--rmx" in briefing_css
      and "--bf-x" in briefing_js and "is-shining" in briefing_js
      and "7,400+ automated checks" in home_html and "7,300+" not in home_html,
      "briefing dossier aurora: gradient headline, hue proof rows, spotlight or fresh counts missing")

# The Offer Deck — gorgeous 3D services + attractive info (2026-12-27).
offer_css = (ROOT / "offer.css").read_text(encoding="utf-8")
offer_js = (ROOT / "offer.js").read_text(encoding="utf-8")
check('offer-deck' in home_html and 'offer.css?v=20261229-1' in home_html
      and 'offer.js?v=20261229-1' in home_html
      and all(k in home_html for k in ("PICK YOUR PROBLEM", "offer-chip",
              "offer-deliverables", "offer-why", "COPY THE BRIEF STARTER",
              'data-offer="systems"', "32 pages, offline support",
              "validator with 7,400+ checks")),
      "index.html: offer deck section or assets missing / stale counts")
check(all(k in offer_css for k in ("offer-orb", "ofFloat", "preserve-3d",
      "conic-gradient", "offer-chip", "of-reveal", "prefers-reduced-motion",
      "forced-colors", "@media print")),
      "offer.css: missing orbs, 3D prism cards, picker, reveal or accessibility rules")
check(offer_css.count("{") == offer_css.count("}"), "offer.css: unbalanced curly braces")
check(all(k in offer_js for k in ("briefFor", "proofFor", "isValidKey",
      "tiltFor", "nextChipIndex", "IntersectionObserver", "clipboard")),
      "offer.js: missing offer core, picker, tilt or copy wiring")
check("eval(" not in offer_js and "new Function(" not in offer_js and "innerHTML" not in offer_js,
      "offer.js: unsafe HTML or dynamic code execution is not allowed")
check(all(f'"./offer.{ext}"' in (ROOT / "sw.js").read_text(encoding="utf-8") for ext in ("css", "js")),
      "sw.js: offer deck assets must be cached offline")
check("Offer Prism" in offer_css and "--offer-hue" in offer_css and "offer-pulse" in offer_css
      and "offer-swipe" in home_html and "is-swapping" in offer_js and "touchend" in offer_js
      and "32 hand-built pages" in offer_js and "31 hand-built" not in offer_js,
      "offer prism: hue re-tint, swipe/tap gestures, brief slide or fresh counts missing")

# The Prism Portrait — gorgeous 3D about page (2026-12-27).
prism_css = (ROOT / "about-3d.css").read_text(encoding="utf-8")
prism_js = (ROOT / "about-3d.js").read_text(encoding="utf-8")
check('id="prism"' in about_html and 'about-3d.css?v=20261228-1' in about_html
      and 'about-3d.js?v=20261227-1' in about_html
      and all(k in about_html for k in ("prism-board", "prism-gem", "prism-facet",
              "prism-chip", "Copy the one-liner",
              'data-count="300"', 'data-mode="night"', "THE PRISM")),
      "about.html: prism portrait section or assets missing")
check(about_html.count('class="prism-facet"') == 4 and about_html.count('class="prism-face"') == 4,
      "about.html: prism must refract into four facets around a four-face gem")
check(all(k in prism_css for k in ("prism-gem", "prGem", "prFlipIn", "preserve-3d",
      "backdrop-filter",
      "prism-chip", "prefers-reduced-motion", "forced-colors", "@media print")),
      "about-3d.css: missing gem, facets, chips or accessibility rules")
check(prism_css.count("{") == prism_css.count("}"), "about-3d.css: unbalanced curly braces")
check(all(k in prism_js for k in ("modeCopy", "isValidMode", "tiltFor", "countValue",
      "oneLiner", "IntersectionObserver", "visibilitychange", "clipboard")),
      "about-3d.js: missing prism core, switch, tilt or copy wiring")
check("eval(" not in prism_js and "new Function(" not in prism_js and "innerHTML" not in prism_js,
      "about-3d.js: unsafe HTML or dynamic code execution is not allowed")
check(all(f'"./about-3d.{ext}"' in (ROOT / "sw.js").read_text(encoding="utf-8") for ext in ("css", "js")),
      "sw.js: prism portrait assets must be cached offline")

# The Transmission Chamber — gorgeous 3D contact page (2026-12-27).
tx_html = (ROOT / "contact.html").read_text(encoding="utf-8")
tx_css = (ROOT / "contact-3d.css").read_text(encoding="utf-8")
tx_js = (ROOT / "contact-3d.js").read_text(encoding="utf-8")
check("signal-nebula" in tx_html and "signal-ring" in tx_css and "signal-beam" in tx_css
      and "contact-3d.css?v=20261228-1" in tx_html,
      "contact: gorgeous signal nebula layer missing")
check('id="transmit"' in tx_html and 'contact-3d.css?v=20261228-1' in tx_html
      and 'contact-3d.js?v=20261227-1' in tx_html
      and all(k in tx_html for k in ("tx-board", "tx-ring", "tx-core",
              "tx-plate", "tx-meter", "THE TRANSMISSION CHAMBER",
              "Copy the opener", 'data-channel="research"')),
      "contact.html: transmission chamber section or assets missing")
check(tx_html.count('class="tx-plate"') == 3 and tx_html.count('class="tx-orbit-chip') == 3,
      "contact.html: chamber must orbit three channels over three plates")
check(all(k in tx_css for k in ("txOrbit1", "txPulse", "txFlipIn", "preserve-3d",
      "backdrop-filter", "tx-meter-fill", "prefers-reduced-motion",
      "forced-colors", "@media print")),
      "contact-3d.css: missing orbit, meter, plates or accessibility rules")
check(tx_css.count("{") == tx_css.count("}"), "contact-3d.css: unbalanced curly braces")
check(all(k in tx_js for k in ("channelFor", "isValidChannel", "signalFor",
      "openerFor", "tiltFor", "IntersectionObserver", "visibilitychange",
      "clipboard", "composerIntent")),
      "contact-3d.js: missing chamber core, channel sync or meter wiring")
check("eval(" not in tx_js and "new Function(" not in tx_js and "innerHTML" not in tx_js,
      "contact-3d.js: unsafe HTML or dynamic code execution is not allowed")
check(all(f'"./contact-3d.{ext}"' in (ROOT / "sw.js").read_text(encoding="utf-8") for ext in ("css", "js")),
      "sw.js: transmission chamber assets must be cached offline")

# The Ascent — gorgeous 3D journey staircase (2026-12-27).
asc_html = (ROOT / "journey.html").read_text(encoding="utf-8")
asc_css = (ROOT / "journey-3d.css").read_text(encoding="utf-8")
asc_js = (ROOT / "journey-3d.js").read_text(encoding="utf-8")
check('id="ascent"' in asc_html and 'journey-3d.css?v=20261228-1' in asc_html
      and 'journey-3d.js?v=20261227-1' in asc_html
      and all(k in asc_html for k in ("asc-board", "asc-step", "asc-panel",
              "asc-meter-fill", "THE ASCENT", "Copy the ascent line",
              'data-build="metro"')),
      "journey.html: ascent staircase section or assets missing")
check(asc_html.count('class="asc-step ') == 4,
      "journey.html: ascent must climb four build steps")
check(all(k in asc_css for k in ("ascFloat", "ascBeam", "ascSwap", "preserve-3d",
      "backdrop-filter", "asc-meter-fill", "prefers-reduced-motion",
      "forced-colors", "@media print")),
      "journey-3d.css: missing staircase, meter or accessibility rules")
check(asc_css.count("{") == asc_css.count("}"), "journey-3d.css: unbalanced curly braces")
check(all(k in asc_js for k in ("buildFor", "isValidBuild", "altitudeFor",
      "ascentLine", "tiltFor", "countValue", "IntersectionObserver",
      "visibilitychange", "clipboard")),
      "journey-3d.js: missing ascent core, tilt or copy wiring")
check("eval(" not in asc_js and "new Function(" not in asc_js and "innerHTML" not in asc_js,
      "journey-3d.js: unsafe HTML or dynamic code execution is not allowed")
check(all(f'"./journey-3d.{ext}"' in (ROOT / "sw.js").read_text(encoding="utf-8") for ext in ("css", "js")),
      "sw.js: ascent assets must be cached offline")

# The Credential Monolith — gorgeous 3D resume page (2026-12-27).
mono_html = (ROOT / "resume.html").read_text(encoding="utf-8")
mono_css = (ROOT / "resume-3d.css").read_text(encoding="utf-8")
mono_js = (ROOT / "resume-3d.js").read_text(encoding="utf-8")
check('id="monolith"' in mono_html and 'resume-3d.css?v=20261228-1' in mono_html
      and 'resume-3d.js?v=20261227-2' in mono_html
      and all(k in mono_html for k in ("mono-board", "mono-slab", "mono-card",
              "mono-meter-fill", "THE CREDENTIAL MONOLITH",
              "Copy the pitch line", 'data-lens="research"',
              "32-page site", "6,900+ check")),
      "resume.html: credential monolith section or assets missing")
check(mono_html.count('class="mono-lens"') + mono_html.count('class="mono-lens is-on"') == 3 and mono_html.count('class="mono-stat"') == 4
      and mono_html.count('class="mono-chip ') == 3,
      "resume.html: monolith must carry three lenses, four stats, three chips")
check(all(k in mono_css for k in ("monoFloat", "monoShine", "monoSwap",
      "preserve-3d", "backdrop-filter", "mono-meter-fill",
      "prefers-reduced-motion", "forced-colors", "@media print")),
      "resume-3d.css: missing monolith, meter or accessibility rules")
check(mono_css.count("{") == mono_css.count("}"), "resume-3d.css: unbalanced curly braces")
check(all(k in mono_js for k in ("lensFor", "isValidLens", "citedPercent",
      "pitchLine", "tiltFor", "countValue", "formatCount",
      "IntersectionObserver", "visibilitychange", "clipboard")),
      "resume-3d.js: missing monolith core, lens switch or copy wiring")
check("eval(" not in mono_js and "new Function(" not in mono_js and "innerHTML" not in mono_js,
      "resume-3d.js: unsafe HTML or dynamic code execution is not allowed")
check(all(f'"./resume-3d.{ext}"' in (ROOT / "sw.js").read_text(encoding="utf-8") for ext in ("css", "js")),
      "sw.js: credential monolith assets must be cached offline")

# The Glass Folio — gorgeous 3D notebook page (2026-12-27).
folio_html = (ROOT / "notebook.html").read_text(encoding="utf-8")
folio_css = (ROOT / "notebook-3d.css").read_text(encoding="utf-8")
folio_js = (ROOT / "notebook-3d.js").read_text(encoding="utf-8")
check('id="glass-folio"' in folio_html and 'notebook-3d.css?v=20261228-1' in folio_html
      and 'notebook-3d.js?v=20261227-2' in folio_html
      and all(k in folio_html for k in ("folio-board", "folio-book", "folio-pages",
              "folio-meter-fill", "THE GLASS FOLIO",
              "Copy the house rule", 'data-build="portfolio"',
              "EIGHT ENTRIES, FIVE BUILDS", "failure paths are features too")),
      "notebook.html: glass folio section or assets missing")
check(folio_html.count('class="folio-tab"') + folio_html.count('class="folio-tab is-on"') == 5 and folio_html.count('class="folio-stat"') == 4
      and folio_html.count('class="folio-chip ') == 3,
      "notebook.html: folio must carry five build tabs, four stats, three chips")
check(all(k in folio_css for k in ("folioFloat", "folioShine", "folioTurn",
      "folioSwap", "preserve-3d", "backdrop-filter", "folio-meter-fill",
      "prefers-reduced-motion", "forced-colors", "@media print")),
      "notebook-3d.css: missing folio, page-turn or accessibility rules")
check(folio_css.count("{") == folio_css.count("}"), "notebook-3d.css: unbalanced curly braces")
check(all(k in folio_js for k in ("buildFor", "isValidBuild", "notesPercent",
      "houseLine", "tiltFor", "countValue", "formatCount",
      "IntersectionObserver", "visibilitychange", "clipboard")),
      "notebook-3d.js: missing folio core, build switch or copy wiring")
check("eval(" not in folio_js and "new Function(" not in folio_js and "innerHTML" not in folio_js,
      "notebook-3d.js: unsafe HTML or dynamic code execution is not allowed")
check(all(f'"./notebook-3d.{ext}"' in (ROOT / "sw.js").read_text(encoding="utf-8") for ext in ("css", "js")),
      "sw.js: glass folio assets must be cached offline")

# The Aurora Summit — gorgeous 3D focus page (2026-12-27).
summit_html = (ROOT / "focus.html").read_text(encoding="utf-8")
summit_css = (ROOT / "focus-3d.css").read_text(encoding="utf-8")
summit_js = (ROOT / "focus-3d.js").read_text(encoding="utf-8")
check('id="aurora-summit"' in summit_html and 'focus-3d.css?v=20261227-1' in summit_html
      and 'focus-3d.js?v=20261227-1' in summit_html
      and all(k in summit_html for k in ("summit-board", "summit-stage", "summit-needle",
              "summit-meter-fill", "THE AURORA SUMMIT",
              "Copy the bearing line", 'data-bearing="electrical"',
              "Four peaks surveyed", "SURVEYED \u2260 CLAIMED")),
      "focus.html: aurora summit section or assets missing")
check(summit_html.count('class="summit-tab"') + summit_html.count('class="summit-tab is-on"') == 8
      and summit_html.count('class="summit-stat"') == 4
      and summit_html.count('class="summit-chip ') == 3,
      "focus.html: summit must carry eight bearing tabs, four stats, three chips")
check(all(k in summit_css for k in ("summitAurora", "summitBeacon", "summitShine",
      "summitSwap", "preserve-3d", "backdrop-filter", "summit-meter-fill",
      "prefers-reduced-motion", "forced-colors", "@media print")),
      "focus-3d.css: missing summit, aurora or accessibility rules")
check(summit_css.count("{") == summit_css.count("}"), "focus-3d.css: unbalanced curly braces")
check(all(k in summit_js for k in ("bearingFor", "isValidBearing", "surveyedPercent",
      "bearingLine", "nextKey", "tiltFor", "countValue", "formatCount",
      "IntersectionObserver", "visibilitychange", "clipboard")),
      "focus-3d.js: missing summit core, bearing switch or copy wiring")
check("eval(" not in summit_js and "new Function(" not in summit_js and "innerHTML" not in summit_js,
      "focus-3d.js: unsafe HTML or dynamic code execution is not allowed")
check(all(f'"./focus-3d.{ext}"' in (ROOT / "sw.js").read_text(encoding="utf-8") for ext in ("css", "js")),
      "sw.js: aurora summit assets must be cached offline")

# Dashboard 3D — The Telemetry Dome (2026-12-27 gorgeous-3D increment)
dome_html = (ROOT / "dashboard.html").read_text(encoding="utf-8")
dome_css = (ROOT / "dashboard-3d.css").read_text(encoding="utf-8")
dome_js = (ROOT / "dashboard-3d.js").read_text(encoding="utf-8")
check('id="telemetry-dome"' in dome_html and 'dashboard-3d.css?v=20261228-1' in dome_html
      and 'dashboard-3d.js?v=20261227-2' in dome_html
      and all(k in dome_html for k in ("dome-board", "dome-stage", "dome-core",
              "dome-meter-fill", "THE TELEMETRY DOME",
              "Copy the telemetry line", 'data-channel="portfolio"',
              "Every build in orbit", "SIGNAL \u2260 CLAIM")),
      "dashboard.html: telemetry dome section or assets missing")
check(dome_html.count('class="dome-tab"') + dome_html.count('class="dome-tab is-on"') == 5
      and dome_html.count('class="dome-stat"') == 4
      and dome_html.count('class="dome-sat dome-sat-') == 5
      and dome_html.count('class="dome-chip ') == 2,
      "dashboard.html: dome must carry five channel tabs, four stats, five satellites, two chips")
check(all(k in dome_css for k in ("domeSpinA", "domeSweep", "domeWave", "domeShine",
      "domeSwap", "preserve-3d", "backdrop-filter", "dome-meter-fill",
      "prefers-reduced-motion", "forced-colors", "@media print")),
      "dashboard-3d.css: missing dome, orbit or accessibility rules")
check(dome_css.count("{") == dome_css.count("}"), "dashboard-3d.css: unbalanced curly braces")
check(all(k in dome_js for k in ("channelFor", "isValidChannel", "meterPercent",
      "telemetryLine", "nextKey", "tiltFor", "countValue", "formatCount",
      "IntersectionObserver", "visibilitychange", "clipboard")),
      "dashboard-3d.js: missing dome core, channel switch or copy wiring")
check("eval(" not in dome_js and "new Function(" not in dome_js and "innerHTML" not in dome_js,
      "dashboard-3d.js: unsafe HTML or dynamic code execution is not allowed")
check(all(f'"./dashboard-3d.{ext}"' in (ROOT / "sw.js").read_text(encoding="utf-8") for ext in ("css", "js")),
      "sw.js: telemetry dome assets must be cached offline")
check("DLSS" not in dome_html and "DLSS" not in dome_js,
      "telemetry dome must never feature DLSS")
check(all(k in dome_html for k in ("db-aurora","db-orb-a","db-beam","db-halo","db-chip-a","db-spark s5"))
      and all(k in dome_css for k in ("dbAuroraFloat","dbBeamSway","dbHaloSpin","dbChipFloat","dbSparkRise")),
      "dashboard aurora second light layer missing")
nb_html = (ROOT / "notebook.html").read_text(encoding="utf-8")
nb_css = (ROOT / "notebook-3d.css").read_text(encoding="utf-8")
check(all(k in nb_html for k in ("nb-aurora","nb-orb-a","nb-beam","nb-halo","nb-chip-a","nb-spark s5","notebook-3d.css?v=20261228-1"))
      and all(k in nb_css for k in ("nbAuroraFloat","nbBeamSway","nbHaloSpin","nbChipFloat","nbSparkRise")),
      "notebook ink aurora second light layer missing")
rs_html = (ROOT / "resume.html").read_text(encoding="utf-8")
rs_css = (ROOT / "resume-3d.css").read_text(encoding="utf-8")
check(all(k in rs_html for k in ("rs-aurora","rs-orb-a","rs-beam","rs-halo","rs-chip-a","rs-spark s5","resume-3d.css?v=20261228-1"))
      and all(k in rs_css for k in ("rsAuroraFloat","rsBeamSway","rsHaloSpin","rsChipFloat","rsSparkRise")),
      "resume vault aurora second light layer missing")


# Integrated navigation (2026-12-27): one grouped map on every page, no orphans.
IA_GROUPS = {
    "Work": ["projects.html","nexa-machine.html","storyspace.html","mac-os.html","metro-dash.html"],
    "Labs": ["labs.html","playground.html","ml-lab.html","neural-lab.html","algorithms.html",
             "data-structures.html","architecture.html","dimension.html","contrast.html",
             "focus.html","dashboard.html","analytics.html","workbench.html"],
    "Story": ["about.html","journey.html","timeline.html","notebook.html"],
    "Proof": ["technologies.html","deep-dives.html","gallery.html","changelog.html","resume.html","live.html"],
}
IA_PAGES = ["index.html","contact.html"] + [p for items in IA_GROUPS.values() for p in items]
check(sorted(IA_PAGES + ["404.html","offline.html"]) == sorted(ALL_PAGES),
      "navigation IA must cover every page exactly once (no orphans, no duplicates)")
home_html = (ROOT / "index.html").read_text(encoding="utf-8")
check('id="start-here"' in home_html and 'id="site-map"' in home_html
      and all(k in home_html for k in ("RECRUITER","FREELANCE","RESEARCH","EXPLORE")),
      "index.html: Start-here routes or site map section missing")
for target in IA_PAGES:
    check(f'href="{target}"' in home_html, f"index.html: {target} not reachable from homepage site map")
for page in ALL_PAGES:
    page_html = (ROOT / page).read_text(encoding="utf-8")
    check('class="nav-primary"' in page_html and page_html.count('class="nav-group nav-group-') == 5,
          f"{page}: grouped primary nav / site-map menu missing")
    check("SITE MAP" in page_html and 'id="commandOpen"' in page_html and 'id="themeToggle"' in page_html,
          f"{page}: site-map head, search or theme control missing from menu")
    for target in IA_PAGES:
        check(f'href="{target}"' in page_html, f"{page}: site map missing link to {target}")
    if page != "index.html":
        check('class="crumb wrap"' in page_html and 'aria-label="Breadcrumb"' in page_html
              and 'class="crumb-flow"' in page_html,
              f"{page}: breadcrumb / prev-next flow missing")
    if page in IA_PAGES:
        check(f'href="{page}" aria-current="page" class="is-current"' in page_html,
              f"{page}: current page not marked in site map")
nav_css = (ROOT / "style.css").read_text(encoding="utf-8")
check(all(k in nav_css for k in (".nav-primary",".nav-group-labs",".crumb-flow",".route-grid",".sitemap-grid",
      "html:not(.js-enabled) .nav-primary")),
      "style.css: integrated navigation styles or no-JS fallback missing")
check(nav_css.count("{") == nav_css.count("}"), "style.css: unbalanced curly braces")
check("Open site map" in palette_script, "script.js: menu button must announce the site map")
for page in ALL_PAGES:
    check('class="footer-map"' in (ROOT / page).read_text(encoding="utf-8"), f"{page}: footer site map missing")
check("./site-nav.css" in (ROOT / "sw.js").read_text(encoding="utf-8"), "sw.js: site-nav assets must be cached offline")

# One map everywhere, part 2: dock + footer speak the same six groups.
check("return 'proof'" in palette_script and "'proof','technologies.html','Proof'" in palette_script,
      "script.js: thumb deck must carry a Proof lamp for the proof pages")
check("--deck-rose" in nav_css, "style.css: proof lamp colour missing from thumb deck")
for page in ALL_PAGES:
    page_html = (ROOT / page).read_text(encoding="utf-8")
    check('<h3>LABS</h3><a href="labs.html">All 12 labs</a>' in page_html
          and '<a href="focus.html">Focus Map</a><a href="dashboard.html">Dashboard</a><a href="analytics.html">Analytics</a><a href="workbench.html">Workbench</a>' in page_html
          and '<h3>STORY</h3><a href="about.html">About Jamil</a><a href="journey.html">Journey</a><a href="timeline.html">Timeline</a><a href="notebook.html">Notebook</a></div>' in page_html
          and '<h3>PROOF</h3><a href="technologies.html">Technologies</a><a href="deep-dives.html">Deep Dives</a><a href="gallery.html">Code Gallery</a><a href="changelog.html">Changelog</a><a href="resume.html">Resume</a><a href="live.html">Live Broadcast</a></div>' in page_html,
          f"{page}: footer map groups drifted from the canonical Work/Labs/Story/Proof map")
for page in ("technologies.html", "workbench.html"):
    check('class="wrap footer-main"' in (ROOT / page).read_text(encoding="utf-8"),
          f"{page}: standard footer brand row missing")

# One map everywhere, part 3: command palette speaks the same groups.
check("30 DESTINATIONS" in palette_script and "'Pages':" not in palette_script and "'Projects':" not in palette_script
      and all(f"'{g}'" in palette_script for g in ("Start","Work","Labs","Story","Proof","Actions")),
      "script.js: command palette groups drifted from the canonical Start/Work/Labs/Story/Proof map")
check("'focus.html','dashboard.html','analytics.html','workbench.html'" in palette_script,
      "script.js: thumb deck labs list drifted from canonical IA order")
contact_html = (ROOT / "contact.html").read_text(encoding="utf-8")
check('aria-label="Next section: Work"' in contact_html and "Previous in Start" not in contact_html,
      "contact.html: breadcrumb prev/next must not loop Home to Home")


# One map everywhere, part 4: shortcuts, PWA shortcuts and counts speak the same map.
check(all(k in palette_script for k in ("['w','projects.html','All projects','Work']",
      "['s','about.html','About Jamil','Story']","['p','technologies.html','Technologies','Proof']",
      "h Home · w Work · l Labs · s Story · p Proof · c Contact","shortcutAliases")),
      "script.js: keyboard shortcuts drifted from the canonical six-group map")
check(".shortcut-dest" in nav_css, "style.css: shortcut group labels missing")
manifest_text = (ROOT / "manifest.webmanifest").read_text(encoding="utf-8")
check("twelve interactive labs" in manifest_text and "Eleven" not in manifest_text
      and all(k in manifest_text for k in ("Work — Projects","Labs — Observatory","Proof — Resume")),
      "manifest.webmanifest: PWA shortcuts/counts drifted from the canonical map")
for stale in ("3,600+", "11 runnable labs", "31 pages · 11 labs"):
    check(all(stale not in (ROOT / f).read_text(encoding="utf-8")
              for f in ("dashboard.html","dashboard-3d.js","notebook-3d.js","resume.html","resume-3d.js","focus.html")),
          f"stale count {stale!r} still published")


# One map everywhere, part 5: "You are here" position pill on every breadcrumb.
IA_ORDER = {
    "Start": ["index.html", "contact.html"],
    "Work": ["projects.html", "nexa-machine.html", "storyspace.html", "mac-os.html", "metro-dash.html"],
    "Labs": ["labs.html", "playground.html", "ml-lab.html", "neural-lab.html", "algorithms.html",
             "data-structures.html", "architecture.html", "dimension.html", "contrast.html",
             "focus.html", "dashboard.html", "analytics.html", "workbench.html"],
    "Story": ["about.html", "journey.html", "timeline.html", "notebook.html"],
    "Proof": ["technologies.html", "deep-dives.html", "gallery.html", "changelog.html", "resume.html", "live.html"],
}
for group, pages in IA_ORDER.items():
    for index, page in enumerate(pages, 1):
        page_html = (ROOT / page).read_text(encoding="utf-8")
        check(f'aria-label="You are in {group}, page {index} of {len(pages)}"' in page_html
              and f"{group.upper()} · {index:02d}/{len(pages):02d}" in page_html,
              f"{page}: You-are-here pill must read {group} {index}/{len(pages)}")
for page in ("404.html", "offline.html"):
    check('aria-label="Utility page"' in (ROOT / page).read_text(encoding="utf-8"),
          f"{page}: utility position pill missing")
check("Observatory Dock" in (ROOT / "home-depth.css").read_text(encoding="utf-8")
      and 'class="dock-pills"' in home_html and "initDock" in (ROOT / "home-depth.js").read_text(encoding="utf-8"),
      "index.html: Observatory Dock hue-glass lab pills missing")
check("Flagship Beacon Tabs" in (ROOT / "home-depth.css").read_text(encoding="utf-8")
      and "initFlagshipTabs" in (ROOT / "home-depth.js").read_text(encoding="utf-8"),
      "index.html: Flagship Beacon Tabs hue-glass project tabs missing")
check(".crumb-pos" in (ROOT / "site-nav.css").read_text(encoding="utf-8"),
      "site-nav.css: You-are-here pill styles missing")
check("jt-portfolio-shell-v230" in (ROOT / "sw.js").read_text(encoding="utf-8"),
      "sw.js: shell cache must be v198 for Aurora Ascent")
check("Aurora Route Atlas" in (ROOT / "home-depth.css").read_text(encoding="utf-8")
      and "route-title-flow" in (ROOT / "home-depth.css").read_text(encoding="utf-8")
      and "route-pulse" in (ROOT / "home-depth.css").read_text(encoding="utf-8")
      and "Aurora Route Atlas" in (ROOT / "home-depth.js").read_text(encoding="utf-8")
      and 'Where do you want to <span>go?</span>' in home_html,
      "index.html: Aurora Route Atlas Start Here polish missing")
check("Aurora Ink Notebook" in (ROOT / "home-depth.css").read_text(encoding="utf-8")
      and "ink-title-flow" in (ROOT / "home-depth.css").read_text(encoding="utf-8")
      and "ink-pulse" in (ROOT / "home-depth.css").read_text(encoding="utf-8")
      and "Aurora Ink Notebook" in (ROOT / "home-depth.js").read_text(encoding="utf-8")
      and "written down.</span>" in home_html,
      "index.html: Aurora Ink Notebook polish missing")
check("Aurora Proof Seal" in (ROOT / "home-depth.css").read_text(encoding="utf-8")
      and "seal-title-flow" in (ROOT / "home-depth.css").read_text(encoding="utf-8")
      and "seal-pulse" in (ROOT / "home-depth.css").read_text(encoding="utf-8")
      and "Aurora Proof Seal" in (ROOT / "home-depth.js").read_text(encoding="utf-8")
      and "What I'm proving next.</span>" in home_html,
      "index.html: Aurora Proof Seal polish missing")
check("Aurora Method Seal" in (ROOT / "home-depth.css").read_text(encoding="utf-8")
      and "method-step-beacon" in (ROOT / "home-depth.css").read_text(encoding="utf-8")
      and "method-pulse" in (ROOT / "home-depth.css").read_text(encoding="utf-8")
      and "Aurora Method Seal" in (ROOT / "home-depth.js").read_text(encoding="utf-8")
      and "Then out-build the problem.</span>" in home_html,
      "index.html: Aurora Method Seal polish missing")
check("Aurora Runway" in (ROOT / "home-depth.css").read_text(encoding="utf-8")
      and "runway-pulse" in (ROOT / "home-depth.css").read_text(encoding="utf-8")
      and "is-ignited" in (ROOT / "home-depth.css").read_text(encoding="utf-8")
      and "Aurora Runway" in (ROOT / "home-depth.js").read_text(encoding="utf-8")
      and "Run it.</span>" in home_html,
      "index.html: Aurora Runway labs polish missing")
check("Aurora Switchboard" in (ROOT / "site-nav.css").read_text(encoding="utf-8")
      and "switchboard-sheen" in (ROOT / "site-nav.css").read_text(encoding="utf-8")
      and "switchboard-pulse" in (ROOT / "site-nav.css").read_text(encoding="utf-8")
      and "Aurora Switchboard" in (ROOT / "site-nav.js").read_text(encoding="utf-8")
      and "--sb-x" in (ROOT / "site-nav.js").read_text(encoding="utf-8"),
      "site-nav: Aurora Switchboard command palette polish missing")
check("Aurora Ribbon" in (ROOT / "home-depth.css").read_text(encoding="utf-8")
      and "ribbon-spark" in (ROOT / "home-depth.css").read_text(encoding="utf-8")
      and "ribbon-drag" in (ROOT / "home-depth.css").read_text(encoding="utf-8")
      and "Aurora Ribbon" in (ROOT / "home-depth.js").read_text(encoding="utf-8")
      and "home-marquee" in home_html,
      "home-depth: Aurora Ribbon marquee polish missing")
check("Aurora Process Seal" in (ROOT / "home-depth.css").read_text(encoding="utf-8")
      and "process-lit" in (ROOT / "home-depth.css").read_text(encoding="utf-8")
      and "seal-pulse" in (ROOT / "home-depth.css").read_text(encoding="utf-8")
      and "Aurora Process Seal" in (ROOT / "home-depth.js").read_text(encoding="utf-8")
      and "process-strip" in home_html,
      "home-depth: Aurora Process Seal polish missing")
check("Aurora Ascent" in (ROOT / "home-depth.css").read_text(encoding="utf-8")
      and "ascent-pulse" in (ROOT / "home-depth.css").read_text(encoding="utf-8")
      and "--ascent-p" in (ROOT / "home-depth.css").read_text(encoding="utf-8")
      and "Aurora Ascent" in (ROOT / "home-depth.js").read_text(encoding="utf-8")
      and 'id="backTop"' in home_html,
      "home-depth: Aurora Ascent back-to-top orb polish missing")
check("Aurora Depth HUD" in (ROOT / "home-depth.css").read_text(encoding="utf-8")
      and "hud-pulse" in (ROOT / "home-depth.css").read_text(encoding="utf-8")
      and "hud-beacon" in (ROOT / "home-depth.css").read_text(encoding="utf-8")
      and "Aurora Depth HUD" in (ROOT / "home-depth.js").read_text(encoding="utf-8")
      and 'id="depthToggle"' in home_html,
      "home-depth: Aurora Depth HUD hero control polish missing")
check("Aurora Stage Windows" in (ROOT / "home-depth.css").read_text(encoding="utf-8")
      and "stage-exec" in (ROOT / "home-depth.css").read_text(encoding="utf-8")
      and "stage-pulse" in (ROOT / "home-depth.css").read_text(encoding="utf-8")
      and "Aurora Stage Windows" in (ROOT / "home-depth.js").read_text(encoding="utf-8")
      and "project-visual-nexa" in home_html,
      "home-depth: Aurora Stage Windows flagship visual polish missing")
check("Aurora Panel Seal" in (ROOT / "home-depth.css").read_text(encoding="utf-8")
      and "panel-tag-ignite" in (ROOT / "home-depth.css").read_text(encoding="utf-8")
      and "panel-tap-pulse" in (ROOT / "home-depth.css").read_text(encoding="utf-8")
      and "Aurora Panel Seal" in (ROOT / "home-depth.js").read_text(encoding="utf-8")
      and "project-tags" in home_html,
      "home-depth: Aurora Panel Seal flagship copy polish missing")
check("Aurora Atlas Seal" in (ROOT / "home-depth.css").read_text(encoding="utf-8")
      and "atlas-count-ignite" in (ROOT / "home-depth.css").read_text(encoding="utf-8")
      and "atlas-tap-pulse" in (ROOT / "home-depth.css").read_text(encoding="utf-8")
      and "Aurora Atlas Seal" in (ROOT / "home-depth.js").read_text(encoding="utf-8")
      and "sitemap-group" in home_html,
      "home-depth: Aurora Atlas Seal site-map polish missing")
check("Aurora Farewell Seal" in (ROOT / "home-depth.css").read_text(encoding="utf-8")
      and "farewell-seal-flow" in (ROOT / "home-depth.css").read_text(encoding="utf-8")
      and "farewell-tap-pulse" in (ROOT / "home-depth.css").read_text(encoding="utf-8")
      and "Aurora Farewell Seal" in (ROOT / "home-depth.js").read_text(encoding="utf-8")
      and "home-secondary-link" in home_html,
      "home-depth: Aurora Farewell Seal contact polish missing")
check("Aurora Colophon Map" in (ROOT / "home-depth.css").read_text(encoding="utf-8")
      and "colomap-beacon" in (ROOT / "home-depth.css").read_text(encoding="utf-8")
      and "colomap-tap-pulse" in (ROOT / "home-depth.css").read_text(encoding="utf-8")
      and "Aurora Colophon Map" in (ROOT / "home-depth.js").read_text(encoding="utf-8")
      and "footer-map" in home_html,
      "home-depth: Aurora Colophon Map footer polish missing")
atlas_css = (ROOT / "site-nav.css").read_text(encoding="utf-8")
atlas_js = (ROOT / "site-nav.js").read_text(encoding="utf-8")
check("Aurora Atlas" in atlas_css and "atlasHairline" in atlas_css
      and "atlasBeacon" in atlas_css and "--atlas-x" in atlas_css
      and "min-height:44px" in atlas_css
      and "--atlas-x" in atlas_js and "is-tapped" in atlas_js
      and "site-nav.css?v=20261230-1" in home_html
      and "site-nav.js?v=20261230-1" in home_html,
      "site-nav aurora atlas: anti-ghost header, hue territories, spotlight or 44px targets missing")


# Gorgeous workshop lamplight — deep-dives aurora layer (2026-12-28).
man3d_css = (ROOT / "deep-dives-3d.css").read_text(encoding="utf-8")
man_html = (ROOT / "deep-dives.html").read_text(encoding="utf-8")
check("man-aurora" in man_html and "man-beam" in man3d_css and "man-ring" in man3d_css
      and "man-spark" in man3d_css and "deep-dives-3d.css?v=20261228-1" in man_html
      and all(k in man3d_css for k in ("prefers-reduced-motion", "forced-colors", "@media print"))
      and '"./deep-dives-3d.css"' in (ROOT / "sw.js").read_text(encoding="utf-8"),
      "deep-dives: gorgeous workshop lamplight layer missing")
check(man3d_css.count("{") == man3d_css.count("}"), "deep-dives-3d.css: unbalanced curly braces")

# Gorgeous telegraph signal — changelog aurora layer (2026-12-28).
tape3d_css = (ROOT / "changelog-3d.css").read_text(encoding="utf-8")
tape_html = (ROOT / "changelog.html").read_text(encoding="utf-8")
check("tape-aurora" in tape_html and "tape-ripple" in tape3d_css and "tape-morse" in tape3d_css
      and "changelog-3d.css?v=20261228-1" in tape_html
      and all(k in tape3d_css for k in ("prefers-reduced-motion", "forced-colors", "@media print"))
      and '"./changelog-3d.css"' in (ROOT / "sw.js").read_text(encoding="utf-8"),
      "changelog: gorgeous telegraph signal layer missing")
check(tape3d_css.count("{") == tape3d_css.count("}"), "changelog-3d.css: unbalanced curly braces")

# Gorgeous signal observatory - analytics aurora layer (2026-12-28).
obs3d_css = (ROOT / "analytics-3d.css").read_text(encoding="utf-8")
obs_html = (ROOT / "analytics.html").read_text(encoding="utf-8")
check("obs-aurora" in obs_html and "obs-radar" in obs3d_css and "obs-bar" in obs3d_css
      and "analytics-3d.css?v=20261228-1" in obs_html
      and all(k in obs3d_css for k in ("prefers-reduced-motion", "forced-colors", "@media print"))
      and '"./analytics-3d.css"' in (ROOT / "sw.js").read_text(encoding="utf-8"),
      "analytics: gorgeous signal observatory layer missing")
check(obs3d_css.count("{") == obs3d_css.count("}"), "analytics-3d.css: unbalanced curly braces")

# Gorgeous sorting aurora - algorithms aurora layer (2026-12-28).
algo3d_css = (ROOT / "algorithms-3d.css").read_text(encoding="utf-8")
algo_html = (ROOT / "algorithms.html").read_text(encoding="utf-8")
check("algo-aurora" in algo_html and "algo-field" in algo3d_css and "algo-beam" in algo3d_css
      and "algorithms-3d.css?v=20261228-1" in algo_html
      and all(k in algo3d_css for k in ("prefers-reduced-motion", "forced-colors", "@media print"))
      and '"./algorithms-3d.css"' in (ROOT / "sw.js").read_text(encoding="utf-8"),
      "algorithms: gorgeous sorting aurora layer missing")
check(algo3d_css.count("{") == algo3d_css.count("}"), "algorithms-3d.css: unbalanced curly braces")

# Gorgeous pointer constellation - data structures aurora layer (2026-12-28).
ds3d_css = (ROOT / "data-structures-3d.css").read_text(encoding="utf-8")
ds_html = (ROOT / "data-structures.html").read_text(encoding="utf-8")
check("ds-aurora" in ds_html and "ds-chain" in ds3d_css and "ds-ring" in ds3d_css
      and "data-structures-3d.css?v=20261228-1" in ds_html
      and all(k in ds3d_css for k in ("prefers-reduced-motion", "forced-colors", "@media print"))
      and '"./data-structures-3d.css"' in (ROOT / "sw.js").read_text(encoding="utf-8"),
      "data-structures: gorgeous pointer constellation layer missing")
check(ds3d_css.count("{") == ds3d_css.count("}"), "data-structures-3d.css: unbalanced curly braces")

# Gorgeous decision nebula - ML lab aurora layer (2026-12-28).
knn3d_css = (ROOT / "ml-lab-3d.css").read_text(encoding="utf-8")
knn_html = (ROOT / "ml-lab.html").read_text(encoding="utf-8")
check("knn-aurora" in knn_html and "knn-field" in knn3d_css and "knn-kring" in knn3d_css
      and "knn-boundary" in knn3d_css and "ml-lab-3d.css?v=20261228-1" in knn_html
      and all(k in knn3d_css for k in ("prefers-reduced-motion", "forced-colors", "@media print"))
      and '"./ml-lab-3d.css"' in (ROOT / "sw.js").read_text(encoding="utf-8"),
      "ml-lab: gorgeous decision nebula layer missing")
check(knn3d_css.count("{") == knn3d_css.count("}"), "ml-lab-3d.css: unbalanced curly braces")

# Gorgeous synapse aurora - neural lab aurora layer (2026-12-28).
syn3d_css = (ROOT / "neural-lab-3d.css").read_text(encoding="utf-8")
syn_html = (ROOT / "neural-lab.html").read_text(encoding="utf-8")
check("syn-aurora" in syn_html and "syn-field" in syn3d_css and "syn-link" in syn3d_css
      and "syn-out" in syn3d_css and "neural-lab-3d.css?v=20261228-1" in syn_html
      and all(k in syn3d_css for k in ("prefers-reduced-motion", "forced-colors", "@media print"))
      and '"./neural-lab-3d.css"' in (ROOT / "sw.js").read_text(encoding="utf-8"),
      "neural-lab: gorgeous synapse aurora layer missing")
check(syn3d_css.count("{") == syn3d_css.count("}"), "neural-lab-3d.css: unbalanced curly braces")

# Gorgeous blueprint strata aurora - architecture aurora layer (2026-12-28).
arch3d_css = (ROOT / "architecture-3d.css").read_text(encoding="utf-8")
arch_html = (ROOT / "architecture.html").read_text(encoding="utf-8")
check("arch-aurora" in arch_html and "arch-field" in arch3d_css and "arch-slab" in arch3d_css
      and "arch-pulse" in arch3d_css and "architecture-3d.css?v=20261228-1" in arch_html
      and all(k in arch3d_css for k in ("prefers-reduced-motion", "forced-colors", "@media print"))
      and '"./architecture-3d.css"' in (ROOT / "sw.js").read_text(encoding="utf-8"),
      "architecture: gorgeous blueprint strata aurora layer missing")
check(arch3d_css.count("{") == arch3d_css.count("}"), "architecture-3d.css: unbalanced curly braces")

# Gorgeous spectrum aurora - contrast aurora layer (2026-12-28).
cs3d_css = (ROOT / "contrast-3d.css").read_text(encoding="utf-8")
cs_html = (ROOT / "contrast.html").read_text(encoding="utf-8")
check("cs-aurora" in cs_html and "cs-field" in cs3d_css and "cs-ring" in cs3d_css
      and "cs-chip" in cs3d_css and "contrast-3d.css?v=20261228-1" in cs_html
      and all(k in cs3d_css for k in ("prefers-reduced-motion", "forced-colors", "@media print"))
      and '"./contrast-3d.css"' in (ROOT / "sw.js").read_text(encoding="utf-8"),
      "contrast: gorgeous spectrum aurora layer missing")
check(cs3d_css.count("{") == cs3d_css.count("}"), "contrast-3d.css: unbalanced curly braces")

# Gorgeous hologram aurora - dimension aurora layer (2026-12-28).
dim3d_css = (ROOT / "dimension-3d.css").read_text(encoding="utf-8")
dim3d_html = (ROOT / "dimension.html").read_text(encoding="utf-8")
check("dim-aurora" in dim3d_html and "dim-cube" in dim3d_css and "dim-floor" in dim3d_css
      and "dim-spark" in dim3d_css and "dimension-3d.css?v=20261228-1" in dim3d_html
      and all(k in dim3d_css for k in ("prefers-reduced-motion", "forced-colors", "@media print"))
      and '"./dimension-3d.css"' in (ROOT / "sw.js").read_text(encoding="utf-8"),
      "dimension: gorgeous hologram aurora layer missing")
check(dim3d_css.count("{") == dim3d_css.count("}"), "dimension-3d.css: unbalanced curly braces")

# Gorgeous die aurora — CPU Playground silicon layer.
pg3d_css = (ROOT / "playground-3d.css").read_text(encoding="utf-8")
pg3d_html = (ROOT / "playground.html").read_text(encoding="utf-8")
check("pg-aurora" in pg3d_html and "pg-chip" in pg3d_css and "pg-clock" in pg3d_css
      and "pg-spark" in pg3d_css and "playground-3d.css?v=20261228-1" in pg3d_html
      and all(k in pg3d_css for k in ("prefers-reduced-motion", "forced-colors", "@media print"))
      and '"./playground-3d.css"' in (ROOT / "sw.js").read_text(encoding="utf-8"),
      "playground: die aurora layer, fallbacks or offline cache missing")
check(pg3d_css.count("{") == pg3d_css.count("}"), "playground-3d.css: unbalanced curly braces")

# Gorgeous pegboard lamplight — Workbench tool-wall layer.
wb3d_css = (ROOT / "workbench-3d.css").read_text(encoding="utf-8")
wb3d_html = (ROOT / "workbench.html").read_text(encoding="utf-8")
check("wb-aurora" in wb3d_html and "wb-peg3d" in wb3d_css and "wb-lamp" in wb3d_css
      and "wb-spark" in wb3d_css and "workbench-3d.css?v=20261228-1" in wb3d_html
      and all(k in wb3d_css for k in ("prefers-reduced-motion", "forced-colors", "@media print"))
      and '"./workbench-3d.css"' in (ROOT / "sw.js").read_text(encoding="utf-8"),
      "workbench: pegboard lamplight layer, fallbacks or offline cache missing")
check(wb3d_css.count("{") == wb3d_css.count("}"), "workbench-3d.css: unbalanced curly braces")

# Gorgeous lost-signal aurora — 404 broken-orbit layer.
nf3d_css = (ROOT / "not-found-3d.css").read_text(encoding="utf-8")
nf3d_html = (ROOT / "404.html").read_text(encoding="utf-8")
check("nf-aurora" in nf3d_html and "nf-orbit3d" in nf3d_css and "nf-packet" in nf3d_css
      and "nf-spark" in nf3d_css and "not-found-3d.css?v=20261228-1" in nf3d_html
      and all(k in nf3d_css for k in ("prefers-reduced-motion", "forced-colors", "@media print"))
      and '"./not-found-3d.css"' in (ROOT / "sw.js").read_text(encoding="utf-8"),
      "404: lost-signal aurora layer, fallbacks or offline cache missing")
check(nf3d_css.count("{") == nf3d_css.count("}"), "not-found-3d.css: unbalanced curly braces")

# Gorgeous shortwave aurora — offline transmitter-mast layer.
sw3d_css = (ROOT / "offline-3d.css").read_text(encoding="utf-8")
sw3d_html = (ROOT / "offline.html").read_text(encoding="utf-8")
check("sw-aurora" in sw3d_html and "sw-mast3d" in sw3d_css and "sw-wave" in sw3d_css
      and "sw-spark" in sw3d_css and "offline-3d.css?v=20261228-1" in sw3d_html
      and all(k in sw3d_css for k in ("prefers-reduced-motion", "forced-colors", "@media print"))
      and '"./offline-3d.css"' in (ROOT / "sw.js").read_text(encoding="utf-8"),
      "offline: shortwave aurora layer, fallbacks or offline cache missing")
check(sw3d_css.count("{") == sw3d_css.count("}"), "offline-3d.css: unbalanced curly braces")

# One map everywhere, part 6: prev/next is one grand tour, not five loops.
TOUR = [page for pages in IA_ORDER.values() for page in pages]
TOUR_GROUP = {page: group for group, pages in IA_ORDER.items() for page in pages}
for i, page in enumerate(TOUR):
    page_html = (ROOT / page).read_text(encoding="utf-8")
    flow = page_html.split('class="crumb-flow"', 1)[1].split("</div>", 1)[0]
    prev_page, next_page = TOUR[i - 1], TOUR[(i + 1) % len(TOUR)]
    check(f'href="{prev_page}"' in flow and f'href="{next_page}"' in flow,
          f"{page}: grand-tour prev/next must be {prev_page} / {next_page}")
    for target in (prev_page, next_page):
        if TOUR_GROUP[target] != TOUR_GROUP[page]:
            check(f'class="crumb-boundary"' in flow and f'href="{target}"' in flow
                  and "section:" in flow,
                  f"{page}: cross-section link to {target} must be a labelled boundary link")
check(".crumb-boundary" in (ROOT / "site-nav.css").read_text(encoding="utf-8"),
      "site-nav.css: grand-tour boundary link styles missing")
check(all("site-nav.css?v=20261230-1" in (ROOT / page).read_text(encoding="utf-8")
          for page in ALL_PAGES),
      "every page must load site-nav.css?v=20261230-1 for the grand tour")


# Live GitHub Broadcast hub + per-project live pages + total-info dashboard.
live_html=(ROOT/"live.html").read_text(encoding="utf-8"); live_js=(ROOT/"live.js").read_text(encoding="utf-8"); live_css=(ROOT/"live.css").read_text(encoding="utf-8")
repo_html=(ROOT/"repo.html").read_text(encoding="utf-8"); repo_js=(ROOT/"repo.js").read_text(encoding="utf-8")
check(all(k in live_html for k in ('id="liveFeed"','id="liveRepos"','id="totRepos"','id="totIssues"','id="langSpectrum"','id="rateBudget"','LIVE FROM')) and 'live-strip' in (ROOT/"index.html").read_text(encoding="utf-8"),"live: hub, total-info or homepage strip missing")
check(all(k in live_js for k in ("api.github.com/users/","events/public","EXCLUDE","DLSS","gh-live-snapshot","300000","x-ratelimit-remaining","visibilitychange")) and "innerHTML" not in live_js,"live.js: API/cache/exclude/rate-aware refresh missing or unsafe")
check(all(k in repo_js for k in ("/commits?per_page=15","/pulls?state=all","/releases","/languages","/issues?state=open")) and "innerHTML" not in repo_js and 'id="repoCommits"' in repo_html and 'id="repoIssues"' in repo_html,"repo: per-project live detail missing")
check(live_css.count("{")==live_css.count("}") and all(k in live_css for k in ("prefers-reduced-motion","forced-colors","@media print","@media(max-width:640px)","lang-bar")),"live.css: braces/fallbacks/mobile missing")
check(all(f'"./{f}"' in (ROOT/"sw.js").read_text(encoding="utf-8") for f in ("live.html","live.css","live.js","repo.html","repo.js","data/github-snapshot.json")),"sw.js: live assets missing from shell")
check("Live Broadcast" in live_html.split("<title>")[1].split("</title>")[0] and "Live Project" in repo_html.split("<title>")[1].split("</title>")[0],"live/repo: page titles must name the broadcast, not the changelog")

check(all(k in live_html for k in ('id="pulseWeek"','id="liveTicker"','PULSE WEEK')) and all(k in live_js for k in ("pulseWeek","liveTicker","pulseNote")) and all(k in live_css for k in (".pulse-bar",".ticker-track","ticker-scroll")),"live: pulse week / ticker missing")
# Gorgeous uplink aurora - live broadcast aurora layer (2026-12-28).
bc3d_css = (ROOT / "live-3d.css").read_text(encoding="utf-8")
check("bc-aurora" in live_html and "bc-aurora" in repo_html and "bc-wave" in bc3d_css and "bc-chip" in bc3d_css
      and "live-3d.css?v=20261228-1" in live_html and "live-3d.css?v=20261228-1" in repo_html
      and all(k in bc3d_css for k in ("prefers-reduced-motion", "forced-colors", "@media print"))
      and '"./live-3d.css"' in (ROOT / "sw.js").read_text(encoding="utf-8"),
      "live: gorgeous uplink aurora layer missing")
check(bc3d_css.count("{") == bc3d_css.count("}"), "live-3d.css: unbalanced curly braces")

# MAP tap reliability (2026-12-29 phone report: MAP sometimes dead).
check("menuPressAt" in (ROOT/"script.js").read_text(encoding="utf-8")
      and "toggleMenu(false)" in (ROOT/"script.js").read_text(encoding="utf-8"),
      "script.js: reliable MAP pointer toggle missing")
check(".header{z-index:80}" in (ROOT/"site-nav.css").read_text(encoding="utf-8")
      and "touch-action:none" in (ROOT/"site-nav.css").read_text(encoding="utf-8"),
      "site-nav.css: MAP header stacking / touch target missing")

if errors:
    print(f"Site quality checks failed: {len(errors)} issue(s), {passed} passed.")
    for error in errors:
        print(f"  - {error}")
    sys.exit(1)

print(f"Site quality checks passed: {passed} checks across {len(ALL_PAGES)} pages.")
