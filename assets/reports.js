import { site, text } from '../site.config.js';
import { api, button, element, errorMessage } from '../servers.js';
import { createViewTransition } from './view-transition.js';

const content = document.getElementById('reports-content');
const reportTransition = createViewTransition(content.parentElement);
const list = document.getElementById('reports-list');
const status = document.getElementById('reports-status');
const refresh = document.getElementById('refresh-reports');
const more = document.getElementById('reports-more');
const viewSwitch = document.getElementById('reports-switch');
const reportModes = Array.from(viewSwitch.querySelectorAll('input'), option => option.value);
const playerSearch = document.getElementById('report-player-search');
const searchForm = document.getElementById('report-player-search-form');
const searchInput = document.getElementById('report-player-query');
const searchButton = document.getElementById('report-player-submit');
const searchStatus = document.getElementById('report-search-status');
const searchResults = document.getElementById('report-player-results');
const detail = document.getElementById('report-detail-dialog');
const detailTitle = document.getElementById('report-detail-title');
const detailMeta = document.getElementById('report-detail-meta');
const detailReason = document.getElementById('report-detail-reason');
const closeDetail = document.getElementById('close-report-detail');
const actionDialog = document.getElementById('report-action-dialog');
const actionTitle = document.getElementById('report-action-title');
const actionDescription = document.getElementById('report-action-description');
const actionError = document.getElementById('report-action-error');
const confirmAction = document.getElementById('report-action-confirm');
const cancelAction = actionDialog.querySelector('[type="submit"]');
const formatDate = new Intl.DateTimeFormat(site.locale, { dateStyle: 'medium', timeStyle: 'short' });
const formatCardDate = new Intl.DateTimeFormat(site.locale, { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
let currentView;
let reportAction;

closeDetail.setAttribute('aria-label', text('close'));
closeDetail.addEventListener('click', () => detail.close());
detail.addEventListener('click', (event) => { if (event.target === detail) detail.close(); });
viewSwitch.setAttribute('aria-label', text('reports'));
searchInput.placeholder = text('playerSearchPlaceholder');

function snapshot(view, params = {}) {
  const query = new URLSearchParams({ view: view.mode, ...params });
  return api(`${view.endpoint}?${query}`, 'GET', undefined, view.reviewer ? 'no-store' : 'default');
}

function askModeration(label, description, method, path, data) {
  reportAction = { view: currentView, method, path, data };
  actionTitle.textContent = confirmAction.textContent = text(label);
  actionDescription.textContent = description;
  actionError.hidden = true;
  actionDialog.showModal();
}

function banControl(uid, name, banned) {
  const label = banned ? 'unbanPlayer' : 'banPlayer';
  return button(label, 'report-compact-button', () => askModeration(label,
    text(banned ? 'confirmUnban' : 'confirmBan', { name }), 'POST', 'review/player-ban', { uid, banned: !banned }));
}

function reportEntry(record, canDelete) {
  const entry = element('li', 'es-shape es-card report-entry');
  const author = text('reportAuthor', { reporter: record.reporter_name || text('unknownPlayer') });
  const title = element('strong', '', author);
  title.title = author;
  const head = element('div', 'report-entry-head');
  head.append(title);
  if (canDelete) {
    const remove = button('deleteReport', 'es-button--icon report-delete-button', () => askModeration('deleteReport',
      text('confirmReportDeletion', { reporter: record.reporter_name || text('unknownPlayer') }),
      'DELETE', `review/reports/${record.id}`));
    remove.textContent = '×';
    remove.title = text('deleteReport');
    remove.setAttribute('aria-label', text('deleteReport'));
    head.append(remove);
  }
  const reason = element('p', 'record-detail report-preview', record.reason);
  const footer = element('div', 'report-entry-footer');
  const metadata = [];
  if (record.created_at != null) {
    const created = new Date(record.created_at * 1000);
    metadata.push(formatDate.format(created));
    const date = element('time', 'record-type', formatCardDate.format(created));
    date.dateTime = created.toISOString();
    date.title = [metadata[0], record.map, record.server_id && text('reportServer', { server: record.server_id })].filter(Boolean).join(' · ');
    footer.append(date);
  } else footer.append(element('span'));
  if (record.map) metadata.push(record.map);
  if (record.server_id) metadata.push(text('reportServer', { server: record.server_id }));
  const readMore = button('readReport', 'report-read-more', () => {
    detailTitle.textContent = author;
    detailMeta.textContent = metadata.join(' · ');
    detailMeta.hidden = !metadata.length;
    detailReason.textContent = record.reason;
    detail.showModal();
  });
  readMore.hidden = true;
  readMore.setAttribute('aria-haspopup', 'dialog');
  footer.append(readMore);
  entry.append(head, reason, footer);
  return entry;
}

function fitReportPreviews() {
  for (const reason of list.querySelectorAll('.report-preview')) {
    const entry = reason.closest('.report-entry');
    const clipped = reason.scrollHeight > reason.clientHeight + 1;
    entry.querySelector('.report-read-more').hidden = !clipped;
    entry.toggleAttribute('data-truncated', clipped);
  }
}

new ResizeObserver(fitReportPreviews).observe(list);

function reportGroup(group, view) {
  const card = element('article', 'es-shape es-card es-card--small report-group');
  const header = element('div', 'report-group-header');
  const heading = element('div', 'report-group-heading');
  const name = group.target_name || text('unknownPlayer');
  const banned = view.mode === 'banned';
  const subtitle = element('p', 'record-type', text('reportCount', { count: group.report_count }));
  if (view.reviewer && group.target_uid) subtitle.append(element('code', '', `UID ${group.target_uid}`));
  const title = element('div', 'report-group-title');
  title.append(element('h2', '', name));
  if (banned) title.append(banBadge());
  heading.append(title, subtitle);
  header.append(heading);
  if (view.reviewer) header.append(banControl(group.target_uid, name, banned));
  card.append(header);
  if (!group.records?.length) return card;

  const entries = element('ol', 'report-entries');
  const records = document.createDocumentFragment();
  for (const record of group.records) records.append(reportEntry(record, !banned));
  entries.append(records);
  card.append(entries);
  return card;
}

function banBadge() {
  return element('span', 'es-shape record-state report-ban-badge', text('bannedPlayers'));
}

async function loadGroups(view, append = false) {
  const load = ++view.listLoad;
  const mode = view.mode;
  const isCurrent = () => currentView === view && view.listLoad === load;
  refresh.disabled = more.disabled = true;
  if (!append) {
    view.next = null;
    status.textContent = text('loading');
  }
  try {
    const page = await snapshot(view, append ? { before: view.next } : {});
    if (!isCurrent()) return;
    const render = () => {
      if (!isCurrent()) return false;
      const cards = page.groups.map(group => reportGroup(group, view));
      if (append) list.append(...cards);
      else list.replaceChildren(...(cards.length ? cards : [
        element('p', 'empty-state', text(mode === 'banned' ? 'noBannedPlayers' : 'noReports'))
      ]));
      view.displayedMode = mode;
      playerSearch.hidden = !view.reviewer || mode !== 'banned';
      fitReportPreviews();
      status.textContent = page.refreshedAt ? text('reportsUpdated', { date: formatDate.format(page.refreshedAt * 1000) })
        : text('reportsNotRefreshed');
      view.next = page.next;
      more.hidden = view.next == null;
    };
    const offset = view.displayedMode ? reportModes.indexOf(mode) - reportModes.indexOf(view.displayedMode) : 0;
    if (offset) await reportTransition.run(content, content, offset, render);
    else render();
  } catch (error) {
    if (isCurrent()) {
      if (view.displayedMode !== mode) {
        list.replaceChildren();
        playerSearch.hidden = !view.reviewer || mode !== 'banned';
        view.displayedMode = mode;
      }
      status.textContent = errorMessage(error);
      more.hidden = view.next == null;
    }
  } finally {
    if (isCurrent()) {
      refresh.disabled = Boolean(view.refreshing);
      more.disabled = false;
    }
  }
}

function setReportView(view, mode) {
  reportTransition.cancel();
  view.mode = mode;
  return loadGroups(view);
}

async function searchPlayers(view, term) {
  const load = ++view.searchLoad;
  const isCurrent = () => currentView === view && view.searchLoad === load;
  searchButton.disabled = true;
  searchStatus.textContent = text('loading');
  searchStatus.hidden = false;
  try {
    const { players } = await api(`review/player-search?${new URLSearchParams({ q: term })}`);
    if (!isCurrent()) return;
    const results = players.map(({ uid, username, banned }) => {
      const row = element('li', 'report-player-result');
      const name = username || text('unknownPlayer');
      const identity = element('div', 'report-search-identity');
      identity.append(element('strong', '', name), element('code', 'record-type', `UID ${uid}`));
      row.append(identity, banned ? banBadge() : banControl(uid, name, false));
      return row;
    });
    searchResults.replaceChildren(...results);
    searchResults.hidden = !results.length;
    searchStatus.textContent = results.length ? '' : text('noPlayerMatches');
    searchStatus.hidden = Boolean(results.length);
  } catch (error) {
    if (isCurrent()) {
      searchResults.hidden = true;
      searchStatus.textContent = errorMessage(error);
    }
  } finally {
    if (isCurrent()) searchButton.disabled = false;
  }
}

export function closeReports() {
  currentView = null;
  reportTransition.cancel();
  if (detail.open) detail.close();
  if (actionDialog.open) actionDialog.close();
  detailTitle.textContent = detailMeta.textContent = detailReason.textContent = '';
  refresh.hidden = more.hidden = viewSwitch.hidden = playerSearch.hidden = true;
  list.replaceChildren();
  searchForm.reset();
  searchButton.disabled = false;
  searchResults.hidden = searchStatus.hidden = true;
  searchResults.replaceChildren();
}

export async function openReports() {
  const view = { listLoad: 0, searchLoad: 0 };
  currentView = view;
  status.textContent = text('loading');
  try {
    const { user } = await api('session');
    if (view !== currentView) return;
    view.reviewer = Boolean(user?.canReview);
    view.endpoint = view.reviewer ? 'review/report-snapshot' : 'reports';
    refresh.hidden = !view.reviewer;
    viewSwitch.hidden = false;
    viewSwitch.querySelector('input[value="reported"]').checked = true;
    await setReportView(view, 'reported');
  } catch (error) {
    if (view === currentView) status.textContent = errorMessage(error);
  }
}

viewSwitch.addEventListener('change', event => {
  const view = currentView;
  if (view?.mode && view.mode !== event.target.value) setReportView(view, event.target.value);
});

searchForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const view = currentView;
  const term = searchInput.value.trim();
  if (!view?.reviewer || view.mode !== 'banned' || !term) return;
  view.searchTerm = term;
  searchResults.replaceChildren();
  searchResults.hidden = true;
  searchPlayers(view, term);
});

