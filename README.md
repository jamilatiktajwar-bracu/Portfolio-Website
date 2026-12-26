# Jamil Atik Tajwar — Portfolio

A responsive, multi-page personal portfolio built with **HTML5, CSS3 and vanilla JavaScript**. It is published with GitHub Pages, has no package manager or runtime build step, and includes a dependency-free script for refreshing the homepage CSS bundle.

**Live website:** https://jamilatiktajwar-bracu.github.io/Portfolio-Website/

## Pages

- `index.html` — Homepage 5.0 aurora-lit editorial showcase with serif accents, a drifting starfield hero, floating glass console chips, a disciplines marquee and pointer-tracking card spotlights, including a live CPU workbench, selectable project spotlights, five engineering disciplines, project evidence and curated interactive labs
- `about.html` — Profile, interests and working approach
- `projects.html` — Searchable, filterable overview of three featured projects and their current status\n- `project-explorer.css` and `project-explorer.js` — accessible project search and category filters
- The Project Explorer supports shareable URL search/filter state, browser history restoration, a one-click reset, keyboard shortcuts and locally saved projects with a dedicated filter. Saved lists can also be exported or imported as validated JSON backups; imports merge with existing bookmarks.
- `dashboard.html` — Live engineering dashboard with project milestones, technology map and public GitHub activity
- `analytics.html` — Portfolio insights with public repository signals, GitHub event trends and historical Lighthouse score charts
- `architecture.html` — Interactive, source-guided maps for Nexa Machine, StorySpace and MAC
- `playground.html` — Interactive educational CPU lab with assembly editor, step/run controls, registers, memory and output
- `algorithms.html` — Interactive sorting and searching lab with step/run/pause controls, live counters and operation explanations
- `data-structures.html` — Interactive stack, queue and linked-list lab with push/pop, enqueue/dequeue, pointer views, undo and operation history
- `ml-lab.html` — Local k-nearest-neighbours classifier with editable labelled examples and visible neighbour votes
- `neural-lab.html` — Feedforward neural-network explorer with configurable layers, activation functions, deterministic weights and per-layer outputs
- `timeline.html` — Live, filterable engineering timeline sourced from recent commits across four public GitHub repositories
- `contrast.html` — Local WCAG contrast studio with AA/AAA checks, accessible colour suggestions and shareable pairs
- `workbench.html` — Browser-local engineering task queue with editable/searchable tasks, project and priority filters, deadlines, a seven-day productivity summary, resumable focus timer and validated JSON backup import/export
- `nexa-machine.html` — C++20 virtual-machine and OS-kernel simulator case study
- `storyspace.html` — Case study for the adaptive discovery platform prototype
- `mac-os.html` — Case study for the Debian/GNOME desktop experiment
- `journey.html` — Project progress, CI evidence and remaining validation work
- `focus.html` — Applied technical areas and future engineering interests
- `notebook.html` — Technical notes from StorySpace, MAC and the portfolio
- `contact.html` — Email and public profile links
- `404.html` — Branded recovery page for missing URLs\n- `offline.html` — Dedicated offline fallback with links to cached portfolio pages and local learning labs

## Project files

- `style.css` — Shared design system, responsive layouts, themes and motion
- `homepage.css` — one-request homepage stylesheet bundle; source layers stay editable and preserve their original cascade order
- `script.js` — Theme preference, navigation, project filtering, section tracking, command palette and contact interactions
- `favicon.svg`, `icon-192.png` and `icon-512.png` — portfolio app icons
- `dashboard.css` and `dashboard.js` — responsive project dashboard and public GitHub API integration
- `analytics.css` and `analytics.js` — responsive insights dashboard with public GitHub signals and Lighthouse trend charts
- `data/lighthouse-history.json` and `scripts/update_lighthouse_history.mjs` — stored Lighthouse scores and the workflow script that records each completed audit
- `cpu-core.js` — shared 8-bit assembler and CPU execution engine used by the homepage and standalone playground
- `homepage.js` — homepage CPU controls, selectable project spotlights and interactive discipline explorer
- `playground.css` and `playground.js` — standalone CPU Playground interface backed by the shared execution engine
- `architecture.css` and `architecture.js` — responsive architecture explorer, module inspector and GitHub source links
- `algorithms.css` and `algorithms.js` — responsive algorithm visualizer with safe, precomputed sorting and searching traces
- `data-structures.css` and `data-structures.js` — responsive data-structure workbench with stack, queue and linked-list operation models
- `timeline.css` and `timeline.js` — responsive GitHub commit timeline with repository, year and text filters
- `contrast.css` and `contrast.js` — responsive WCAG text contrast workbench with live colour preview and standards-based calculations
- `manifest.webmanifest`, `sw.js`, `pwa.js` and `pwa.css` — installable app metadata, offline caching and the browser-supported install prompt
- `workbench-data.js` — versioned backup schema, strict task validation and focus-session restore helpers
- `scripts/test_workbench.cjs` — dependency-free tests for legacy compatibility, timer metadata and invalid backups
- `sitemap.xml` and `robots.txt` — Search-engine discovery files
- `scripts/build_homepage_css.py` — regenerates the homepage stylesheet bundle from its ordered source layers
- `scripts/validate_site.py` — dependency-free static quality checks, including bundle freshness
- `.github/workflows/site-quality.yml` — Runs static quality, bundle freshness and JavaScript syntax checks
- `.github/workflows/browser-e2e.yml`, `playwright.config.cjs` and `tests/e2e/site.spec.cjs` — Chromium desktop/mobile end-to-end checks for every public route, local navigation, responsive overflow, theme persistence, interactive labs, dashboards, contact actions and service-worker offline behavior
- `.github/workflows/lighthouse.yml` and `lighthouserc.json` — Audit ten published pages after successful Pages deployments, persist score history and public report links, and save full reports as downloadable workflow artifacts

