// Pack Shack Options: draws a tab per settings category from the state the main process sends
// (src/options.js), and sends each change straight back. Nothing is kept here: after every change,
// from this window or from the tray menu, the main process sends the new state and the tabs redraw.
const api = window.packOptions;
const $ = (sel, el = document) => el.querySelector(sel);
const tabsEl = $('#tabs');
const panelsEl = $('#panels');
let state = null;
let current = 'voice';

const ICONS = {
  voice: '<path d="M12 3a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3z"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/>',
  pack: '<circle cx="12" cy="7.5" r="3"/><circle cx="5" cy="10" r="2.2"/><circle cx="19" cy="10" r="2.2"/><path d="M6.5 20a5.5 5.5 0 0 1 11 0M1.5 18.5a3.6 3.6 0 0 1 5-3.2M22.5 18.5a3.6 3.6 0 0 0-5-3.2"/>',
  roles: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9h4M7 13h4M7 17h4M14.5 9h2.5M14.5 13h2.5M14.5 17h2.5"/>',
  watch: '<path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  notifications: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.8 2H4.2z"/><path d="M10 21h4"/>',
  bee: '<ellipse cx="12" cy="13.5" rx="4.5" ry="6"/><path d="M7.8 11.5h8.4M7.6 15h8.8M10 7.8 7.5 3.5M14 7.8l2.5-4.3M7.5 11 3 8.5M16.5 11 21 8.5"/>',
  gadgets: '<path d="M4 3.5h16v13h-2v4H6v-4H4z"/><rect x="7" y="6" width="10" height="6.5" rx="1"/><path d="M9.5 9.2h1.6M10.3 8.4v1.6M14.2 9.2h.01"/>',
  system: '<path d="M8 4 3 12l5 8M16 4l5 8-5 8M13.5 6l-3 12"/>',
};

// ---------- little builders ----------
function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k.startsWith('--')) el.style.setProperty(k, v);
    else if (k in el && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  return el;
}
const val = (key) => state.values[key];
const member = (id) => state.cast.find((c) => c.id === id) || state.cast[0];
let flashTimer = null;
function flash(text = 'Saved') {
  const s = $('#status'); s.textContent = `✓ ${text}`; s.classList.add('show');
  clearTimeout(flashTimer); flashTimer = setTimeout(() => s.classList.remove('show'), 1400);
}
function set(key, value) { api.set(key, value); flash(); }
function act(name, text) { api.action(name); if (text) flash(text); }

function group(title, ...kids) { return h('section', { class: 'group' }, h('h2', { text: title }), ...kids); }
function hint(text) { return text ? h('div', { class: 'hint', text }) : null; }
function check(key, label, help, { disabled = false, invert = false } = {}) {
  const on = invert ? !val(key) : !!val(key);
  return h('div', {},
    h('label', { class: 'chk' + (disabled ? ' disabled' : '') },
      h('input', { type: 'checkbox', checked: on, disabled, onchange: (e) => set(key, invert ? !e.target.checked : e.target.checked) }),
      h('span', { class: 'box' }), h('span', { class: 'text', text: label })),
    hint(help));
}
function radios(key, list, help = {}) {
  const name = `r-${key}`;
  return h('div', { class: 'radios', role: 'radiogroup' }, list.map((c) => h('div', {},
    h('label', { class: 'rad' },
      h('input', { type: 'radio', name, value: c.value, checked: val(key) === c.value, onchange: () => set(key, c.value) }),
      h('span', { class: 'dot' }), h('span', { class: 'text', text: c.label })),
    hint(help[c.value]))));
}
function select(key, list, { faces = false, label = key } = {}) {
  const sel = h('select', { 'aria-label': label, 'data-key': key, onchange: (e) => set(key, e.target.value) },
    list.map((c) => h('option', { value: c.value, selected: val(key) === c.value, text: c.label })));
  if (!faces) return h('div', { class: 'sel' }, sel);
  const m = member(val(key));
  return h('div', { class: 'sel', '--who': m.color }, m.face ? h('img', { src: m.face, alt: '' }) : null, sel);
}
function field(label, small, control) {
  const sel = control.querySelector && control.querySelector('select');
  if (sel) sel.setAttribute('aria-label', label);
  return h('div', { class: 'field' }, h('div', { class: 'lbl' }, label, small ? h('small', { text: small }) : null), control);
}
function button(label, action, { primary = false, disabled = false, done } = {}) {
  return h('button', { class: 'btn' + (primary ? ' primary' : ''), type: 'button', disabled, text: label, onclick: () => act(action, done) });
}
const castChoices = (owner) => state.cast.map((c) => ({ value: c.id, label: c.name + (owner === c.id ? '  (default)' : '') }));