actionDialog.addEventListener('cancel', (event) => {
  if (confirmAction.disabled) event.preventDefault();
});

confirmAction.addEventListener('click', async () => {
  const action = reportAction;
  const { view, method, path, data } = action;
  confirmAction.disabled = cancelAction.disabled = true;
  actionError.hidden = true;
  try {
    await api(path, method, data);
    if (view !== currentView) return;
    actionDialog.close();
    await Promise.all([
      loadGroups(view),
      data && view.searchTerm && searchPlayers(view, view.searchTerm)
    ]);
  } catch (error) {
    if (view === currentView) {
      actionError.textContent = errorMessage(error);
      actionError.hidden = false;
    }
  } finally {
    confirmAction.disabled = cancelAction.disabled = false;
  }
});

refresh.addEventListener('click', async () => {
  const view = currentView;
  if (!view?.reviewer || view.refreshing) return;
  view.refreshing = true;
  ++view.listLoad;
  refresh.disabled = more.disabled = true;
  status.textContent = text('loading');
  try {
    await api(view.endpoint, 'POST');
    if (view === currentView) await loadGroups(view);
  } catch (error) {
    if (view === currentView) status.textContent = errorMessage(error);
  } finally {
    view.refreshing = false;
    if (view === currentView) refresh.disabled = more.disabled = false;
  }
});

more.addEventListener('click', () => {
  const view = currentView;
  if (view?.next != null) loadGroups(view, true);
});
