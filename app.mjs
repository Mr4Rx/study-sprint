import { DAY, iso, localToday, makePlan, remaining, toTime, validDay } from './planner.mjs';

const key = 'study-sprint-v1';
const $ = selector => document.querySelector(selector);
const el = (tag, text = '', name = '') => {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (name) node.className = name;
  return node;
};
const initial = () => ({ tasks: [], logs: [], preferences: { dailyMinutes: 90, sessionMinutes: 30, days: 14, weekend: true } });
const status = message => {
  $('#notice').textContent = message;
  $('#notice').hidden = !message;
};
const integer = (n, min, max) => Number.isSafeInteger(n) && n >= min && n <= max;
const validId = id => typeof id === 'string' && /^[\w-]{1,100}$/.test(id);
function validState(value) {
  const p = value?.preferences;
  return Array.isArray(value?.tasks) && Array.isArray(value?.logs)
    && p && integer(p.dailyMinutes, 15, 720) && integer(p.sessionMinutes, 10, 180)
    && [7, 14, 30].includes(p.days) && typeof p.weekend === 'boolean'
    && new Set(value.tasks.map(t => t?.id)).size === value.tasks.length
    && value.tasks.every(t => t && validId(t.id) && typeof t.title === 'string' && t.title.trim()
      && t.title.length <= 100 && validDay(t.due) && integer(t.minutes, 5, 30000) && integer(t.done, 0, t.minutes))
    && value.logs.every(x => x && validDay(x.date) && integer(x.minutes, 1, 30000));
}

let state = initial(), editId = null;
try {
  const raw = localStorage.getItem(key);
  if (raw) {
    const loaded = JSON.parse(raw);
    if (!validState(loaded)) throw new Error('Invalid saved workspace');
    state = loaded;
  }
} catch {
  status('Saved data couldn’t be read. This workspace is empty; adding work may replace the old data.');
}
function save() {
  try {
    localStorage.setItem(key, JSON.stringify(state));
    status('');
  } catch {
    status('Browser storage is unavailable. Your changes won’t survive a refresh.');
  }
  render();
}

