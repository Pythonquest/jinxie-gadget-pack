// The Bee sync alarm: notices when the hourly Bee capture task stops running or keeps failing to save.
//   stopped - no new run report for `hours`. A sleeping PC runs nothing, so the sync first gets
//             GRACE of awake time (after the Pack starts or the PC wakes) to turn up.
//   failing - FAILS runs in a row that saved nothing because of a problem, or one such run
//             when nothing has been covered for a day (it was failing while the Pack was closed).
// It speaks once, then once a day while the trouble lasts. Its state is saved, so a restart doesn't
// repeat it or lose count. Plain logic only (no Electron, no files), so it can be tested.

const MIN = 60e3, HOUR = 60 * MIN, DAY = 24 * HOUR;
const GRACE = 90 * MIN;      // the sync runs hourly: enough time for the next run to finish
const FAILS = 3;
const STUCK = 90 * MIN;      // a run only moves coverageThrough up to now when everything was saved
const GAP = 5 * MIN;         // checks come every few seconds; a longer gap means the PC slept
const REMIND = DAY;

const BEE_ALARMS = {
  '3h': 'After 3 hours without a run', '6h': 'After 6 hours without a run',
  '12h': 'After 12 hours without a run', '24h': 'After a day without a run', off: 'Never',
};
const alarmHours = (v) => parseInt(v, 10) || 0; // 'off' = 0

const errorsOf = (rep) => (rep && Array.isArray(rep.errors) ? rep.errors : []);
const time = (v) => Date.parse(String(v || '')) || 0;

// Did this run save nothing because of a problem? A run with nothing new to save is fine.
function runFailed(rep) {
  if (Number(rep.createdVerified) > 0) return false;
  if (errorsOf(rep).length) return true;
  const at = time(rep.checkedAt), through = time(rep.coverageThrough);
  return !!at && !!through && at - through > STUCK;
}

const when = (t) => new Date(t).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
function howLong(ms) {
  const h = Math.floor(ms / HOUR);
  if (h >= 48) return `${Math.floor(h / 24)} days`;
  return `${h} hour${h === 1 ? '' : 's'}`;
}

class BeeAlarm {
  // state = { dir, run, runAt, fails, goodAt, alarm: '' | kind, alarmAt }
  constructor(state = {}, { hours = 3, now = Date.now() } = {}) {
    this.state = { run: '', runAt: 0, fails: 0, goodAt: 0, alarm: '', alarmAt: 0, ...state };
    this.hours = hours;
    this.awakeSince = this.lastLook = now;
  }

  // A run report was read (the same one twice is fine). fileTime = when the report was written.
  run(rep, fileTime = 0, now = Date.now()) {
    const s = this.state, id = String(rep.checkedAt || '');
    if (!id || id === s.run) return { recovered: false };
    s.run = id;
    const at = time(id);
    s.runAt = Math.min(now, Math.max(at <= now ? at : 0, fileTime || 0)) || now;
    const was = s.alarm;
    if (runFailed(rep)) {
      s.fails += 1;
      s.goodAt = time(rep.coverageThrough) || s.goodAt;
      if (was === 'beeSyncStopped') { s.alarm = ''; s.alarmAt = 0; } // it runs again, but isn't well yet
      return { recovered: false };
    }
    s.fails = 0; s.goodAt = s.runAt; s.alarm = ''; s.alarmAt = 0;
    return { recovered: !!was };
  }

  // What to sound the alarm about now: { kind, text } or null.
  due(now = Date.now()) {
    if (now - this.lastLook > GAP || now < this.lastLook) this.awakeSince = now;
    this.lastLook = now;
    const s = this.state;
    if (!this.hours || !s.runAt) return null;
    const good = s.goodAt ? ` Last good run: ${when(s.goodAt)}.` : '';
    let ev = null;
    if (now - s.runAt >= this.hours * HOUR) {
      if (now - this.awakeSince >= GRACE) {
        ev = { kind: 'beeSyncStopped', text: `The Bee sync hasn't run for ${howLong(now - s.runAt)}. Last run: ${when(s.runAt)}. Check that Codex is open.` };
      }
    } else if (s.fails >= FAILS) {
      ev = { kind: 'beeSyncFailing', text: `The Bee sync failed to save ${s.fails} runs in a row.${good}` };
    } else if (s.fails && s.goodAt && s.runAt - s.goodAt >= DAY) {
      ev = { kind: 'beeSyncFailing', text: `The Bee sync is running but not saving.${good}` };
    }
    if (!ev || (s.alarm === ev.kind && now - s.alarmAt < REMIND)) return null;
    return ev;
  }

  raised(ev, now = Date.now()) { this.state.alarm = ev.kind; this.state.alarmAt = now; }
}

module.exports = { BeeAlarm, runFailed, errorsOf, alarmHours, BEE_ALARMS };