## Run locally

From the repository root:

```bash
python -m http.server 8000
```

Open http://localhost:8000/ in a browser. Google Fonts require an internet connection; the site itself is static HTML, CSS and JavaScript.

## Quality checks

Run before committing:

```bash
python scripts/build_homepage_css.py --check
python scripts/validate_site.py
node --check script.js
node --check pwa.js
node --check dashboard.js
node --check playground.js
node --check algorithms.js
node --check data-structures.js
node --check architecture.js
node --check ml-lab.js
node --check neural-lab.js
node --check timeline.js
node --check contrast.js
node --check workbench.js
node scripts/test_contrast.cjs
node --check sw.js
node --check workbench-data.js
node --check scripts/test_workbench.cjs
node scripts/test_workbench.cjs
```

GitHub Actions runs static site, bundle-freshness and JavaScript syntax checks automatically on pushes to `main`. A separate Chromium end-to-end workflow opens all 22 public pages on desktop and mobile and exercises navigation, theme persistence, search/filtering, interactive labs, local storage, GitHub-backed dashboards, contact actions and the offline service worker. It saves screenshots, traces and an HTML report when a browser test fails. After a successful Pages deployment, a separate Lighthouse workflow audits the homepage, projects, engineering dashboard, architecture explorer, portfolio insights, CPU playground, Algorithms Lab, Data Structures Lab, Contrast Studio and contact page three times each. A representative score set and report links are retained in `data/lighthouse-history.json` for the analytics charts, while full HTML/JSON reports are saved as workflow artifacts. Lighthouse score thresholds initially emit warnings rather than blocking publication. The audit can also be started manually from the Actions tab. The analytics page intentionally does not show visitor totals until a privacy-respecting analytics provider is configured. The static audit checks page landmarks, duplicate IDs, internal files and fragments, ARIA references, explicit button types, accessible form-control names, image alt text, external-link safety, page metadata, sitemap entries and CSS structure.

## Design and interaction

The site includes responsive desktop/tablet/mobile layouts, saved dark/light themes, a mobile navigation menu, a searchable command palette (`Ctrl/⌘ + K`), section-aware page navigation, email copy, reduced-motion support, a live engineering dashboard, an interactive source-linked architecture explorer, a step-by-step Algorithms Lab, a Data Structures Lab, a k-NN Machine Learning Lab, a feedforward Neural Network Lab and a GitHub-backed Engineering Timeline, an Accessibility Contrast Studio and branded 404/offline recovery pages. It is also a progressive web app: supported browsers can install it, the service worker pre-caches core routes and local assets, and new versions wait for an explicit visitor action before activation and reload.

## Project status and content accuracy

- **StorySpace** is an adaptive story-discovery prototype with a web client, Java/Spring Boot API, data persistence and Android/iOS CI build workflows. It is not a production streaming service; licensed media delivery, production security and physical-device validation remain separate requirements.
- **MAC OS** is a macOS-inspired desktop experiment layered on Debian 13 and GNOME. It is not Apple's macOS or a custom kernel. Live-session VM boot and hardware validation remain unfinished.
- **Portfolio Website** is the published static website, built with HTML, CSS and vanilla JavaScript.

The portfolio distinguishes implemented features, CI checks, runtime verification and release readiness. LinkedIn remains unlisted until a real profile URL is available. Education, experience, achievements and credentials should be added only when verified.