// ---------- the tabs ----------
const PANELS = {
  voice: () => [
    group('Voice',
      radios('speech', state.choices.speech, {
        always: 'Every notification and event is spoken.',
        critical: 'Only what needs you now (questions, permissions, errors, phishing, urgent notifications). Everything else still shows, silently.',
        never: 'The Pack still shows everything, with speech bubbles, but makes no sound.',
      })),
    group('Quiet hours',
      field('Nobody speaks out loud', 'The Pack still shows up and the queues still fill.', select('quietHours', state.choices.quietHours))),
    group('Start-up intro',
      radios('splash', state.choices.splash),
      h('div', { class: 'row' }, button('Play the intro now', 'playIntro', { disabled: state.playing }))),
    group('Story intro',
      field('Meet Robotown and the Gadget Pack', 'The cut scene from the first time you opened Pack Shack. About a minute and a half; Esc skips it.',
        button('Play the story intro', 'playStory', { disabled: state.playing }))),
  ],

  pack: () => [
    group('Display',
      h('div', { class: 'cards', role: 'radiogroup' }, state.choices.display.map((c) => {
        const pic = { cameo: ['g', 'ghost', 'lead'], pack: ['g', 'g', 'g', 'g', 'lead'], lead: ['lead'] }[c.value] || ['lead'];
        return h('label', { class: 'card' },
          h('input', { type: 'radio', name: 'display', checked: val('display') === c.value, onchange: () => set('display', c.value) }),
          h('div', { class: 'pic' }, pic.map((k) => h('i', { class: k }))),
          h('div', { text: c.label }));
      }))),
    group('Lead character',
      h('div', { class: 'tiles', role: 'radiogroup' }, state.cast.map((c) => h('label', { class: 'tile', '--who': c.color },
        h('input', { type: 'radio', name: 'lead', checked: val('lead') === c.id, onchange: () => set('lead', c.id) }),
        val('lead') === c.id ? h('span', { class: 'badge', text: '★ lead' }) : null,
        c.face ? h('img', { src: c.face, alt: '' }) : null,
        h('span', { class: 'nm', text: c.name }), h('span', { class: 'rl', text: c.role })))),
      hint('The new lead makes an entrance and says their greeting.')),
    group('Show members',
      h('div', { class: 'tiles' }, state.cast.map((c) => {
        const isLead = val('lead') === c.id;
        const on = !!val(`shown.${c.id}`);
        return h('label', { class: 'tile' + (isLead ? ' disabled' : '') + (on ? '' : ' off'), '--who': c.color },
          h('input', { type: 'checkbox', checked: on, disabled: isLead, onchange: (e) => set(`shown.${c.id}`, e.target.checked) }),
          h('span', { class: 'badge', text: isLead ? 'lead' : on ? 'shown' : 'hidden' }),
          c.face ? h('img', { src: c.face, alt: '' }) : null,
          h('span', { class: 'nm', text: c.name }), h('span', { class: 'rl', text: c.role }));
      })),
      hint('A hidden member’s jobs go to the lead. The lead is always shown.')),
    group('Teamwork',
      check('handoffs', 'Hand-offs between members', 'Whoever has the news hands it to the right member.'),
      check('banter', 'Banter after finished jobs')),
  ],

  roles: () => [
    group('Who speaks for what',
      state.leadOnly ? h('div', { class: 'note-line warn', text: `Lead only display is on, so ${state.leadOnly} speaks for everything for now.` }) : null,
      state.groups.map((g) => field(g.label, null, select(`roles.${g.id}`, castChoices(g.owner), { faces: true })))),
  ],

  watch: () => {
    const f = state.focus;
    return [
      group('The Pack on watch',
        check('watchOn', 'Keep watch', 'Sorts what can wait into queues and debriefs. Your Voice setting still decides what is spoken.'),
        field('Who’s on watch', null, select('watcher', castChoices(null), { faces: true })),
        field('Debriefs', 'Between 8 AM and 9 PM, plus after you’ve been away 10 minutes or more.', select('debriefEvery', state.choices.debriefEvery)),
        h('div', { class: 'row' }, button('Debrief now', 'debriefNow', { disabled: state.playing }))),
      group('What the watch does',
        check('doneCanWait', 'Finished Claude jobs can wait for the debrief'),
        check('calmFriend', 'Bates steps in when things get rough'),
        check('winsAtSignOff', 'Neuro reads back the day’s wins when you lock up after 5 PM')),
      group('Focus mission',
        f.active
          ? h('div', { class: 'row' }, h('span', { class: 'pill on', text: `Mission on: ${f.minutesLeft} min left` }), button('End the mission now', 'endMission'))
          : h('div', { class: 'row' }, state.focusLengths.map((m) => button(`${m} minutes`, `focus${m}`, { done: 'Mission started' }))),
        hint('Hexie starts the clock; only what needs you now gets through until it ends.')),
    ];
  },

  notifications: () => [
    group('Claude',
      check('claudeAppToasts', 'React to Claude app alerts', 'Pop-ups from the Claude desktop app.'),
      check('toolErrors', 'React to tool errors', 'Claude Code tools that fail. Always on while the Pack keeps watch.')),
    group('Other apps',
      check('appNotifications', 'React to app notifications'),
      check('notificationText', 'Show what notifications say', 'Off: only the app’s name is shown.'),
      check('spamWarnings', 'Warn about marketing and phishing'),
      state.windows ? check('bannersHidden', 'Hide other apps’ pop-up banners', 'Asks first and backs up your settings. Notifications still collect in the notification center.') : null,
      h('div', { class: 'row' }, button('Clear notification links', 'clearLinks', { done: 'Links cleared' }))),
    group('Windows and briefings',
      check('systemEvents', 'React to Windows events', 'Sleep and wake, battery, screens, network.'),
      check('dailyBriefing', 'Daily briefing from Bates', 'Once a morning, while Keep watch is off (the debriefs take over when it’s on).')),
  ],

  bee: () => {
    const b = state.bee;
    return [
      group('Bee AI sync',
        h('div', { class: 'row' }, h('span', { class: 'pill ' + (b.enabled ? 'on' : 'off'), text: b.enabled ? 'On' : 'Off' }), h('span', { text: b.status })),
        radios('beeSyncMode', state.choices.beeSyncMode),
        h('div', { class: 'row' }, button('Look for Bee AI again', 'beeLookAgain', { done: 'Looking' }))),
      group('Reporting',
        field('Who reports the Bee sync', null, select('roles.bee', castChoices('neuro'), { faces: true })),
        b.leadStandsIn ? h('div', { class: 'note-line warn', text: `Lead only display is on, so ${b.leadStandsIn} reports for now.` }) : null,
        check('beeTellEmpty', 'Also tell me when a run finds nothing new'),
        field('Sound the alarm', 'Also when three runs in a row fail to save. Works while Pack Shack is open.', select('beeAlarm', state.choices.beeAlarm))),
      group('Outputs folder',
        h('div', { class: 'note-line path', text: b.watching }),
        h('div', { class: 'row' }, button('Choose the outputs folder…', 'beeChooseDir'), button('Open the folder', 'beeOpenDir', { disabled: !b.canOpen }))),
    ];
  },

  gadgets: () => [
    group('Game sound',
      check('games.music', 'Music'), check('games.voices', 'Voices'), check('games.sfx', 'Sound effects'),
      h('div', { class: 'vol' }, h('span', { text: 'Volume' }),
        h('input', { type: 'range', min: '0', max: '100', step: '5', value: String(Math.round(val('games.volume') * 100)),
          oninput: (e) => { e.target.nextSibling.value = `${e.target.value}%`; },
          onchange: (e) => set('games.volume', Number(e.target.value) / 100) }),
        h('output', { text: `${Math.round(val('games.volume') * 100)}%` })),
      hint('Notifications wait quietly while you play, and you get a sum-up after.'),
      h('div', { class: 'row' }, button('Open the game room', 'openGames'))),
    group('Quick-start ring',
      check('ringPinned', 'Keep the ring open (pin)'),
      check('ringHotkey', `Open it with ${state.hotkey}`),
      h('div', { class: 'row' }, button('Open the ring now', 'openRing', { disabled: state.playing }))),
  ],

  system: () => [
    group('Claude Code',
      check('claudeConnected', 'Connected to Claude Code', 'Adds hooks to Claude Code’s settings (a backup is kept) so the Pack hears questions, finished jobs and errors.'),
      check('desktopAnswers', 'Answer permission requests from the desktop', `${member(val('roles.permission')).name}’s card gets Allow and Deny buttons. You can still answer in Claude Code; the first answer counts.`,
        { disabled: !val('claudeConnected') })),
    group('Windows',
      check('startWithWindows', 'Start with Windows'),
      h('div', { class: 'row' }, button('Reset position', 'resetPosition', { done: 'Back in the corner' }), button('Say hi', 'sayHi'))),
    group('The Pack’s log',
      h('div', { class: 'row' }, button('Open the log folder', 'openLog'))),
  ],
};

