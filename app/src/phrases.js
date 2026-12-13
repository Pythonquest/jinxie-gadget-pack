// Fill-in-the-blank clips: short recorded pieces each character says in their own voice, so a
// spoken line can carry a live detail ("Two new ones!" + "From Outlook!") without a generic voice.
// Live details that have no clip (message text, sender, error text) go in the speech bubble only.
// A reaction carries the pieces in `then: [clip, ...]`; the window plays them after the main line
// and skips any that aren't on disk. Plain data and logic only, so it can be tested.

// Apps that get a spoken "from <app>" piece. Matched against the app name Windows gives us.
const APPS = [
  { slug: 'outlook', name: 'Outlook', re: /outlook/i },
  { slug: 'teams', name: 'Teams', re: /\bteams\b/i },
  { slug: 'slack', name: 'Slack', re: /\bslack\b/i },
  { slug: 'discord', name: 'Discord', re: /\bdiscord\b/i },
  { slug: 'gmail', name: 'Gmail', re: /\bgmail\b/i },
  { slug: 'calendar', name: 'Calendar', re: /calendar/i },
  { slug: 'mail', name: 'Mail', re: /^(windows )?mail$/i },
  { slug: 'whatsapp', name: 'WhatsApp', re: /whats ?app/i },
  { slug: 'phonelink', name: 'Phone Link', re: /phone ?link|your phone/i },
  { slug: 'zoom', name: 'Zoom', re: /\bzoom\b/i },
];
function appSlug(name) {
  const a = APPS.find((x) => x.re.test(String(name || '').trim()));
  return a ? a.slug : null;
}

const NUM = { 1: 'One', 2: 'Two', 3: 'Three', 4: 'Four', 5: 'Five' };
const countKey = (n) => (n > 5 ? 'many' : String(n));

// What each character says for each piece. {N} or {n} = number word, {App} = app name.
const FILL = {
  jinxie: {
    count: { n: "{N} new ones, pally wally!", many: "A whole heap of 'em, really truly!" },
    waiting: { one: "One thing's waitin' on y'all, neh?", n: "{N} things waitin' on y'all, neh?", many: "A whole heap of things waitin' on y'all!" },
    from: "It's from {App}, neh!",
    buildPassed: "And the build passed, sure as sure!",
    buildFailed: "Oh poopie, the build done failed.",
  },
  bates: {
    count: { n: '{N} new messages.', many: 'Multiple new messages.' },
    waiting: { one: 'One item requires your attention.', n: '{N} items require your attention.', many: 'Several items require your attention.' },
    from: 'Source: {App}.',
    buildPassed: 'The build passed.',
    buildFailed: 'The build failed.',
  },
  hexie: {
    count: { n: "{N} of 'em!", many: 'Golly, a whole pile of \'em!' },
    waiting: { one: "One thing's waitin' on you, boss.", n: "{N} things waitin' on you, boss.", many: "Willikers, a whole stack's waitin' on you, boss." },
    from: "It's {App} knockin'!",
    buildPassed: 'Build passed! Golly!',
    buildFailed: 'Willikers, the build failed.',
  },
  gideon: {
    count: { n: 'Um, {n} new ones.', many: 'Um, a lot of new ones.' },
    waiting: { one: 'Um, one thing needs you.', n: 'Um, {n} things need you.', many: 'Um, quite a few things need you.' },
    from: "It's from {App}.",
    buildPassed: 'The build passed. Phew.',
    buildFailed: 'The build failed. Sorry.',
  },
  neuro: {
    count: { n: '{N} fresh drops, brah!', many: 'A whole stack of drops, dude!' },
    waiting: { one: "One thing's waitin' on you, brah.", n: "{N} things waitin' on you, brah.", many: "A whole playlist's waitin' on you, dude." },
    from: 'Straight outta {App}, dude.',
    buildPassed: "Build passed, let's gooo!",
    buildFailed: 'Build wiped out, brah.',
  },
};

// Clip names (all lower case): <id>_count_<2..5|many>, <id>_waiting_<1..5|many>, <id>_from_<app>,
// <id>_buildpassed, <id>_buildfailed.
const countClip = (id, n) => (n >= 2 && FILL[id] ? `${id}_count_${countKey(n)}` : null);
const waitingClip = (id, n) => (n >= 1 && FILL[id] ? `${id}_waiting_${countKey(n)}` : null);
function fromClip(id, app) { const s = appSlug(app); return s && FILL[id] ? `${id}_from_${s}` : null; }

// Did a finished job or error mention a build or test run? Only clear statements count.
const PASSED = /\b(build|tests?|test suite|checks?|ci)\b[^.!?\n]{0,40}\b(pass(ed|es|ing)?|succeed(ed|s)?|green|all good)\b|\ball (\d+ )?tests? pass/i;
const FAILED = /\b(build|tests?|test suite|checks?|ci)\b[^.!?\n]{0,40}\b(fail(ed|s|ing|ure)?|broke|broken|red)\b|\b(build|compil(e|ation)) error/i;
function buildClip(id, text) {
  const t = String(text || '');
  if (!FILL[id] || !t) return null;
  if (FAILED.test(t)) return `${id}_buildfailed`;
  if (PASSED.test(t)) return `${id}_buildpassed`;
  return null;
}

// Spoken pieces for a batch of other-app notifications: "<count>" when several, "<from app>" when all
// came from one app we have a clip for.
function notificationTail(id, apps = []) {
  const list = apps.filter(Boolean);
  const out = [];
  if (list.length >= 2) out.push(countClip(id, list.length));
  const one = [...new Set(list)];
  if (one.length === 1) out.push(fromClip(id, one[0]));
  return out.filter(Boolean);
}

const fillNum = (s, n) => s.replace('{N}', NUM[n]).replace('{n}', NUM[n].toLowerCase());

// Every fill-in clip with its text, for recording (voice/fill-lines.tsv).
function fillLines() {
  const out = [];
  for (const [id, t] of Object.entries(FILL)) {
    for (let n = 2; n <= 5; n++) out.push([`${id}_count_${n}`, id, fillNum(t.count.n, n)]);
    out.push([`${id}_count_many`, id, t.count.many]);
    out.push([`${id}_waiting_1`, id, t.waiting.one]);
    for (let n = 2; n <= 5; n++) out.push([`${id}_waiting_${n}`, id, fillNum(t.waiting.n, n)]);
    out.push([`${id}_waiting_many`, id, t.waiting.many]);
    for (const a of APPS) out.push([`${id}_from_${a.slug}`, id, t.from.replace('{App}', a.name)]);
    out.push([`${id}_buildpassed`, id, t.buildPassed]);
    out.push([`${id}_buildfailed`, id, t.buildFailed]);
  }
  return out;
}

module.exports = { APPS, FILL, appSlug, countClip, waitingClip, fromClip, buildClip, notificationTail, fillLines };
