const theme = document.getElementById('theme');
theme.addEventListener('click', () => {
  const light = document.body.classList.toggle('light');
  theme.querySelector('use').setAttribute('href', light ? '#moon' : '#sun');
  theme.title = light ? '切换到深色背景' : '切换到浅色背景';
  theme.setAttribute('aria-label', theme.title);
});

const favorite = document.getElementById('favorite');
favorite.addEventListener('click', () => {
  const saved = favorite.getAttribute('aria-pressed') !== 'true';
  favorite.setAttribute('aria-pressed', String(saved));
  favorite.title = saved ? '取消收藏' : '收藏服务器';
});

const dialog = document.getElementById('server-dialog');
document.getElementById('details').addEventListener('click', () => dialog.showModal());
document.getElementById('close-dialog').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', event => {
  if (event.target !== dialog) return;
  const box = dialog.getBoundingClientRect();
  if (event.clientX < box.left || event.clientX > box.right ||
      event.clientY < box.top || event.clientY > box.bottom) dialog.close();
});

const help = document.getElementById('help-toggle');
const guide = document.getElementById('guide');
function showGuide(open) {
  guide.hidden = !open;
  help.setAttribute('aria-expanded', String(open));
}

help.addEventListener('click', () => showGuide(guide.hidden));
document.getElementById('dismiss').addEventListener('click', () => {
  showGuide(false);
  help.focus();
});
document.addEventListener('click', event => {
  if (!guide.hidden && !guide.contains(event.target) && !help.contains(event.target)) showGuide(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !guide.hidden) {
    showGuide(false);
    help.focus();
  }
});

const form = document.getElementById('settings');
const serverName = form.elements.namedItem('name');
const feedback = document.getElementById('feedback');
function updatePreview(message) {
  const values = new FormData(form);
  for (const element of document.querySelectorAll('[data-server]')) {
    element.textContent = values.get(element.dataset.server).trim();
  }
  feedback.textContent = message;
}

form.addEventListener('input', () => {
  serverName.setCustomValidity('');
  feedback.textContent = '';
});
form.addEventListener('submit', event => {
  event.preventDefault();
  if (serverName.value.trim().length < 2) {
    serverName.setCustomValidity('请至少输入两个字符');
    serverName.reportValidity();
    return;
  }
  updatePreview('已保存');
});
form.addEventListener('reset', () => {
  serverName.setCustomValidity('');
  requestAnimationFrame(() => updatePreview('已重置'));
});

// Reuse the live controls so the comparison follows their type, spacing and labels.
const samples = [
  form.querySelector('.primary'), document.getElementById('details'),
  favorite, form.querySelector('.entry')
];
const stateRows = document.querySelector('#states tbody');
for (const [state, label] of Object.entries({
  default: '默认', hover: '悬停', active: '按下', focus: '聚焦', disabled: '禁用'
})) {
  const row = stateRows.insertRow();
  row.dataset.state = state;
  const heading = document.createElement('th');
  heading.scope = 'row';
  heading.textContent = label;
  row.append(heading);
  for (const sample of samples) {
    const control = sample.cloneNode(true);
    control.removeAttribute('id');
    control.inert = true;
    const input = control.querySelector('input') ?? control;
    input.disabled = state === 'disabled';
    row.insertCell().append(control);
  }
}

const modes = document.querySelectorAll('.heading button');
for (const mode of modes) {
  mode.addEventListener('click', () => {
    for (const button of modes) {
      button.setAttribute('aria-pressed', String(mode === button));
      document.getElementById(button.getAttribute('aria-controls')).hidden = button !== mode;
    }
  });
}
