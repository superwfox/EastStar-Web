import { copy, site, text } from './site.config.js';
import { createViewTransition } from './assets/view-transition.js';

const form = document.getElementById('application-form');
const submit = document.getElementById('submit-application');
const cancelEdit = document.getElementById('cancel-edit');
const login = document.getElementById('login');
const logout = document.getElementById('logout');
const accountStatus = document.getElementById('account-status');
const feedback = document.getElementById('host-feedback');
const myServers = document.getElementById('my-servers');
const reviewServers = document.getElementById('review-servers');
const myList = document.getElementById('my-server-list');
const reviewList = document.getElementById('review-list');
const serverList = document.getElementById('server-list');
const serverSummary = document.getElementById('server-summary');
const serverFilters = document.getElementById('server-filters');
const serverViews = Array.from(serverFilters.querySelectorAll('input'));
const serverTransition = createViewTransition(serverList.parentElement);
const nameCount = document.getElementById('server-name-count');
const refresh = document.getElementById('refresh-servers');
const dateFormat = new Intl.DateTimeFormat(site.locale, { dateStyle: 'medium', timeStyle: 'short' });
const nameEncoder = new TextEncoder();
const fields = ['type', 'host', 'port', 'name', 'description', 'qq'];
let editing = null;
let hostVersion = 0;
let keyVersion = 0;
let serverRefreshTimer;
let serverListOpen = false;
let publicServers = null;
let displayedServerFilter = serverFilters.querySelector('input:checked');
let canViewAddresses = false;
let serverNameMaxBytes = null;

