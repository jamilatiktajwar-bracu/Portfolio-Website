(() => {
  'use strict';
  const OWNER = 'jamilatiktajwar-bracu';
  const API = 'https://api.github.com';
  const metric = name => document.querySelector('[data-metric="' + name + '"]');
  const status = document.getElementById('dashboardStatus');
  const refreshButton = document.getElementById('refreshDashboard');
  const activityList = document.getElementById('activityList');
  const numberFormat = new Intl.NumberFormat();
  const relativeFormat = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });
  const projectNames = ['Nexa_Machine', 'JAVA-OOPS', 'MAC'];

  const relativeDate = value => {
    if (!value) return 'Not available';
    const time = new Date(value).getTime();
    if (!Number.isFinite(time)) return 'Not available';
    const seconds = Math.round((time - Date.now()) / 1000);
    const units = [
      ['year', 31536000], ['month', 2592000], ['week', 604800],
      ['day', 86400], ['hour', 3600], ['minute', 60], ['second', 1]
    ];
    for (const [unit, length] of units) {
      if (Math.abs(seconds) >= length || unit === 'second') {
        return relativeFormat.format(Math.round(seconds / length), unit);
      }
    }
    return 'Recently';
  };

  const eventDescription = event => {
    const payload = event.payload || {};
    switch (event.type) {
      case 'PushEvent': {
        const count = payload.commits?.length || payload.size || 1;
        return { icon: '↗', title: 'Pushed ' + count + (count === 1 ? ' commit' : ' commits') };
      }
      case 'PullRequestEvent':
        return { icon: '⑂', title: 'Pull request ' + (payload.action || 'updated') };
      case 'IssuesEvent':
        return { icon: '#', title: 'Issue ' + (payload.action || 'updated') };
      case 'IssueCommentEvent':
        return { icon: '↳', title: 'Commented on an issue' };
      case 'CreateEvent':
        return { icon: '+', title: 'Created ' + (payload.ref_type || 'a GitHub reference') };
      case 'DeleteEvent':
        return { icon: '−', title: 'Deleted ' + (payload.ref_type || 'a GitHub reference') };
      case 'WatchEvent':
        return { icon: '★', title: 'Starred a repository' };
      case 'ForkEvent':
        return { icon: '⑂', title: 'Forked a repository' };
      case 'ReleaseEvent':
        return { icon: '◇', title: 'Published a release' };
      default:
        return { icon: '·', title: event.type?.replace(/Event$/, '') || 'GitHub activity' };
    }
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

  const updateRepositoryCards = repositories => {
    const byName = new Map(repositories.map(repo => [repo.name.toLowerCase(), repo]));
    projectNames.forEach(name => {
      const repo = byName.get(name.toLowerCase());
      document.querySelectorAll('[data-repo="' + name + '"]').forEach(node => {
        const field = node.dataset.repoField;
        if (!repo) {
          node.textContent = 'Not found';
          return;
        }
        if (field === 'language') node.textContent = repo.language || 'Not specified';
        if (field === 'stars') node.textContent = numberFormat.format(repo.stargazers_count || 0);
        if (field === 'pushed') node.textContent = relativeDate(repo.pushed_at);
      });
    });
  };

  const renderActivity = events => {
    if (!activityList) return;
    activityList.replaceChildren();
    if (!events.length) {
      const empty = document.createElement('li');
      empty.className = 'dashboard-activity-empty';
      empty.textContent = 'No recent public events were returned by GitHub.';
      activityList.append(empty);
      return;
    }
    events.slice(0, 8).forEach(event => {
      const description = eventDescription(event);
      const item = document.createElement('li');
      const icon = document.createElement('span');
      icon.className = 'dashboard-activity-icon';
      icon.setAttribute('aria-hidden', 'true');
      icon.textContent = description.icon;
      const copy = document.createElement('div');
      copy.className = 'dashboard-activity-copy';
      const title = document.createElement('b');
      title.textContent = description.title;
      const repoLink = document.createElement('a');
      const repoName = event.repo?.name || OWNER;
      repoLink.href = 'https://github.com/' + repoName;
      repoLink.target = '_blank';
      repoLink.rel = 'noopener noreferrer';
      repoLink.textContent = repoName;
      copy.append(title, repoLink);
      const time = document.createElement('time');
      if (event.created_at) {
        time.dateTime = event.created_at;
        time.textContent = relativeDate(event.created_at);
      } else {
        time.textContent = 'Date unavailable';
      }
      item.append(icon, copy, time);
      activityList.append(item);
    });
  };

  const fetchJson = async (path, signal) => {
    const response = await fetch(API + path, {
      signal,
      headers: {
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28'
      }
    });
    if (response.status === 403) {
      throw new Error('GitHub API rate limit reached. Please try again later.');
    }
    if (!response.ok) throw new Error('GitHub returned HTTP ' + response.status + '.');
    return response.json();
  };

  const refresh = async () => {
    if (refreshButton) {
      refreshButton.disabled = true;
      refreshButton.setAttribute('aria-busy', 'true');
    }
    setStatus('Refreshing public GitHub data…');
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 15000);
    const requests = await Promise.allSettled([
      fetchJson('/users/' + OWNER, controller.signal),
      fetchJson('/users/' + OWNER + '/repos?type=owner&per_page=100&sort=updated', controller.signal),
      fetchJson('/users/' + OWNER + '/events/public?per_page=8', controller.signal)
    ]);
    window.clearTimeout(timeout);

    const [profileResult, repoResult, eventsResult] = requests;
    const errors = [];
    if (profileResult.status === 'fulfilled') {
      metric('repositories').textContent = numberFormat.format(profileResult.value.public_repos ?? 0);
    } else {
      errors.push(profileResult.reason?.message || 'Profile unavailable');
    }

    let repositories = [];
    if (repoResult.status === 'fulfilled' && Array.isArray(repoResult.value)) {
      repositories = repoResult.value;
      metric('stars').textContent = numberFormat.format(
        repositories.reduce((total, repo) => total + (Number(repo.stargazers_count) || 0), 0)
      );
      updateRepositoryCards(repositories);
    } else {
      errors.push(repoResult.reason?.message || 'Repository data unavailable');
      projectNames.forEach(name => {
        document.querySelectorAll('[data-repo="' + name + '"]').forEach(node => {
          node.textContent = 'Unavailable';
        });
      });
    }

    if (eventsResult.status === 'fulfilled' && Array.isArray(eventsResult.value)) {
      metric('events').textContent = numberFormat.format(eventsResult.value.length);
      renderActivity(eventsResult.value);
    } else {
      errors.push(eventsResult.reason?.message || 'Activity data unavailable');
      renderActivity([]);
    }

    if (errors.length) {
      setStatus('Some GitHub data could not be loaded · ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), 'is-error');
      if (activityList && eventsResult.status !== 'fulfilled') {
        activityList.querySelector('.dashboard-activity-empty').textContent = errors[errors.length - 1];
      }
    } else {
      setStatus('Live public data synced · ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), 'is-live');
    }

    if (refreshButton) {
      refreshButton.disabled = false;
      refreshButton.removeAttribute('aria-busy');
    }
  };

  refreshButton?.addEventListener('click', refresh);
  refresh();
})();
