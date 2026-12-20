import test from 'node:test';
import assert from 'node:assert/strict';
import { localToday, makePlan, validDay } from '../planner.mjs';

const t = (id, due, minutes, done = 0) => ({ id, title: id, due, minutes, done });
const prefs = { start: '2027-01-08', dailyMinutes: 60, sessionMinutes: 25, days: 3 };
test('schedules deadlines first including the deadline date; caps each block', () => {
  const p = makePlan([t('later', '2027-01-10', 50), t('soon', '2027-01-08', 60)], prefs);
  assert.deepEqual(p.calendar[0].sessions.map(x => [x.taskId, x.minutes]), [['soon', 25], ['soon', 25], ['soon', 10]]);
  assert.equal(p.calendar[1].scheduled, 50);
  assert.deepEqual(p.outstanding, []);
});
test('skips weekends when requested and warns about work with unmet deadline', () => {
  const p = makePlan([t('x', '2027-01-10', 95)], { ...prefs, weekend: false });
  assert.deepEqual(p.calendar.map(x => x.capacity), [60, 0, 0]);
  assert.deepEqual(p.outstanding.map(x => [x.reason, x.minutes]), [['capacity', 35]]);
});
test('honors both recorded task progress and already-used day capacity', () => {
  const tasks = [t('x', '2027-01-08', 80, 40)];
  const p = makePlan(tasks, { ...prefs, spent: { '2027-01-08': 40 } });
  assert.equal(p.calendar[0].scheduled, 20);
  assert.equal(p.outstanding[0].minutes, 20);
  assert.equal(tasks[0].done, 40);
});
test('distinguishes passed deadlines, capacity and a deadline outside the horizon', () => {
  const p = makePlan([t('old', '2027-01-07', 30), t('now', '2027-01-08', 100),
    t('future', '2027-02-10', 200), t('finished', '2027-01-08', 15, 15)], prefs);
  assert.deepEqual(p.outstanding.map(x => [x.taskId, x.reason, x.minutes]),
    [['old', 'overdue', 30], ['now', 'capacity', 40], ['future', 'horizon', 80]]);
});
test('retains input order for ties', () => {
  const p = makePlan([t('z', '2027-01-08', 15), t('a', '2027-01-08', 15)], prefs);
  assert.deepEqual(p.calendar[0].sessions.map(x => x.taskId), ['z', 'a']);
});
test('validates date boundaries and local dates', () => {
  assert.equal(validDay('2027-02-29'), false);
  assert.equal(validDay('2028-02-29'), true);
  assert.equal(localToday(new Date(2027, 0, 8, 23)), '2027-01-08');
  assert.throws(() => makePlan([], { ...prefs, dailyMinutes: -1 }), RangeError);
  assert.throws(() => makePlan([t('x', '2027-01-08', 20, 21)], prefs), RangeError);
});
