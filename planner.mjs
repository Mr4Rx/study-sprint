export const DAY = 86400000;
export const iso = ms => new Date(ms).toISOString().slice(0, 10);
export const toTime = day => Date.parse(day + 'T00:00:00Z');
export const localToday = (now = new Date()) =>
  [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-');

export function validDay(day) {
  return typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day)
    && Number.isFinite(toTime(day)) && iso(toTime(day)) === day;
}
export function remaining(task) {
  return Math.max(0, task.minutes - task.done);
}
export function makePlan(tasks, { start, dailyMinutes, sessionMinutes, weekend = true, days = 14, spent = {} }) {
  if (!validDay(start) || ![dailyMinutes, sessionMinutes, days].every(n => Number.isSafeInteger(n) && n > 0) || days > 366) {
    throw new RangeError('Expected a valid start date, positive whole-minute limits, and a horizon of at most 366 days.');
  }
  const queue = tasks.map((task, index) => {
    if (!validDay(task.due) || !Number.isSafeInteger(task.minutes) || task.minutes < 1
        || !Number.isSafeInteger(task.done) || task.done < 0 || task.done > task.minutes) {
      throw new RangeError('Invalid task effort, progress or due date.');
    }
    return { task, index, left: remaining(task) };
  }).sort((a, b) => a.task.due.localeCompare(b.task.due) || a.index - b.index);
  const calendar = [];
  for (let i = 0; i < days; i++) {
    const t = toTime(start) + i * DAY;
    const date = iso(t);
    const weekday = new Date(t).getUTCDay();
    const capacity = !weekend && (weekday === 0 || weekday === 6) ? 0 : dailyMinutes;
    const sessions = [];
    const budget = Math.max(0, capacity - (spent[date] ?? 0));
    let free = budget;
    for (const item of queue) {
      if (item.task.due < date || !item.left) continue;
      while (item.left && free) {
        const minutes = Math.min(item.left, free, sessionMinutes);
        sessions.push({ taskId: item.task.id, title: item.task.title, minutes });
        item.left -= minutes;
        free -= minutes;
      }
      if (!free) break;
    }
    calendar.push({ date, capacity, scheduled: budget - free, sessions });
  }
  const end = calendar.at(-1).date;
  const outstanding = queue.filter(x => x.left).map(x => ({
    taskId: x.task.id, title: x.task.title, due: x.task.due, minutes: x.left,
    reason: x.task.due < start ? 'overdue' : x.task.due > end ? 'horizon' : 'capacity'
  }));
  return { calendar, outstanding };
}
