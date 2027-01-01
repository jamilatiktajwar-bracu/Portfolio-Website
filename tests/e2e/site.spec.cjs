const { test, expect } = require('@playwright/test');

const PAGES = [
  'index.html', 'about.html', 'projects.html', 'labs.html', 'dashboard.html', 'analytics.html',
  'architecture.html', 'technologies.html', 'playground.html', 'algorithms.html',
  'data-structures.html', 'timeline.html', 'contrast.html', 'neural-lab.html',
  'workbench.html', 'nexa-machine.html', 'storyspace.html', 'mac-os.html', 'metro-dash.html',
  'journey.html', 'focus.html', 'notebook.html', 'deep-dives.html', 'changelog.html', 'gallery.html',
  'contact.html', 'resume.html', 'dimension.html'
];

const OWNER = 'jamilatiktajwar-bracu';
const FIXED_DATE = '2026-12-24T12:00:00.000Z';
const REPOSITORIES = [
  { name: 'Nexa_Machine', language: 'C++', stargazers_count: 4, forks_count: 1, pushed_at: FIXED_DATE },
  { name: 'JAVA-OOPS', language: 'Java', stargazers_count: 3, forks_count: 2, pushed_at: FIXED_DATE },
  { name: 'MAC', language: 'Python', stargazers_count: 2, forks_count: 1, pushed_at: FIXED_DATE },
  { name: 'Portfolio-Website', language: 'JavaScript', stargazers_count: 1, forks_count: 0, pushed_at: FIXED_DATE }
];
const EVENTS = [{
  type: 'PushEvent',
  created_at: FIXED_DATE,
  actor: { display_login: 'e2e-audit' },
  repo: { name: OWNER + '/Portfolio-Website' },
  payload: { commits: [{ message: 'End-to-end audit commit' }], ref: 'refs/heads/main' }
}];
const COMMITS = [{
  sha: 'e2e-audit-commit-0001',
  author: { login: 'e2e-audit' },
  commit: {
    author: { date: FIXED_DATE, name: 'E2E Audit' },
    committer: { date: FIXED_DATE, name: 'E2E Audit' },
    message: 'End-to-end audit commit'
  }
}];

async function mockPublicGitHub(page) {
  await page.route('https://api.github.com/**', async route => {
    const url = new URL(route.request().url());
    const path = url.pathname;
    let body = [];

    if (path === '/users/' + OWNER) {
      body = { login: OWNER, public_repos: 4, followers: 2, following: 1 };
    } else if (path === '/users/' + OWNER + '/repos') {
      body = REPOSITORIES;
    } else if (path === '/users/' + OWNER + '/events/public') {
      body = EVENTS;
    } else if (path.endsWith('/actions/runs')) {
      body = { total_count: 0, workflow_runs: [] };
    } else if (path.endsWith('/commits')) {
      body = COMMITS;
    }

    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(body)
    });
  });

  await page.route('https://raw.githubusercontent.com/**', async route => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ runs: [] })
    });
  });
}

test.beforeEach(async ({ page }) => {
  // Keep the audit hermetic and fast: external fonts/feeds must not gate
  // page load or click completion. GitHub API mocks registered inside a
  // test are added later and therefore take precedence over this route.
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.hostname === '127.0.0.1' || url.hostname === 'localhost') {
      await route.continue();
    } else {
      await route.abort();
    }
  });
});

test('all public pages render without JavaScript errors or missing local assets', async ({ page }) => {
  test.setTimeout(240000);
  const pageErrors = [];
  const missingAssets = [];
  const origin = new URL(test.info().project.use.baseURL || 'http://127.0.0.1:4173').origin;

  page.on('pageerror', error => pageErrors.push(error.message));
  page.on('response', response => {
    const url = new URL(response.url());
    if (url.origin === origin && response.status() >= 400) {
      missingAssets.push(response.status() + ' ' + url.pathname);
    }
  });

  for (const path of PAGES) {
    const response = await page.goto('/' + path, { waitUntil: 'domcontentloaded' });
    expect(response, path + ' should return a document').not.toBeNull();
    expect(response.status(), path + ' should return HTTP 200').toBe(200);
    await expect(page.locator('main h1').first(), path + ' should expose a page heading').toBeVisible();
    expect(await page.title(), path + ' should have a document title').not.toBe('');
    await expect(page.locator('#navMenu'), path + ' should include shared navigation').toBeAttached();
  }

  expect(missingAssets, 'Local assets must resolve on every public page').toEqual([]);
  expect(pageErrors, 'Pages must not throw uncaught JavaScript errors').toEqual([]);
});

