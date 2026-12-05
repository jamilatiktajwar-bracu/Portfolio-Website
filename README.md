# Jamil Atik Tajwar — Portfolio

A responsive, multi-page personal portfolio built with **HTML5, CSS3 and vanilla JavaScript**. It is published with GitHub Pages and has no package manager or build step.

**Live website:** https://jamilatiktajwar-bracu.github.io/Portfolio-Website/

## Pages

- `index.html` — Home and portfolio overview
- `about.html` — Profile, interests and working approach
- `projects.html` — The published portfolio project and clearly labelled learning directions
- `journey.html` — Learning direction and milestones
- `focus.html` — Current areas of curiosity and learning approach
- `notebook.html` — Short working notes on engineering and learning
- `contact.html` — Email and public profile links
- `404.html` — Branded recovery page for missing URLs

## Project files

- `style.css` — Shared design system, responsive layouts, themes and motion
- `script.js` — Theme preference, navigation, project filtering, section tracking, command palette and contact interactions
- `favicon.svg` — JT monogram favicon
- `sitemap.xml` and `robots.txt` — Search-engine discovery files
- `scripts/validate_site.py` — Dependency-free static quality checks
- `.github/workflows/site-quality.yml` — Runs quality checks on pushes to `main`

## Run locally

From the repository root:

```bash
python -m http.server 8000
```

Open http://localhost:8000/ in a browser. Google Fonts require an internet connection; the site itself is static HTML, CSS and JavaScript.

## Quality checks

Run before committing:

```bash
python scripts/validate_site.py
node --check script.js
```

GitHub Actions runs both checks automatically when code is pushed to `main`. The static audit checks page landmarks, duplicate IDs, internal files and fragments, ARIA references, explicit button types, accessible form-control names, image alt text, external-link safety, page metadata, sitemap entries and CSS structure.

## Design and interaction

The site includes responsive desktop/tablet/mobile layouts, saved dark/light themes, a mobile navigation menu, a searchable command palette (`Ctrl/⌘ + K`), project category filters, section-aware page navigation, keyboard-friendly workflow tabs, email copy, reduced-motion support and a branded 404 page.

## Content accuracy

The personal portfolio website is the completed project currently showcased. Other project cards are learning directions, not completed builds. LinkedIn remains marked “Coming soon” until a real profile URL is available. Education, experience, achievements and credentials should be added only when verified.