const form = $('#task-form');
const settings = $('#settings');
const control = (f, name) => f.elements.namedItem(name);
const minText = minutes => new Intl.NumberFormat().format(minutes) + ' min';
const dayText = new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
function attrAction(label, fn, style = 'outline') {
  const button = el('button', label, style);
  button.type = 'button';
  button.addEventListener('click', fn);
  return button;
}
function endEdit() {
  form.reset();
  control(form, 'due').value = localToday();
  editId = null;
  $('#save-task').textContent = 'Add task';
  $('#cancel-edit').hidden = true;
}
function startEdit(task) {
  editId = task.id;
  for (const name of ['title', 'due', 'minutes']) control(form, name).value = task[name];
  control(form, 'minutes').min = String(Math.max(5, task.done));
  $('#save-task').textContent = 'Save changes';
  $('#cancel-edit').hidden = false;
  control(form, 'title').focus();
}
function resetForm() {
  endEdit();
  control(form, 'minutes').min = '5';
}
$('#cancel-edit').addEventListener('click', resetForm);
form.addEventListener('submit', event => {
  event.preventDefault();
  const data = new FormData(form);
  const title = data.get('title').trim();
  const due = data.get('due');
  const minutes = Number(data.get('minutes'));
  const existing = state.tasks.find(task => task.id === editId);
  if (!title || !validDay(due) || !integer(minutes, Math.max(5, existing?.done ?? 0), 30000)) {
    status('Enter a title, a valid date, and effort at least equal to recorded progress.');
    return;
  }
  if (existing) Object.assign(existing, { title, due, minutes });
  else state.tasks.push({ title, due, minutes, done: 0, id: 'task-' + Date.now() + '-' + Math.random().toString(36).slice(2) });
  resetForm();
  save();
});
settings.addEventListener('submit', event => {
  event.preventDefault();
  const d = new FormData(settings);
  state.preferences = { dailyMinutes: Number(d.get('dailyMinutes')), sessionMinutes: Number(d.get('sessionMinutes')),
    days: Number(d.get('days')), weekend: d.has('weekend') };
  save();
});
function syncSettings() {
  for (const name of ['dailyMinutes', 'sessionMinutes', 'days']) control(settings, name).value = state.preferences[name];
  control(settings, 'weekend').checked = state.preferences.weekend;
}
$('#demo').addEventListener('click', () => {
  if (state.tasks.length && !confirm('Replace this workspace and its recorded progress with fictional example tasks?')) return;
  const start = toTime(localToday());
  state = initial();
  state.tasks = [
    { title: 'Review graph algorithms', offset: 1, minutes: 110 },
    { title: 'Write the research outline', offset: 2, minutes: 110 },
    { title: 'Practice linear algebra problems', offset: 2, minutes: 100 },
    { title: 'Draft a lab reflection', offset: 5, minutes: 115 }
  ].map(({ offset, ...task }, i) => ({ ...task, id: 'demo-' + i, done: 0, due: iso(start + offset * DAY) }));
  resetForm();
  syncSettings();
  save();
});
function render() {
  const start = localToday();
  const spent = {};
  for (const entry of state.logs) spent[entry.date] = (spent[entry.date] ?? 0) + entry.minutes;
  const { calendar, outstanding } = makePlan(state.tasks, { start, ...state.preferences, spent });
  $('#planned').textContent = minText(calendar.reduce((a, b) => a + b.scheduled, 0));
  $('#outside').textContent = minText(outstanding.reduce((a, b) => a + b.minutes, 0));
  $('#completed').textContent = minText(state.logs.reduce((a, b) => a + b.minutes, 0));
  const tasks = $('#tasks');
  tasks.replaceChildren();
  for (const task of [...state.tasks].sort((a, b) => a.due.localeCompare(b.due))) {
    const li = el('li');
    const actions = el('div', '', 'task-controls');
    const edit = attrAction('Edit', () => startEdit(task), 'subtle');
    edit.setAttribute('aria-label', 'Edit ' + task.title);
    const remove = attrAction('Remove', () => {
      if (!confirm('Remove ' + task.title + ' from this plan?')) return;
      state.tasks = state.tasks.filter(x => x.id !== task.id);
      if (editId === task.id) resetForm();
      save();
    }, 'subtle');
    remove.setAttribute('aria-label', 'Remove ' + task.title);
    actions.append(edit, remove);
    li.append(el('span', task.title, 'task-name'),
      el('small', 'Due ' + dayText.format(toTime(task.due)) + ' • ' + minText(remaining(task)) + ' left'), actions);
    tasks.append(li);
  }
  const warnings = $('#warnings');
  warnings.replaceChildren();
  if (outstanding.length) {
    const box = el('div', '', 'warning'), list = el('ul');
    const reason = { overdue: 'Past deadline', horizon: 'Beyond the planning window', capacity: 'Not enough time before deadline' };
    for (const x of outstanding) list.append(el('li', x.title + ' · ' + minText(x.minutes) + ' · ' + reason[x.reason]));
    box.append(el('h3', 'Needs attention'), list);
    warnings.append(box);
  }
  const schedule = $('#calendar');
  schedule.replaceChildren();
  for (const day of calendar.filter(x => x.scheduled)) {
    const card = el('article', '', 'day'), header = el('div', '', 'day-header'), list = el('ul');
    header.append(el('h3', day.date === start ? 'Today' : dayText.format(toTime(day.date))),
      el('small', minText(day.scheduled) + ' planned'));
    for (const row of day.sessions) {
      const item = el('li');
      item.append(el('span', row.title + ' · ' + minText(row.minutes)));
      if (day.date === start) {
        const done = attrAction('Done', () => {
          const task = state.tasks.find(x => x.id === row.taskId);
          if (!task || localToday() !== start || remaining(task) < row.minutes) { render(); return; }
          task.done += row.minutes;
          state.logs.push({ date: start, minutes: row.minutes });
          save();
          schedule.querySelector('button')?.focus();
        });
        done.setAttribute('aria-label', 'Mark ' + row.title + ', ' + minText(row.minutes) + ', done');
        item.append(done);
      }
      list.append(item);
    }
    card.append(header, list);
    schedule.append(card);
  }
  if (!schedule.children.length) {
    schedule.append(el('p', state.tasks.length ? 'No further sessions fit this plan. Check your time limits or deadlines.' :
      'Add a task or load the example semester to see a plan.', 'empty'));
  }
}
resetForm();
syncSettings();
render();
document.addEventListener('visibilitychange', () => { if (!document.hidden) render(); });

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {
    // A storage/network policy may block offline caching; the online app still works.
  });
}