test('all local page links resolve and in-page anchors exist', async ({ page, request }) => {
  test.setTimeout(240000);
  const base = new URL(test.info().project.use.baseURL || 'http://127.0.0.1:4173');
  const brokenLinks = [];
  const brokenAnchors = [];
  const checkedUrls = new Set();

  for (const path of PAGES) {
    await page.goto('/' + path, { waitUntil: 'domcontentloaded' });
    const hrefs = await page.locator('a[href]').evaluateAll(anchors =>
      anchors.map(anchor => anchor.getAttribute('href')).filter(Boolean)
    );

    for (const href of [...new Set(hrefs)]) {
      if (!/\.html(?:[?#]|$)/i.test(href) || /^(?:https?:|\/\/|mailto:|tel:)/i.test(href)) continue;
      const target = new URL(href, page.url());
      if (target.origin !== base.origin || checkedUrls.has(target.href)) continue;
      checkedUrls.add(target.href);
      const response = await request.get(target.href);
      if (response.status() !== 200) brokenLinks.push(path + ' -> ' + href + ' (' + response.status() + ')');
    }

    const missing = await page.evaluate(() => Array.from(document.querySelectorAll('a[href^="#"]'))
      .map(anchor => anchor.getAttribute('href').slice(1))
      .filter(id => id && !document.getElementById(decodeURIComponent(id))));
    for (const id of missing) brokenAnchors.push(path + ' -> #' + id);
  }

  expect(brokenLinks, 'Internal HTML links must point to existing pages').toEqual([]);
  expect(brokenAnchors, 'In-page links must point to existing element IDs').toEqual([]);
});

test('visible buttons have accessible names on every public page', async ({ page }) => {
  test.setTimeout(240000);
  const unnamed = [];

  for (const path of PAGES) {
    await page.goto('/' + path, { waitUntil: 'domcontentloaded' });
    const missing = await page.locator('button').evaluateAll(buttons => buttons
      .filter(button => {
        const label = button.getAttribute('aria-label') || button.getAttribute('title') || button.innerText || '';
        return !label.trim();
      })
      .map(button => button.outerHTML.slice(0, 180)));
    for (const item of missing) unnamed.push(path + ': ' + item);
  }

  expect(unnamed, 'Every button must expose a visible or programmatic name').toEqual([]);
});

test('mobile navigation opens, follows a link and closes', async ({ page }) => {
  test.skip(test.info().project.name !== 'mobile-chromium', 'Mobile-only interaction');
  await page.goto('/projects.html', { waitUntil: 'domcontentloaded' });
  const menu = page.locator('#menuButton');
  await expect(menu).toBeVisible();
  await menu.click();
  await expect(menu).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#navMenu')).toHaveClass(/open/);
  await page.locator('#navMenu a[href="about.html"]').click();
  await expect(page).toHaveURL(/about\.html$/);
  await expect(page.locator('#menuButton')).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('#navMenu')).not.toHaveClass(/open/);
});

test('command palette switches theme and persists the visitor choice', async ({ page }) => {
  await page.goto('/index.html', { waitUntil: 'domcontentloaded' });
  await page.keyboard.press('Control+k');
  await expect(page.locator('#commandOverlay')).toBeVisible();

  const before = await page.locator('html').getAttribute('data-theme');
  await page.locator('#commandTheme').click({ noWaitAfter: true });
  await expect(page.locator('#commandOverlay')).toBeHidden();

  const after = await page.locator('html').getAttribute('data-theme');
  expect(after).not.toBe(before);
  expect(['light', 'dark']).toContain(after);
  expect(await page.evaluate(() => localStorage.getItem('portfolio-theme'))).toBe(after);

  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.locator('html')).toHaveAttribute('data-theme', after);
});

test('Switchboard palette fuzzy-searches and works on pages without palette markup', async ({ page }) => {
  await page.goto('/architecture.html', { waitUntil: 'domcontentloaded' });
  await page.keyboard.press('Control+k');
  await expect(page.locator('#commandOverlay')).toBeVisible();
  await expect(page.locator('.switchboard-mast h2')).toContainText('Where to');
  await page.locator('#commandInput').fill('nxm');
  await expect(page.locator('.command-item.selected b')).toContainText('Nexa Machine');
  await expect(page.locator('.switchboard-preview h3')).toHaveText('Nexa Machine');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/nexa-machine\.html$/);
  await page.waitForLoadState('domcontentloaded');
  await page.keyboard.press('Control+k');
  await expect(page.locator('#commandOverlay')).toBeVisible();
  await expect(page.locator('.command-group').first()).toContainText('Recent');
  await page.keyboard.press('Escape');
});

