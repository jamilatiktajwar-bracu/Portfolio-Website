#!/usr/bin/env python3
"""Dependency-free static quality checks for the portfolio website."""
from __future__ import annotations

import posixpath
import sys
import xml.etree.ElementTree as ET
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[1]
PUBLIC_PAGES = ["index.html", "about.html", "projects.html", "journey.html", "contact.html"]
ALL_PAGES = PUBLIC_PAGES + ["404.html"]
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

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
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
                self.inputs_without_name += 1
        elif tag == "img" and "alt" not in data:
            self.images_without_alt += 1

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
        self.handle_starttag(tag, attrs)


def load_page(path: str) -> PageAudit:
    parser = PageAudit(path)
    try:
        parser.feed((ROOT / path).read_text(encoding="utf-8"))
        parser.close()
    except Exception as exc:
        errors.append(f"{path}: HTML parser error: {exc}")
    return parser


parsers = {path: load_page(path) for path in ALL_PAGES}
for path, page in parsers.items():
    check(not page.duplicates, f"{path}: duplicate IDs: {', '.join(sorted(page.duplicates))}")
    check(page.main_count == 1, f"{path}: expected one <main>, found {page.main_count}")
    check(page.h1_count == 1, f"{path}: expected one <h1>, found {page.h1_count}")
    check(page.buttons_without_type == 0, f"{path}: {page.buttons_without_type} button(s) missing an explicit type")
    check(page.inputs_without_name == 0, f"{path}: {page.inputs_without_name} form control(s) missing an accessible name")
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

for path in PUBLIC_PAGES:
    page = parsers[path]
    check(page.has_title, f"{path}: missing <title>")
    check(page.has_description, f"{path}: missing meta description")
    check(page.has_canonical, f"{path}: missing canonical URL")
    check("og:title" in page.meta_properties, f"{path}: missing Open Graph title")
    check("og:description" in page.meta_properties, f"{path}: missing Open Graph description")
    check("og:url" in page.meta_properties, f"{path}: missing Open Graph URL")
    check("twitter:card" in page.meta_names, f"{path}: missing Twitter card metadata")

check("noindex" in parsers["404.html"].robots.lower(), "404.html: expected noindex metadata")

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
except Exception as exc:
    errors.append(f"sitemap.xml: could not parse sitemap: {exc}")

try:
    css = (ROOT / "style.css").read_text(encoding="utf-8")
    check(css.count("{") == css.count("}"), "style.css: unbalanced curly braces")
except Exception as exc:
    errors.append(f"style.css: could not read stylesheet: {exc}")

robots_path = ROOT / "robots.txt"
check(robots_path.is_file() and "sitemap.xml" in robots_path.read_text(encoding="utf-8"), "robots.txt: missing sitemap declaration")

if errors:
    print(f"Site quality checks failed: {len(errors)} issue(s), {passed} passed.")
    for error in errors:
        print(f"  - {error}")
    sys.exit(1)

print(f"Site quality checks passed: {passed} checks across {len(ALL_PAGES)} pages.")
