import { copy, site, text } from './site.config.js';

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
const reportSection = document.getElementById('review-reports');
const reportPanel = document.getElementById('reports-panel');
const reportList = document.getElementById('reports-list');
const moreReports = document.getElementById('reports-more');
const serverList = document.getElementById('server-list');
const serverSummary = document.getElementById('server-summary');
const refresh = document.getElementById('refresh-servers');
const dateFormat = new Intl.DateTimeFormat(site.locale, { dateStyle: 'medium', timeStyle: 'short' });
const fields = ['type', 'host', 'port', 'name', 'description', 'qq'];
let editing = null;
let hostVersion = 0;
let keyVersion = 0;
let nextReport = null;

async function api(path, method = 'GET', data) {
  const response = await fetch(`/api/site/${path}`, {
    method,
    headers: data ? { 'Content-Type': 'application/json' } : undefined,
    body: data ? JSON.stringify(data) : undefined,
    credentials: 'same-origin',
    cache: 'no-store'
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result) throw new Error(result?.error ?? 'unavailable');
  return result;
}

function element(tag, classes, label) {
  const node = document.createElement(tag);
  if (classes) node.className = classes;
  if (label !== undefined) node.textContent = label;
  return node;
}

function button(label, appearance, action) {
  const control = element('button', `es-shape es-button ${appearance}`, text(label));
  control.type = 'button';
  control.addEventListener('click', () => action(control));
  return control;
}

function message(value = '') {
  feedback.hidden = !value;
  feedback.textContent = value;
}

function errorMessage(error) {
  return text(`errors.${Object.hasOwn(copy.errors, error.message) ? error.message : 'unavailable'}`);
}

function setList(target, entries, render, emptyLabel) {
  target.replaceChildren(...(entries.length ? entries.map(render) : [element('p', 'empty-state', text(emptyLabel))]));
}

function recordCard(record, isPublic) {
  const card = element('article', `es-shape es-card ${isPublic ? 'es-card--medium' : 'es-card--small'} record-card`);
  const heading = element('div', 'record-head');
  const state = record.status === 'withdrawn' ? 'withdrawnState' : record.status;
  heading.append(element('h3', '', record.name || record.host));
  if (state) {
    const badge = element('span', 'es-shape record-state', text(state));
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
  if (isPublic) {
    card.append(element('p', 'record-detail', text(record.runtime)),
      element('p', 'record-type', text(record.matchData ? 'matchDataOn' : 'matchDataOff')));
    if (record.map) card.append(element('p', 'record-type', text('mapLabel', { value: record.map })));
    if (record.lastRegisteredAt) {
      const date = dateFormat.format(record.lastRegisteredAt * 1000);
      card.append(element('p', 'record-type', text('lastRegistration', { date })));
    }
  }
  return card;
}

function resetForm() {
  editing = null;
  form.reset();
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
  const card = recordCard(record, false);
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
  const card = recordCard(record, false);
  card.append(element('p', 'record-type', text('applicants', { login: record.login })));
  const actions = element('div', 'record-actions');
  const review = (control, status) => mutate(control, `review/${record.id}`, { status, revision: record.revision }, 'reviewed');
  actions.append(button('approve', 'es-button--primary', (control) => review(control, 'approved')),
    button('reject', '', (control) => review(control, 'rejected')));
  card.append(actions);
  return card;
}
function reportCard(record) {
  const card = element('article', 'es-shape es-card es-card--small record-card');
  card.append(element('time', 'record-type', dateFormat.format(new Date(record.created_at * 1000))),
    element('p', 'record-address', text('reportNames', {
      reporter: record.reporter_name || text('unknownPlayer'),
      target: record.target_name || text('unknownPlayer')
    })),
    element('p', 'record-type', text('reportLocation', { server: record.server_id, map: record.map })),
    element('p', 'record-detail', record.reason));
  return card;
}

async function loadReports(before = null) {
  const version = hostVersion;
  moreReports.disabled = true;
  try {
    const page = await api('review/reports' + (before == null ? '' : `?before=${before}`));
    if (version !== hostVersion || reportSection.hidden) return;
    nextReport = page.next;
    if (before == null) setList(reportList, page.reports, reportCard, 'noReports');
    else reportList.append(...page.reports.map(reportCard));
    moreReports.hidden = nextReport == null;
  } catch (error) {
    if (version === hostVersion) message(errorMessage(error));
  } finally {
    moreReports.disabled = false;
  }
}

reportPanel.addEventListener('toggle', () => {
  if (reportPanel.open && !reportSection.hidden) void loadReports();
});
moreReports.addEventListener('click', () => {
  if (nextReport != null) void loadReports(nextReport);
});


export async function openHost() {
  const version = ++hostVersion;
  let sessionLoaded = false;
  try {
    const { user, loginAvailable } = await api('session');
    if (version !== hostVersion) return;
    sessionLoaded = true;
    login.hidden = Boolean(user) || !loginAvailable;
    logout.hidden = !user;
    form.hidden = !user;
    myServers.hidden = !user;
    reportSection.hidden = !user?.canReview;
    if (user?.canReview && reportPanel.open) void loadReports();
    if (!user?.canReview) {
      reportPanel.open = false;
      reportList.replaceChildren();
      moreReports.hidden = true;
      nextReport = null;
    }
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
    setList(myList, mine.applications, ownCard, 'noApplications');
    if (reviews) setList(reviewList, reviews.applications, reviewCard, 'noReviews');
  } catch (error) {
    if (version !== hostVersion) return;
    if (sessionLoaded) message(errorMessage(error));
    else accountStatus.textContent = errorMessage(error);
  }
}

export async function openPublicServers() {
  if (refresh.disabled) return;
  refresh.disabled = true;
  serverSummary.textContent = text('loading');
  try {
    const { servers } = await api('servers');
    serverSummary.textContent = text('certifiedCount', { count: servers.length });
    setList(serverList, servers, (server) => recordCard(server, true), 'noServers');
  } catch (error) {
    serverSummary.textContent = errorMessage(error);
  } finally {
    refresh.disabled = false;
  }
}

form.addEventListener('input', (event) => {
  event.target.removeAttribute('aria-invalid');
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