test('Project Explorer search, category filter, saved list and export work', async ({ page }) => {
  await page.addInitScript(() => localStorage.removeItem('jt-portfolio-saved-projects-v1'));
  await page.goto('/projects.html', { waitUntil: 'domcontentloaded' });

  await page.locator('[data-project-filter="systems"]').click();
  await expect(page.locator('[data-project-filter="systems"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#projectResultCount')).toContainText('projects');

  await page.locator('#projectReset').click();
  await page.locator('[data-project-save="nexa-machine"]').click();
  await expect(page.locator('[data-project-save="nexa-machine"]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('[data-project-filter="saved"]').click();
  await expect(page.locator('#projectResultCount')).toContainText('1 of 4');

  const downloadWait = page.waitForEvent('download');
  await page.locator('#exportSavedProjects').click();
  const download = await downloadWait;
  expect(download.suggestedFilename()).toBe('portfolio-saved-projects.json');
});

test('Architecture Explorer switches projects, inspects modules and traces data flow', async ({ page }) => {
  await page.goto('/architecture.html', { waitUntil: 'domcontentloaded' });
  await page.locator('#tab-storyspace').click();
  await expect(page.locator('#projectTitle')).toContainText('StorySpace');

  await page.locator('.architecture-node').first().click();
  await expect(page.locator('#inspectorTitle')).not.toBeEmpty();

  await page.locator('#traceFlowButton').click();
  await expect(page.locator('#traceFlowButton')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#traceFlowButton').click();
  await expect(page.locator('#traceFlowButton')).toHaveAttribute('aria-pressed', 'false');
});

test('Technology Explorer search and reset work', async ({ page }) => {
  await page.goto('/technologies.html', { waitUntil: 'domcontentloaded' });
  await page.locator('#technologySearch').fill('Kotlin');
  await expect(page.locator('#technologyGrid .technology-card')).toHaveCount(1);
  await expect(page.locator('#technologyGrid')).toContainText('Kotlin');
  await page.locator('#technologyReset').click();
  await expect(page.locator('#technologyGrid .technology-card').first()).toBeVisible();
});

test('Homepage flagship deck switches to the Metro Dash panel', async ({ page }) => {
  await page.goto('/index.html', { waitUntil: 'domcontentloaded' });
  await page.locator('[data-project="metro"]').click();
  await expect(page.locator('#projectPanelMetro')).toBeVisible();
  await expect(page.locator('#projectPanelMetro')).toContainText('Metro Dash 3D');
  await expect(page.locator('#projectPanelNexa')).toBeHidden();
});

test('Homepage project and discipline explorers switch their active panels', async ({ page }) => {
  await page.goto('/index.html', { waitUntil: 'domcontentloaded' });
  await page.locator('[data-project="storyspace"]').click();
  await expect(page.locator('#projectPanelStorySpace')).toBeVisible();
  await expect(page.locator('#projectPanelNexa')).toBeHidden();
  await page.locator('[data-project="mac"]').click();
  await expect(page.locator('#projectPanelMac')).toBeVisible();
  await page.locator('[data-discipline="intelligence"]').click();
  await expect(page.locator('#disciplineTitle')).toContainText(/artificial intelligence/i);
  await expect(page.locator('#disciplineLink')).toHaveAttribute('href', 'ml-lab.html');
});

test('Homepage command palette has a visible navigation control', async ({ page }) => {
  await page.goto('/index.html', { waitUntil: 'domcontentloaded' });
  await page.locator('#menuButton').click();
  await expect(page.locator('#commandOpen')).toBeVisible();
  await page.locator('#commandOpen').click();
  await expect(page.locator('#commandOverlay')).toBeVisible();
  await expect(page.locator('#commandInput')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('#commandOverlay')).toBeHidden();
});

test('Keyboard shortcuts overlay opens with ? and g-then-w navigates to Work (projects)', async ({ page }) => {
  await page.goto('/index.html', { waitUntil: 'domcontentloaded' });
  await page.keyboard.press('?');
  await expect(page.locator('#shortcutOverlay')).toBeVisible();
  await expect(page.locator('#shortcutClose')).toBeFocused();
  await expect(page.locator('#shortcutOverlay')).toContainText('Work');
  await expect(page.locator('#shortcutOverlay')).toContainText('Proof');
  await page.keyboard.press('Escape');
  await expect(page.locator('#shortcutOverlay')).toBeHidden();
  await page.keyboard.press('g');
  await page.keyboard.press('w');
  await expect(page).toHaveURL(/projects\.html$/);
});

test('Page transitions name the persistent header and respect reduced motion', async ({ page }) => {
  await page.goto('/index.html', { waitUntil: 'domcontentloaded' });
  const headerName = await page.evaluate(() => getComputedStyle(document.querySelector('.header')).viewTransitionName);
  expect(headerName).toBe('site-header');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload({ waitUntil: 'domcontentloaded' });
  const reducedName = await page.evaluate(() => getComputedStyle(document.querySelector('.header')).viewTransitionName);
  expect(reducedName).toBe('none');
});

test('CPU Playground assembles and runs the example program', async ({ page }) => {
  await page.goto('/playground.html', { waitUntil: 'domcontentloaded' });
  await page.locator('#runProgram').click();
  await expect(page.locator('#consoleOutput')).toContainText('15');
  await expect(page.locator('#cpuState')).toContainText('HALTED');

  await page.locator('#resetProgram').click();
  await page.locator('#stepProgram').click();
  await expect(page.locator('#stepCount')).toHaveText(/[1-9]/);
});

test('Algorithms Lab builds, steps, runs and pauses a trace', async ({ page }) => {
  await page.goto('/algorithms.html', { waitUntil: 'domcontentloaded' });
  await page.locator('#buildAlgorithm').click();
  await page.locator('#stepAlgorithm').click();
  await expect(page.locator('#algorithmStatus')).toContainText('Step');

  await page.locator('#runAlgorithm').click();
  await expect(page.locator('#pauseAlgorithm')).toBeEnabled();
  await page.locator('#pauseAlgorithm').click();
  await expect(page.locator('#algorithmStatus')).toContainText('Paused');
  await page.locator('#resetAlgorithm').click();
});

test('Data Structures Lab applies operations and supports undo', async ({ page }) => {
  await page.goto('/data-structures.html', { waitUntil: 'domcontentloaded' });
  const initialCount = await page.locator('#elementCount').textContent();

  await page.locator('#operationSelect').selectOption('push');
  await page.locator('#valueInput').fill('99');
  await page.locator('#applyOperation').click();
  await expect(page.locator('#structureStatus')).toContainText('99 is placed at the top of the stack');
  expect(await page.locator('#elementCount').textContent()).not.toBe(initialCount);

  await page.locator('#undoOperation').click();
  await expect(page.locator('#elementCount')).toHaveText(initialCount);
  await page.locator('[data-structure="queue"]').click();
  await expect(page.locator('#structureType')).toContainText('QUEUE');
});

test('Accessibility Contrast Studio can repair an unreadable colour pair', async ({ page }) => {
  await page.goto('/contrast.html', { waitUntil: 'domcontentloaded' });
  await page.locator('[data-fg="#78838B"][data-bg="#929BA1"]').click();

  const before = Number.parseFloat(await page.locator('#contrastRatio').textContent());
  expect(before).toBeLessThan(4.5);

  await page.locator('#suggestAccessible').click();
  const after = Number.parseFloat(await page.locator('#contrastRatio').textContent());
  expect(after).toBeGreaterThanOrEqual(4.5);
  await expect(page.locator('#contrastCopyStatus')).toContainText(/AA normal text/i);
});

test('Neural Network Lab runs a forward pass and updates the readout', async ({ page }) => {
  await page.goto('/neural-lab.html', { waitUntil: 'domcontentloaded' });
  await page.locator('#runForward').click();
  await expect(page.locator('#neuralStatus')).toContainText('Forward pass complete');
  await expect(page.locator('#outputValue')).not.toBeEmpty();
  await expect(page.locator('#layerReadout')).not.toBeEmpty();
});

test('Workbench creates a task, runs its timer and exports a backup', async ({ page }) => {
  await page.addInitScript(() => localStorage.removeItem('jt-engineering-workbench-v1'));
  await page.goto('/workbench.html', { waitUntil: 'domcontentloaded' });

  await page.locator('#taskTitle').fill('End-to-end audit task');
  await page.locator('#taskProject').selectOption({ label: 'Portfolio' });
  await page.locator('#taskForm button[type="submit"]').click();
  await expect(page.locator('#taskList')).toContainText('End-to-end audit task');

  await page.locator('#timerStart').click();
  await expect(page.locator('#timerStart')).toContainText('Pause focus');
  await page.locator('#timerReset').click();
  await expect(page.locator('#timerStart')).toContainText('Start focus');

  const downloadWait = page.waitForEvent('download');
  await page.locator('#exportTasks').click();
  const download = await downloadWait;
  expect(download.suggestedFilename()).toBe('engineering-workbench-backup.json');
});

test('Journey Tracker saves milestone changes and restores planned status', async ({ page }) => {
  await page.addInitScript(() => localStorage.removeItem('jt-portfolio-journey-v1'));
  await page.goto('/journey.html', { waitUntil: 'domcontentloaded' });
  const milestone = page.locator('[data-milestone-state]').first();

  await milestone.selectOption('verified');
  await expect(page.locator('#trackerSaveStatus')).toContainText('saved in this browser');
  await page.locator('#trackerReset').click();
  await expect(milestone).toHaveValue('planned');
});

test('Dashboard refreshes GitHub-backed cards without runtime errors', async ({ page }) => {
  await mockPublicGitHub(page);
  await page.goto('/dashboard.html', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#dashboardStatus')).toContainText('Live public data synced');
  await expect(page.locator('#refreshDashboard')).toBeEnabled();
  await expect(page.locator('#activityList')).toContainText('Pushed');

  await page.locator('#refreshDashboard').click();
  await expect(page.locator('#dashboardStatus')).toContainText('Live public data synced');
});

test('Analytics refreshes repository, activity and Lighthouse datasets', async ({ page }) => {
  await mockPublicGitHub(page);
  await page.goto('/analytics.html', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#analyticsStatus')).toContainText('Live public data synced');
  await expect(page.locator('#projectSignals')).toContainText('Nexa Machine');
  await expect(page.locator('#activityChart')).not.toBeEmpty();

  await page.locator('#refreshAnalytics').click();
  await expect(page.locator('#analyticsStatus')).toContainText('Live public data synced');
});

test('Engineering Timeline loads, filters and searches repository history', async ({ page }) => {
  await mockPublicGitHub(page);
  await page.goto('/timeline.html', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#timelineStatus')).toContainText('Loaded 5 recent commits');
  await expect(page.locator('#timelineList .timeline-event')).toHaveCount(5);

  await page.locator('#timelineSearch').fill('audit commit');
  await expect(page.locator('#timelineList .timeline-event')).toHaveCount(5);
  await page.locator('[data-filter="portfolio"]').click();
  await expect(page.locator('#timelineList .timeline-event')).toHaveCount(1);
});

test('contact email copy control reports its result', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/contact.html', { waitUntil: 'domcontentloaded' });
  await page.locator('#copyEmail').click();
  await expect(page.locator('#copyFeedback')).not.toBeEmpty();
  await expect(page.locator('#copyFeedback')).toContainText(/copied/i);
});

test('back-to-top control scrolls the page to the start', async ({ page }) => {
  await page.goto('/index.html', { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect(page.locator('#backTop')).toBeEnabled();
  await page.locator('#backTop').click();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeLessThan(20);
});

test('mobile viewport has no horizontal page overflow', async ({ page }) => {
  test.setTimeout(240000);
  test.skip(test.info().project.name !== 'mobile-chromium', 'Mobile viewport audit');
  const overflows = [];

  for (const path of PAGES) {
    await page.goto('/' + path, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(120);
    const dimensions = await page.evaluate(() => {
      const viewport = document.documentElement.clientWidth;
      const isInsideHorizontalScroller = element => {
        for (let parent = element; parent; parent = parent.parentElement) {
          const style = getComputedStyle(parent);
          if (['auto', 'scroll', 'overlay', 'hidden', 'clip'].includes(style.overflowX)) return true;
        }
        return false;
      };
      const offenders = Array.from(document.body.querySelectorAll('*')).map(element => {
        const rect = element.getBoundingClientRect();
        const style = getComputedStyle(element);
        return {
          tag: element.tagName.toLowerCase(),
          id: element.id || '',
          className: typeof element.className === 'string' ? element.className.slice(0, 100) : '',
          left: Math.round(rect.left * 10) / 10,
          right: Math.round(rect.right * 10) / 10,
          width: Math.round(rect.width * 10) / 10,
          scrollWidth: element.scrollWidth,
          clientWidth: element.clientWidth,
          position: style.position,
          overflowX: style.overflowX,
          insideHorizontalScroller: isInsideHorizontalScroller(element)
        };
      }).filter(item => item.right > viewport + 1 && item.left < viewport + 2 &&
          item.width > 0 && !item.insideHorizontalScroller)
        .sort((a, b) => b.right - a.right)
        .slice(0, 12);
      const currentY = window.scrollY;
      window.scrollTo(9999, currentY);
      const horizontalScroll = Math.abs(window.scrollX);
      window.scrollTo(0, currentY);
      return {
        viewport,
        windowWidth: window.innerWidth,
        visualViewportWidth: window.visualViewport?.width ?? null,
        visualViewportScale: window.visualViewport?.scale ?? null,
        scrollbarGutter: getComputedStyle(document.documentElement).scrollbarGutter,
        mobileMedia: window.matchMedia('(max-width: 760px)').matches,
        htmlWidth: Math.round(document.documentElement.getBoundingClientRect().width),
        bodyWidth: Math.round(document.body.getBoundingClientRect().width),
        document: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
        horizontalScroll,
        jsEnabled: document.documentElement.classList.contains('js-enabled'),
        offenders
      };
    });
    if (dimensions.horizontalScroll > 1 || dimensions.offenders.length > 0) {
      overflows.push(path + ': horizontal scroll=' + dimensions.horizontalScroll + 'px in ' + dimensions.viewport + 'px viewport; offenders=' + JSON.stringify(dimensions.offenders));
    }
  }

  expect(overflows, 'Mobile layouts should not create horizontal scrolling').toEqual([]);
});

test('service worker installs the full app shell and supports cached offline pages', async ({ page, context }) => {
  await page.goto('/index.html', { waitUntil: 'domcontentloaded' });
  const cacheState = await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready;
    const names = await caches.keys();
    const shellName = names.find(name => /^jt-portfolio-shell-v\d+$/.test(name));
    const shell = shellName ? await caches.open(shellName) : null;
    const entries = shell ? await shell.keys() : [];
    return { active: Boolean(registration.active), shellName, entries: entries.length };
  });

  expect(cacheState.active).toBe(true);
  expect(cacheState.shellName).toMatch(/^jt-portfolio-shell-v\d+$/);
  expect(cacheState.entries).toBeGreaterThanOrEqual(60);

  await context.setOffline(true);
  await page.goto('/offline.html', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('main h1').first()).toBeVisible();
  await expect(page.locator('main')).toContainText(/offline/i);
  await context.setOffline(false);
});

test('contact composer builds a prefilled mailto from intent, name and message', async ({ page }) => {
  await page.goto('/contact.html', { waitUntil: 'domcontentloaded' });
  await page.locator('label.composer-intent:has(input[value="research"])').click();
  await page.fill('#composerName', 'Test Sender');
  await page.fill('#composerMessage', 'A research question with teeth.');
  await expect(page.locator('#composerSubject')).toHaveText('Research collaboration \u2014 Test Sender');
  const href = await page.locator('#composerSend').getAttribute('href');
  expect(href).toContain('mailto:jamiltajwar2007@gmail.com');
  expect(decodeURIComponent(href)).toContain('subject=Research collaboration \u2014 Test Sender');
  expect(decodeURIComponent(href)).toContain('A research question with teeth.');
  await expect(page.locator('#composerSend')).toHaveAttribute('aria-disabled', 'false');
});

test('404 reroute game stops the packet and scores or spends a life', async ({ page }) => {
  await page.goto('/404.html', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#rerouteStop')).toBeVisible();
  await expect(page.locator('.route-line a')).toHaveCount(5);
  await page.locator('#reroutePause').click();
  await expect(page.locator('#rerouteStatus')).toContainText('paused');
  await page.locator('#reroutePause').click();
  await page.locator('#rerouteStop').click();
  await expect(page.locator('#rerouteStatus')).toContainText(/Perfect stop|Stopped at the station|Missed the station/);
  const score = Number(await page.locator('#rerouteScore').textContent());
  const lives = await page.locator('#rerouteLives').textContent();
  expect(score > 0 || lives.includes('\u25cb')).toBe(true);
});

test('Labs observatory filters by wing and search', async ({ page }) => {
  await page.goto('/labs.html', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('.obs-card:visible')).toHaveCount(12);
  await page.getByRole('button', { name: 'AI / ML' }).click();
  await expect(page.locator('.obs-card:visible')).toHaveCount(2);
  await expect(page.locator('#obsCount')).toContainText('2 of 12');
  await page.getByRole('button', { name: 'All wings' }).click();
  await page.locator('#obsSearch').fill('hash');
  await expect(page.locator('.obs-card:visible')).toHaveCount(1);
  await expect(page.locator('#lab-data-structures')).toBeVisible();
});

test('Halo Field follows the pointer and buttons lean in magnetically', async ({ page }) => {
  test.skip(test.info().project.name !== 'desktop-chromium', 'Fine-pointer only effect');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/index.html', { waitUntil: 'domcontentloaded' });
  await page.mouse.move(300, 300);
  await expect(page.locator('body')).toHaveClass(/halo-on/);
  await expect(page.locator('.halo-ring')).toBeVisible();
  const cta = page.locator('.home-button-primary').first();
  const box = await cta.boundingBox();
  await cta.hover();
  await page.mouse.move(box.x + box.width - 6, box.y + box.height / 2, { steps: 12 });
  await expect(page.locator('.halo-label')).toHaveText('GO');
  await cta.evaluate(el => {
    const r = el.getBoundingClientRect();
    el.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerType: 'mouse', clientX: r.right - 6, clientY: r.top + r.height / 2 }));
  });
  await expect.poll(() => cta.evaluate(el => el.style.transform)).toContain('translate');
  await page.mouse.move(10, 10);
  await cta.evaluate(el => el.dispatchEvent(new PointerEvent('pointerleave', { bubbles: true, pointerType: 'mouse' })));
  await expect.poll(() => cta.evaluate(el => el.style.transform)).not.toContain('translate(7px');
});


test('Thumb Deck docks six lamps on mobile and lights the current section', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/labs.html', { waitUntil: 'domcontentloaded' });
  const deck = page.locator('.thumb-deck');
  await expect(deck).toBeVisible();
  await expect(deck.locator('.deck-item')).toHaveCount(6);
  await expect(deck.locator('.deck-item.is-active')).toContainText('Labs');
  await expect(deck.locator('[aria-current="page"]')).toHaveCount(1);
  const box = await deck.locator('.deck-item').first().boundingBox();
  expect(box.height).toBeGreaterThanOrEqual(44);
  await deck.getByRole('link', { name: 'Work' }).click();
  await expect(page).toHaveURL(/projects\.html/);
  await expect(page.locator('.thumb-deck .deck-item.is-active')).toContainText('Work');
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(deck).toBeHidden();
});

test('Signal Station offline page tunes twelve cached presets and reports status', async ({ page }) => {
  await page.goto('/offline.html', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('.station-deck')).toBeVisible();
  await expect(page.locator('.station-preset')).toHaveCount(12);
  await expect(page.locator('#stationStatusTitle')).toContainText(/SIGNAL/);
  await page.evaluate(() => window.dispatchEvent(new Event('offline')));
  await expect(page.locator('.connection-notice')).toBeVisible();
  await expect(page.locator('.connection-notice-title')).toHaveText('NO SIGNAL — STILL ON AIR');
  await expect(page.locator('.connection-notice')).toHaveAttribute('data-kind', 'offline');
  await page.locator('.station-preset[href="playground.html"]').click();
  await expect(page).toHaveURL(/playground\.html/);
});

test('Service Manual callouts light procedure steps and stamps persist', async ({ page }) => {
  await page.goto('/deep-dives.html', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('.man-chapter')).toHaveCount(3);
  await expect(page.locator('[data-callout]')).toHaveCount(12);
  await page.locator('[data-callout="nexa-3"]').click();
  await expect(page.locator('#step-nexa-3')).toHaveClass(/is-lit/);
  await expect(page.locator('[data-callout="nexa-3"]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('[data-stamp="nexa"]').click();
  await expect(page.locator('#manualProgress')).toContainText('1 of 3');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.locator('[data-stamp="nexa"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-stamp-mark="nexa"]')).toHaveClass(/is-stamped/);
});

test('Dispatch Tape filters by category, searches the wire and copies a hash', async ({ page }) => {
  await page.goto('/changelog.html', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('.tape-strip:visible')).toHaveCount(41);
  await page.locator('[data-filter="lab"]').click();
  await expect(page.locator('.tape-strip:visible')).toHaveCount(7);
  await expect(page.locator('#tapeCount')).toContainText('7 of 41');
  await expect(page).toHaveURL(/cat=lab/);
  await page.locator('#tapeSearch').fill('hash table');
  await expect(page.locator('.tape-strip:visible')).toHaveCount(1);
  await expect(page.locator('.tape-strip:visible')).toContainText('2292781');
  await page.locator('[data-filter="all"]').click();
  await page.locator('#tapeSearch').fill('545ef2f');
  await expect(page.locator('.tape-strip:visible')).toHaveCount(1);
  await page.locator('[data-copy-sha="545ef2f"]').click();
  await expect(page.locator('#tapeCopyStatus')).toContainText('545ef2f');
  await page.locator('#tapeSearch').fill('no-such-dispatch-zzz');
  await expect(page.locator('.tape-strip:visible')).toHaveCount(0);
  await expect(page.locator('#tapeEmpty')).toBeVisible();
  await page.goto('/changelog.html?cat=fix', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('.tape-strip:visible')).toHaveCount(1);
  await expect(page.locator('[data-filter="fix"]')).toHaveAttribute('aria-pressed', 'true');
});

test('Specimen Cabinet filters by wing, searches the catalogue and copies a specimen', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/gallery.html', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('.cab-specimen:visible')).toHaveCount(8);
  await page.locator('[data-wing="ai"]').click();
  await expect(page.locator('.cab-specimen:visible')).toHaveCount(2);
  await expect(page.locator('#cabCount')).toContainText('2 OF 8');
  await expect(page).toHaveURL(/wing=ai/);
  await page.locator('#cabSearch').fill('xor');
  await expect(page.locator('.cab-specimen:visible')).toHaveCount(1);
  await expect(page.locator('.cab-specimen:visible')).toContainText('dOut = out - label');
  await page.locator('[data-wing="all"]').click();
  await page.locator('#cabSearch').fill('lru');
  await expect(page.locator('.cab-specimen:visible')).toHaveCount(1);
  await page.locator('[data-copy-specimen="JT-SPEC-002"]').click();
  await expect(page.locator('#cabCopyStatus')).toContainText('JT-SPEC-002');
  await page.locator('#cabSearch').fill('no-such-specimen-zzz');
  await expect(page.locator('.cab-specimen:visible')).toHaveCount(0);
  await expect(page.locator('#cabEmpty')).toBeVisible();
  await page.goto('/gallery.html?wing=craft', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('.cab-specimen:visible')).toHaveCount(2);
  await expect(page.locator('[data-wing="craft"]')).toHaveAttribute('aria-pressed', 'true');
});
