(() => {
  'use strict';
  const OWNER = 'jamilatiktajwar-bracu';
  const API = 'https://api.github.com';
  const HISTORY_URL = 'https://raw.githubusercontent.com/' + OWNER + '/Portfolio-Website/main/data/lighthouse-history.json';
  const $ = selector => document.querySelector(selector);
  const numberFormat = new Intl.NumberFormat();
  const relativeFormat = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });
  const refreshButton = $('#refreshAnalytics');
  const status = $('#analyticsStatus');
  const trackedProjects = [
    { name: 'Nexa Machine', repository: 'Nexa_Machine', url: 'https://github.com/' + OWNER + '/Nexa_Machine' },
    { name: 'StorySpace', repository: 'JAVA-OOPS', url: 'https://github.com/' + OWNER + '/JAVA-OOPS' },
    { name: 'MAC', repository: 'MAC', url: 'https://github.com/' + OWNER + '/MAC' },
    { name: 'Metro Dash 3D', repository: 'Subway_surf', url: 'https://github.com/' + OWNER + '/Subway_surf' },
    { name: 'Portfolio Website', repository: 'Portfolio-Website', url: 'https://github.com/' + OWNER + '/Portfolio-Website' }
  ];
  let historyRuns = [];

  const relativeDate = value => {
    if (!value) return 'Not available';
    const timestamp = new Date(value).getTime();
    if (!Number.isFinite(timestamp)) return 'Not available';
    const seconds = Math.round((timestamp - Date.now()) / 1000);
    for (const [unit, length] of [['year', 31536000], ['month', 2592000], ['week', 604800], ['day', 86400], ['hour', 3600], ['minute', 60], ['second', 1]]) {
      if (Math.abs(seconds) >= length || unit === 'second') return relativeFormat.format(Math.round(seconds / length), unit);
    }
    return 'Recently';
  };

  const setStatus = (message, kind) => {
    if (!status) return;
    status.classList.remove('is-live', 'is-error');
    if (kind) status.classList.add(kind);
    status.replaceChildren();
    const dot = document.createElement('i');
    dot.setAttribute('aria-hidden', 'true');
    status.append(dot, document.createTextNode(' ' + message));
  };

  const fetchJson = async (url, signal) => {
    const response = await fetch(url, {
      signal,
      headers: { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' }
    });
    if (!response.ok) {
      if (response.status === 403) throw new Error('GitHub API rate limit reached. Try again shortly.');
      throw new Error('Request returned HTTP ' + response.status + '.');
    }
    return response.json();
  };

  const renderProjects = repositories => {
    const body = $('#projectSignals');
    if (!body) return;
    body.replaceChildren();
    const lookup = new Map(repositories.map(repo => [repo.name.toLowerCase(), repo]));
    trackedProjects.forEach(project => {
      const repo = lookup.get(project.repository.toLowerCase());
      const row = document.createElement('tr');
      const nameCell = document.createElement('td');
      const link = document.createElement('a');
      link.href = project.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = project.name;
      nameCell.append(link);
      row.append(nameCell);
      if (!repo) {
        const missing = document.createElement('td');
        missing.colSpan = 4;
        missing.textContent = 'Repository data not returned';
        row.append(missing);
      } else {
        for (const value of [
          numberFormat.format(repo.stargazers_count || 0),
          numberFormat.format(repo.forks_count || 0),
          numberFormat.format(repo.subscribers_count || repo.watchers_count || 0),
          relativeDate(repo.pushed_at)
        ]) {
          const cell = document.createElement('td');
          cell.textContent = value;
          row.append(cell);
        }
      }
      body.append(row);
    });
  };

  const renderActivity = events => {
    const chart = $('#activityChart');
    const summary = $('#eventSummary');
    if (!chart) return;
    const now = new Date();
    const days = Array.from({ length: 14 }, (_, index) => {
      const date = new Date(now);
      date.setUTCHours(0, 0, 0, 0);
      date.setUTCDate(date.getUTCDate() - (13 - index));
      return { key: date.toISOString().slice(0, 10), pushes: 0, other: 0 };
    });
    const byDay = new Map(days.map(day => [day.key, day]));
    events.forEach(event => {
      const key = event.created_at?.slice(0, 10);
      const day = byDay.get(key);
      if (!day) return;
      if (event.type === 'PushEvent') day.pushes += 1;
      else day.other += 1;
    });
    const max = Math.max(1, ...days.map(day => day.pushes + day.other));
    chart.replaceChildren();
    days.forEach(day => {
      const wrapper = document.createElement('div');
      wrapper.className = 'activity-day';
      const bars = document.createElement('div');
      bars.className = 'activity-bars';
      const pushBar = document.createElement('span');
      pushBar.className = 'activity-bar';
      pushBar.style.height = Math.max(2, day.pushes / max * 100) + '%';
      pushBar.title = day.pushes + ' push events';
      const otherBar = document.createElement('span');
      otherBar.className = 'activity-bar is-other';
      otherBar.style.height = Math.max(2, day.other / max * 100) + '%';
      otherBar.title = day.other + ' other public events';
      bars.append(pushBar, otherBar);
      const time = document.createElement('time');
      time.dateTime = day.key;
      time.textContent = new Date(day.key + 'T00:00:00Z').toLocaleDateString(undefined, { day: 'numeric', month: 'short', timeZone: 'UTC' });
      wrapper.append(bars, time);
      chart.append(wrapper);
    });
    const pushCount = days.reduce((total, day) => total + day.pushes, 0);
    const otherCount = days.reduce((total, day) => total + day.other, 0);
    if (summary) summary.textContent = numberFormat.format(pushCount + otherCount) + ' events in feed · ' + pushCount + ' pushes · ' + otherCount + ' other';
    chart.setAttribute('aria-label', 'Fourteen-day view of ' + pushCount + ' push events and ' + otherCount + ' other events among the latest public events returned by GitHub.');
  };

  const fetchHistory = async signal => {
    try {
      const response = await fetch(HISTORY_URL, { signal, cache: 'no-store' });
      if (!response.ok) throw new Error('Lighthouse history returned HTTP ' + response.status + '.');
      return response.json();
    } catch {
      return fetchJson('./data/lighthouse-history.json', signal);
    }
  };

  const svgElement = (name, attributes) => {
    const element = document.createElementNS('http://www.w3.org/2000/svg', name);
    Object.entries(attributes).forEach(([key, value]) => element.setAttribute(key, String(value)));
    return element;
  };

  const renderLighthouse = () => {
    const selectedPath = $('#lighthousePage')?.value || '/';
    const runs = historyRuns
      .map(run => ({ run, page: run.pages?.find(page => page.path === selectedPath) }))
      .filter(entry => entry.page && Number.isFinite(entry.page.scores?.performance))
      .sort((a, b) => new Date(a.run.capturedAt) - new Date(b.run.capturedAt));
    const latest = runs.at(-1);
    const scoreFields = [
      ['performance', 'scorePerformance'],
      ['accessibility', 'scoreAccessibility'],
      ['best-practices', 'scoreBestPractices'],
      ['seo', 'scoreSeo']
    ];
    scoreFields.forEach(([key, id]) => {
      const node = document.getElementById(id);
      if (!node) return;
      const value = latest?.page.scores?.[key];
      node.textContent = Number.isFinite(value) ? String(Math.round(value)) : '—';
    });
    const count = $('#lighthouseRunCount');
    if (count) count.textContent = runs.length + (runs.length === 1 ? ' audit' : ' audits');
    const empty = $('#lighthouseEmpty');
    if (empty) empty.hidden = runs.length > 0;

    const line = $('#lighthouseTrend');
    const pointsGroup = $('#lighthousePoints');
    const labelsGroup = $('#lighthouseXLabels');
    if (line) line.setAttribute('points', '');
    if (pointsGroup) pointsGroup.replaceChildren();
    if (labelsGroup) labelsGroup.replaceChildren();

    if (runs.length) {
      const x = index => runs.length === 1 ? 377 : 54 + index * (646 / (runs.length - 1));
      const y = score => 228 - Math.max(0, Math.min(100, score)) * 2.08;
      line?.setAttribute('points', runs.map((entry, index) => x(index) + ',' + y(entry.page.scores.performance)).join(' '));
      runs.forEach((entry, index) => {
        const circle = svgElement('circle', { cx: x(index), cy: y(entry.page.scores.performance), r: 5, class: 'lighthouse-point' });
        const title = svgElement('title', {});
        title.textContent = Math.round(entry.page.scores.performance) + ' performance · ' + new Date(entry.run.capturedAt).toLocaleDateString();
        circle.append(title);
        pointsGroup?.append(circle);
      });
      const indices = [...new Set([0, Math.floor((runs.length - 1) / 2), runs.length - 1])];
      indices.forEach(index => {
        const label = svgElement('text', { x: x(index), y: 250 });
        label.textContent = new Date(runs[index].run.capturedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
        labelsGroup?.append(label);
      });
    }

    const latestNote = $('#lighthouseLatest');
    if (latestNote) {
      latestNote.replaceChildren();
      if (!latest) {
        latestNote.textContent = 'No Lighthouse report is recorded for this page yet.';
      } else {
        const message = document.createElement('span');
        message.textContent = 'Latest audit ' + new Date(latest.run.capturedAt).toLocaleString() + ' · commit ' + String(latest.run.commit || '').slice(0, 7);
        latestNote.append(message);
        if (latest.page.reportUrl) {
          const link = document.createElement('a');
          link.href = latest.page.reportUrl;
          link.target = '_blank';
          link.rel = 'noopener noreferrer';
          link.textContent = 'Open Lighthouse report ↗';
          latestNote.append(link);
        }
      }
    }
  };

  const refresh = async () => {
    if (refreshButton) {
      refreshButton.disabled = true;
      refreshButton.setAttribute('aria-busy', 'true');
    }
    setStatus('Refreshing public data…');
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 18000);
    const [profileResult, reposResult, eventsResult, historyResult] = await Promise.allSettled([
      fetchJson(API + '/users/' + OWNER, controller.signal),
      fetchJson(API + '/users/' + OWNER + '/repos?type=owner&per_page=100&sort=updated', controller.signal),
      fetchJson(API + '/users/' + OWNER + '/events/public?per_page=100', controller.signal),
      fetchHistory(controller.signal)
    ]);
    window.clearTimeout(timeout);
    const errors = [];

    if (profileResult.status === 'fulfilled') {
      $('#followerCount').textContent = numberFormat.format(profileResult.value.followers ?? 0);
    } else errors.push('profile');

    if (reposResult.status === 'fulfilled' && Array.isArray(reposResult.value)) {
      const repositories = reposResult.value;
      $('#repoCount').textContent = numberFormat.format(profileResult.status === 'fulfilled' ? profileResult.value.public_repos ?? repositories.length : repositories.length);
      $('#starCount').textContent = numberFormat.format(repositories.reduce((sum, repo) => sum + (Number(repo.stargazers_count) || 0), 0));
      $('#forkCount').textContent = numberFormat.format(repositories.reduce((sum, repo) => sum + (Number(repo.forks_count) || 0), 0));
      renderProjects(repositories);
    } else {
      errors.push('repositories');
      const body = $('#projectSignals');
      if (body) {
        const row = document.createElement('tr');
        const cell = document.createElement('td');
        cell.colSpan = 5;
        cell.className = 'analytics-table-empty';
        cell.textContent = 'Repository data is currently unavailable.';
        row.append(cell);
        body.replaceChildren(row);
      }
    }

    if (eventsResult.status === 'fulfilled' && Array.isArray(eventsResult.value)) {
      renderActivity(eventsResult.value);
    } else {
      errors.push('activity');
      const chart = $('#activityChart');
      if (chart) chart.textContent = 'Public activity could not be loaded right now.';
    }

    if (historyResult.status === 'fulfilled' && Array.isArray(historyResult.value.runs)) {
      historyRuns = historyResult.value.runs;
    } else {
      errors.push('Lighthouse history');
      historyRuns = [];
    }
    renderLighthouse();

    if (errors.length) setStatus('Partial data · ' + errors.join(', ') + ' unavailable', 'is-error');
    else setStatus('Live public data synced · ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), 'is-live');

    if (refreshButton) {
      refreshButton.disabled = false;
      refreshButton.removeAttribute('aria-busy');
    }
  };

  refreshButton?.addEventListener('click', refresh);
  $('#lighthousePage')?.addEventListener('change', renderLighthouse);
  refresh();
})();