// ---------- drawing ----------
function drawTabs() {
  tabsEl.textContent = '';
  for (const t of state.tabs) {
    const b = h('button', { class: 'tab', role: 'tab', id: `tab-${t.id}`, 'aria-controls': `panel-${t.id}`, 'aria-selected': String(t.id === current),
      tabindex: t.id === current ? '0' : '-1', '--c': t.color, onclick: () => show(t.id) });
    b.innerHTML = `<svg viewBox="0 0 24 24">${ICONS[t.id] || ''}</svg>`;
    b.append(h('span', { text: t.label }));
    tabsEl.append(b);
  }
}
function drawPanels() {
  const keepScroll = panelsEl.scrollTop;
  const focusKey = document.activeElement && document.activeElement.closest('.panel') ? document.activeElement.getAttribute('data-key') : null;
  panelsEl.textContent = '';
  for (const t of state.tabs) {
    panelsEl.append(h('div', { class: 'panel' + (t.id === current ? ' on' : ''), id: `panel-${t.id}`, role: 'tabpanel', 'aria-labelledby': `tab-${t.id}`, '--c': t.color },
      h('h1', { text: t.label }), ...PANELS[t.id]()));
  }
  panelsEl.scrollTop = keepScroll;
  if (focusKey) { const el = panelsEl.querySelector(`.panel.on [data-key="${focusKey}"]`); if (el) el.focus(); }
}
function show(id) {
  if (!state.tabs.some((t) => t.id === id)) return;
  current = id;
  for (const b of tabsEl.children) { const on = b.id === `tab-${id}`; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; }
  for (const p of panelsEl.children) { p.style.animation = ''; p.classList.toggle('on', p.id === `panel-${id}`); }
  panelsEl.scrollTop = 0;
}
let lastJson = '';
function render(s) {
  if (!s) return;
  const json = JSON.stringify(s);
  if (json === lastJson) return; // nothing changed: leave an open drop-down alone
  lastJson = json;
  // the panels redraw a moment after a change, so keep animations for the first draw and tab switches only
  const first = !state;
  state = s;
  if (first) drawTabs();
  drawPanels();
  if (!first) for (const p of panelsEl.children) p.style.animation = 'none';
  $('#ver').textContent = s.version ? `v${s.version}` : '';
}

// up/down arrows move between tabs
tabsEl.addEventListener('keydown', (e) => {
  if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;
  e.preventDefault();
  const ids = state.tabs.map((t) => t.id);
  let i = ids.indexOf(current);
  i = e.key === 'Home' ? 0 : e.key === 'End' ? ids.length - 1 : (i + (e.key === 'ArrowDown' ? 1 : -1) + ids.length) % ids.length;
  show(ids[i]); $(`#tab-${ids[i]}`).focus();
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') api.window('close'); });
$('#close').addEventListener('click', () => api.window('close'));
$('#done').addEventListener('click', () => api.window('close'));
$('#min').addEventListener('click', () => api.window('minimize'));

api.onState(render);
api.onTab((id) => show(id));
api.state().then((s) => { render(s); const want = new URLSearchParams(location.search).get('tab'); if (want) show(want); });