export async function api(path, method = 'GET', data, cache = 'no-store') {
  const response = await fetch(`/api/site/${path}`, {
    method,
    headers: data ? { 'Content-Type': 'application/json' } : undefined,
    body: data ? JSON.stringify(data) : undefined,
    credentials: 'same-origin',
    cache
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result) throw new Error(result?.error ?? 'unavailable');
  return result;
}

export function element(tag, classes, label) {
  const node = document.createElement(tag);
  if (classes) node.className = classes;
  if (label !== undefined) node.textContent = label;
  return node;
}

export function button(label, appearance, action) {
  const control = element('button', `es-shape es-button ${appearance}`, text(label));
  control.type = 'button';
  control.addEventListener('click', () => action(control));
  return control;
}

function message(value = '') {
  feedback.hidden = !value;
  feedback.textContent = value;
}

export function errorMessage(error) {
  return text(`errors.${Object.hasOwn(copy.errors, error.message) ? error.message : 'unavailable'}`);
}

function setList(target, entries, render, emptyLabel) {
  target.replaceChildren(...(entries.length ? entries.map(render) : [element('p', 'empty-state', text(emptyLabel))]));
}

function recordCard(record) {
  const card = element('article', 'es-shape es-card es-card--small record-card');
  const heading = element('div', 'record-head');
  heading.append(element('h3', '', record.name || record.host));
  if (record.status) {
    const badge = element('span', 'es-shape record-state', text(record.status));
    badge.dataset.state = record.status;
    heading.append(badge);
  }
  card.append(heading, element('p', 'record-type', text(record.type)),
    element('code', 'record-address', `${record.host}:${record.port}`));
  if (record.description) card.append(element('p', 'record-detail', record.description));
  if (record.qq?.startsWith('https://qm.qq.com/')) {
    const group = element('a', 'record-detail', text('qqGroup'));
    group.href = record.qq;
    group.target = '_blank';
    group.rel = 'noopener noreferrer';
    card.append(group);
  } else if (record.qq) card.append(element('p', 'record-detail', text('qqLabel', { value: record.qq })));
  return card;
}

function isOnline(record) {
  return record.online ?? (record.runtime === 'registered' && record.reachability !== 'no_response');
}

function publicServerCard(record) {
  const card = element('article', 'es-shape es-card es-card--medium record-card');
  const heading = element('div', 'record-head');
  heading.append(element('h3', '', record.name));
  if (record.type === 'casual' || record.type === 'formal') {
    heading.append(element('span', 'record-type server-card-type', text(record.type)));
  }
  card.append(heading);
  if (canViewAddresses && record.host && record.port) card.append(element('code', 'record-address', `${record.host}:${record.port}`));
  if (record.description) card.append(element('p', 'record-detail', record.description));

  const tags = element('div', 'server-tags');
  const tagClass = 'es-shape es-button server-tag';
  const online = isOnline(record);
  const status = element('span', tagClass, text(online ? 'serverOnline' : 'serverOffline'));
  status.dataset.active = online;
  status.title = record.reachability ? text(`reachability.${record.reachability}`) : '';
  const matchData = element('span', tagClass, text(record.matchData ? 'matchDataOn' : 'matchDataOff'));
  matchData.dataset.active = Boolean(record.matchData);
  tags.append(status, matchData);
  if (online && Number.isInteger(record.playerCount) && Number.isInteger(record.maxPlayers) && record.maxPlayers > 0) {
    const players = element('span', tagClass, text('playersLabel', { current: record.playerCount, max: record.maxPlayers }));
    if (record.playerCount > 0) players.dataset.active = 'true';
    tags.append(players);
  }
  if (record.map) {
    const name = Object.hasOwn(copy.maps, record.map) ? copy.maps[record.map] : record.map;
    tags.append(element('span', tagClass, text('mapLabel', { value: name })));
  }
  if (record.qq?.startsWith('https://qm.qq.com/')) {
    const group = element('a', tagClass, text('qqGroup'));
    group.href = record.qq;
    group.target = '_blank';
    group.rel = 'noopener noreferrer';
    tags.append(group);
  } else if (record.qq) {
    tags.append(element('span', tagClass, text('qqLabel', { value: record.qq })));
  }
  card.append(tags);

  const timestamp = record.updatedAt ?? record.lastProbedAt ?? record.lastRegisteredAt;
  if (timestamp) {
    const date = new Date(timestamp * 1000);
    const time = element('time', 'server-updated', dateFormat.format(date));
    time.dateTime = date.toISOString();
    card.append(time);
  }
  return card;
}

function updateNameCount() {
  const name = form.elements.name.value.trim();
  const count = nameEncoder.encode(name).byteLength;
  nameCount.textContent = serverNameMaxBytes === null ? '' : text('nameBytes', { count, limit: serverNameMaxBytes });
  const tooLong = serverNameMaxBytes !== null && count > serverNameMaxBytes;
  const invalid = (form.elements.name.value !== '' && Array.from(name).length < 2) || /[\u0000-\u001f\u007f]/.test(name);
  form.elements.name.setCustomValidity(tooLong ? text('nameTooLong', { limit: serverNameMaxBytes }) :
    invalid ? text('errors.name') : '');
}

function resetForm() {
  editing = null;
  form.reset();
  updateNameCount();
  document.getElementById('server-types').disabled = false;
  form.elements.host.disabled = false;
  form.elements.port.disabled = false;
  for (const field of form.querySelectorAll('[aria-invalid]')) field.removeAttribute('aria-invalid');
  submit.textContent = text('submit');
  cancelEdit.hidden = true;
}

function editApplication(record) {
  message();
  resetForm();
  editing = record;
  for (const field of fields) form.elements[field].value = record[field];
  updateNameCount();
  const approved = record.status === 'approved';
  document.getElementById('server-types').disabled = approved;
  form.elements.host.disabled = approved;
  form.elements.port.disabled = approved;
  submit.textContent = text('save');
  cancelEdit.hidden = false;
  form.elements.name.focus();
}

export function hideServerKeys() {
  keyVersion += 1;
  for (const reveal of myList.querySelectorAll('[data-server-key]')) reveal.click();
}

function withKey(card, record, actions) {
  let keyArea;
  let version = 0;
  const toggle = button('showKey', '', async (control) => {
    if (keyArea) {
      keyArea.remove();
      keyArea = undefined;
      control.textContent = text('showKey');
      control.setAttribute('aria-expanded', 'false');
      control.removeAttribute('data-server-key');
      return;
    }
    version = keyVersion;
    control.disabled = true;
    try {
      const { code } = await api(`applications/${record.id}/key`, 'POST');
      if (version !== keyVersion || !card.isConnected) return;
      keyArea = element('div', 'record-key');
      keyArea.append(element('code', '', code), button('copyKey', 'es-button--text', async () => {
        try {
          await navigator.clipboard.writeText(code);
          message(text('copied'));
        } catch {
          keyArea?.querySelector('code')?.focus();
          message(errorMessage(new Error('unavailable')));
        }
      }));
      card.append(keyArea);
      control.textContent = text('hideKey');
      control.setAttribute('aria-expanded', 'true');
      control.dataset.serverKey = '';
    } catch (error) {
      message(errorMessage(error));
    } finally {
      control.disabled = false;
    }
  });
  toggle.setAttribute('aria-expanded', 'false');
  actions.append(toggle);
}

async function mutate(control, path, body, resultText) {
  control.disabled = true;
  message();
  try {
    await api(path, 'POST', body);
    await openHost();
    message(text(resultText));
  } catch (error) {
    message(errorMessage(error));
  } finally {
    control.disabled = false;
  }
}

function ownCard(record) {
  const card = recordCard(record);
  if (!['pending', 'approved'].includes(record.status)) return card;
  const actions = element('div', 'record-actions');
  actions.append(button('edit', '', () => editApplication(record)));
  if (record.status === 'pending') {
    actions.append(button('withdraw', 'es-button--text', (control) =>
      mutate(control, `applications/${record.id}/withdraw`, { revision: record.revision }, 'withdrawn')));
  } else withKey(card, record, actions);
  card.append(actions);
  return card;
}

function reviewCard(record) {
  const card = recordCard(record);
  card.append(element('p', 'record-type', text('applicants', { login: record.login })));
  const actions = element('div', 'record-actions');
  const review = (control, status) => mutate(control, `review/${record.id}`, { status, revision: record.revision }, 'reviewed');
  actions.append(button('approve', 'es-button--primary', (control) => review(control, 'approved')),
    button('reject', '', (control) => review(control, 'rejected')));
  card.append(actions);
  return card;
}

export async function openHost() {
  const version = ++hostVersion;
  let sessionLoaded = false;
  try {
    const { user, loginAvailable, serverNameMaxBytes: maxBytes } = await api('session');
    if (version !== hostVersion) return;
    sessionLoaded = true;
    serverNameMaxBytes = Number.isSafeInteger(maxBytes) && maxBytes > 0 ? maxBytes : null;
    updateNameCount();
    login.hidden = Boolean(user) || !loginAvailable;
    logout.hidden = !user;
    form.hidden = !user;
    myServers.hidden = !user;
    reviewServers.hidden = !user?.canReview;
    accountStatus.textContent = user ? text('account', { login: user.login }) :
      text(loginAvailable ? 'loginRequired' : 'errors.oauth_unavailable');

    const params = new URLSearchParams(location.search);
    if (params.has('login')) {
      const code = params.get('login');
      const githubStatus = params.get('github_status')?.match(/^(0|[1-5]\d\d)\/(0|[1-5]\d\d)$/);
      message(code === 'oauth_profile' && githubStatus ? text('oauthProfileStatus', {
        profile: githubStatus[1], token: githubStatus[2]
      }) : errorMessage(new Error(code)));
      params.delete('login');
      params.delete('github_status');
      const search = params.size ? `?${params}` : '';
      history.replaceState(null, '', `${location.pathname}${search}${location.hash}`);
    }

    if (!user) {
      myList.replaceChildren();
      reviewList.replaceChildren();
      return;
    }
    const [mine, reviews] = await Promise.all([api('applications'), user.canReview ? api('review') : null]);
    if (version !== hostVersion) return;
    const applications = mine.applications.filter(({ status }) => status !== 'withdrawn');
    if (editing && !applications.some(({ id }) => id === editing.id)) resetForm();
    setList(myList, applications, ownCard, 'noApplications');
    if (reviews) setList(reviewList, reviews.applications, reviewCard, 'noReviews');
  } catch (error) {
    if (version !== hostVersion) return;
    if (sessionLoaded) message(errorMessage(error));
    else accountStatus.textContent = errorMessage(error);
  }
}

function scheduleServerRefresh() {
  clearTimeout(serverRefreshTimer);
  if (!serverListOpen || document.visibilityState === 'hidden') return;
  serverRefreshTimer = setTimeout(openPublicServers, 30000);
}

export async function openPublicServers() {
  serverListOpen = true;
  clearTimeout(serverRefreshTimer);
  if (refresh.disabled) return;
  refresh.disabled = true;
  serverSummary.textContent = text('loading');
  try {
    const { servers, canViewAddresses: addresses } = await api('servers');
    if (serverListOpen) {
      publicServers = servers;
      canViewAddresses = addresses === true;
      renderPublicServers();
    }
  } catch (error) {
    serverSummary.textContent = errorMessage(error);
  } finally {
    refresh.disabled = false;
    scheduleServerRefresh();
  }
}

export function closePublicServers() {
  serverListOpen = false;
  clearTimeout(serverRefreshTimer);
  serverTransition.cancel();
  displayedServerFilter = serverFilters.querySelector('input:checked');
  publicServers = null;
  canViewAddresses = false;
  serverList.replaceChildren();
}

function renderPublicServers() {
  if (!publicServers) return;
  const serverFilter = displayedServerFilter.value;
  const servers = publicServers.filter(record => {
    if (serverFilter === 'online') return isOnline(record);
    if (serverFilter === 'offline') return !isOnline(record);
    return record.type === serverFilter;
  });
  serverSummary.textContent = text('serverCount', { count: servers.length });
  setList(serverList, servers, publicServerCard, 'noServers');
}

serverFilters.addEventListener('change', event => {
  const next = event.target;
  const offset = serverViews.indexOf(next) - serverViews.indexOf(displayedServerFilter);
  serverTransition.run(publicServers && serverList, serverList, offset, () => {
    displayedServerFilter = next;
    renderPublicServers();
  });
});

form.addEventListener('input', (event) => {
  event.target.removeAttribute('aria-invalid');
  if (event.target === form.elements.name) updateNameCount();
  message();
});
form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (submit.disabled) return;
  submit.disabled = true;
  cancelEdit.disabled = true;
  const previous = editing;
  const values = Object.fromEntries(fields.map((name) => [name, form.elements[name].value]));
  values.port = Number(values.port);
  message();
  try {
    if (previous) await api(`applications/${previous.id}`, 'PATCH', { ...values, revision: previous.revision });
    else await api('applications', 'POST', values);
    resetForm();
    await openHost();
    message(text(previous ? 'saved' : 'submitted'));
  } catch (error) {
    const field = form.elements[error.message];
    if (field instanceof HTMLElement) {
      field.setAttribute('aria-invalid', 'true');
      field.focus();
    }
    message(errorMessage(error));
  } finally {
    submit.disabled = false;
    cancelEdit.disabled = false;
  }
});

cancelEdit.addEventListener('click', resetForm);
refresh.addEventListener('click', openPublicServers);
document.addEventListener('visibilitychange', () => {
  if (!serverListOpen) return;
  if (document.visibilityState === 'hidden') {
    clearTimeout(serverRefreshTimer);
    return;
  }
  openPublicServers();
});
logout.addEventListener('click', async () => {
  logout.disabled = true;
  hideServerKeys();
  try {
    await api('logout', 'POST');
    resetForm();
    message();
    await openHost();
  } catch (error) {
    message(errorMessage(error));
  } finally {
    logout.disabled = false;
  }
});
