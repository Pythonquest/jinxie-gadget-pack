// What each member of the Gadget Pack says, per event kind.
// Jinxie's lines (and clip names) are the originals; the rest are new.

const JINXIE = {
  question: [
    { clip: 'question_1', line: "Uno momento, pally wally! Claude-San needs y'all ta answer somethin', neh?" },
    { clip: 'question_2', line: "Hiya! Jinxie's got a question fer y'all from Claude-San. Really truly!" },
  ],
  permission: [
    { clip: 'permission_1', line: "Psst! Claude-San wants permission. Y'all gonna say yes or no?" },
    { clip: 'permission_2', line: "Ooh, ooh! Claude-San's askin' can it do a thing. Take a looksie!" },
  ],
  done: [
    { clip: 'done_1', line: "Sure as sure! The job's all done, really truly!" },
    { clip: 'done_2', line: "Wowsers! Claude-San finished up. The Gadget Pack's got yer back!" },
    { clip: 'done_3', line: "Thankies fer waitin'! Jinxie says it's all done-zo!" },
  ],
  idle: [
    { clip: 'idle_1', line: "Hiyaaa... Jinxie's just sittin' here waitin' on y'all." },
  ],
  error: [
    { clip: 'error_1', line: "Oh poopie... somethin' done broke. Y'all better take a looksie." },
    { clip: 'error_2', line: "Uh-oh! Jinxie thinks this case just got real..." },
  ],
  toolError: [
    { clip: 'toolerror_1', line: "Oopsie! A tool went kablooey, but Claude-San's on it." },
  ],
  rateLimit: [
    { clip: 'ratelimit_1', line: "Whoa there! Claude-San hit the speed limit. Gotta wait a lil' bit, neh?" },
  ],
  hello: [
    { clip: 'hello_1', line: "Hiya, pally wally! Jinxie's on the case!" },
  ],
  // ---- Windows events ----
  sleep: [{ clip: 'sleep_1', line: "Nighty night, pally wally! Jinxie's gonna take a lil' nappy-nap, neh?" }],
  wake: [{ clip: 'wake_1', line: "Ohayo! Jinxie's back online, sure as sure!" }],
  lock: [{ clip: 'lock_1', line: "Y'all steppin' out? Jinxie'll guard the fort, really truly!" }],
  unlock: [
    { clip: 'unlock_1', personal: true, line: "Welcome back, Robert-San! Jinxie missed y'all somethin' fierce!" },
    { clip: 'hello_1', general: true, line: "Hiya, pally wally! Jinxie's on the case!" },
  ],
  onBattery: [{ clip: 'onbattery_1', line: "Uh-oh, y'all unplugged me! Runnin' on battery juice now, neh?" }],
  onAC: [{ clip: 'onac_1', line: "Thankies fer the power snack! Chargin' up, sure as sure!" }],
  batteryLow: [{ clip: 'batterylow_1', line: "Psst! Battery's gettin' low-low, pally wally. Plug in soon, 'kay?" }],
  batteryCritical: [{ clip: 'batterycrit_1', line: "Eeep! Battery's almost all gone! HELPiiiing! Plug in, plug in!" }],
  offline: [{ clip: 'offline_1', line: "Oh poopie... the internet done went bye-bye!" }],
  online: [{ clip: 'online_1', line: "Yatta! We're back on the net, really truly!" }],
  displayAdded: [{ clip: 'displayadd_1', line: "Ooh, a new screen! More room fer Jinxie ta zoom around!" }],
  displayRemoved: [{ clip: 'displayremove_1', line: "Aww, a screen went poof. Jinxie's still here though, neh?" }],
  // ---- spam and phishing warnings ----
  phishing: [
    { clip: 'phishing_1', line: "Whoa there, pally wally! That notification smells fishy. Don't click nothin' in it, 'kay?" },
    { clip: 'phishing_2', line: "Jinxie's detective senses are tinglin'... that one looks like a phishin' trick. Be careful, neh?" },
  ],
  marketing: [{ clip: 'marketing_1', line: "Meh, that's just somebody tryin' ta sell y'all stuff. Jinxie says ya can ignore it!" }],
  // ---- other apps' notifications ----
  notification: [
    { clip: 'notify_1', line: "Ding-ding! Y'all gots a new notification, pally wally!" },
    { clip: 'notify_2', line: "Uno momento! Somethin' just popped up fer y'all!" },
  ],
  // ---- Pack extras ----
  recap: [{ clip: 'jinxie_recap_1', line: "Jinxie's case file fer today, neh?" }],
  briefing: [{ clip: 'jinxie_briefing_1', line: "Jinxie's got the daily briefin', y'all!" }],
  // ---- Bee AI sync ----
  beeSync: [{ clip: 'jinxie_beesync_1', line: "Bzzzt! Yer Bee just synced up some fresh memories, pally wally!" }],
  beeSyncError: [{ clip: 'jinxie_beesyncerror_1', line: "Oh poopie, the Bee sync done flopped. Take a looksie, neh?" }],
  beeSyncStopped: [{ clip: 'jinxie_beesyncstopped_1', line: "Uh-oh! Yer Bee sync done went quiet. Jinxie ain't heard a buzz in hours, neh?" }],
  beeSyncFailing: [{ clip: 'jinxie_beesyncfailing_1', line: "Oh poopie! The Bee sync keeps a-runnin', but it ain't savin' nothin'. Y'all better take a looksie!" }],
};

// Hand-off cues the lead says before a guest steps in (Jinxie's are written for his voice).
const CUES = {
  jinxie: {
    bates: [{ clip: 'cue_bates_1', line: "Bates-San, whatcha got fer us?" }],
    hexie: [{ clip: 'cue_hexie_1', line: "Hexie-chan, check the door, 'kay?" }],
    gideon: [{ clip: 'cue_gideon_1', line: "Gideon-San! Need some muscle over here!" }],
    neuro: [{ clip: 'cue_neuro_1', line: "Neuro-kun, take a looksie!" }],
  },
};

// Banter: a guest's quip after a finished job (about one in ten).
const BANTER = {
  bates: [{ clip: 'bates_banter_1', line: 'Task complete. I find that... strangely satisfying.' }],
  hexie: [{ clip: 'hexie_banter_1', line: 'Golly, nice work, big brother!' }, { clip: 'hexie_banter_2', line: 'Willikers, that was quick!' }],
  gideon: [{ clip: 'gideon_banter_1', line: 'Um... nice job, everybody.' }, { clip: 'gideon_banter_2', line: 'That went really well, actually. Huh.' }],
  neuro: [{ clip: 'neuro_banter_1', line: 'Dude, that build was fire.' }, { clip: 'neuro_banter_2', line: 'Mad props, my bros. For reals.' }],
};

// Lines for the rest of the gang. Clip names are <id>_<kind>_<n>; a clip that isn't on disk yet
// is never read by a generic voice: the character plays their own chime and the bubble shows the line.
const BATES = {
  notification: ['New transmission received.', 'Incoming message. I have logged it for you.'],
  briefing: ['Here is your briefing.'],
  question: ['Claude is requesting your input.'],
  permission: ['Claude requests authorization to proceed.'],
  done: ['Task complete. All parameters nominal.'],
  idle: ['Claude is awaiting your reply.'],
  error: ['An error has been detected. I recommend a look.'],
  toolError: ['A tool reported a failure. Claude is adjusting.'],
  rateLimit: ['Rate limit reached. Claude must pause briefly.'],
  hello: ['Bates online. Link to the council established.'],
  lock: ['You are stepping away. I will keep watch.'],
  unlock: [{ clip: 'bates_unlock_1', personal: true, line: 'Welcome back, Robert-San.' }, { clip: 'bates_unlock_2', general: true, line: 'Welcome back.' }],
  sleep: ['Entering low power state.'], wake: ['Systems restored.'],
  onBattery: ['External power lost. Running on battery.'], onAC: ['External power restored.'],
  batteryLow: ['Battery reserves are low. Please connect power.'], batteryCritical: ['Battery critical. Connect power immediately.'],
  displayAdded: ['Additional display detected.'], displayRemoved: ['A display has disconnected.'],
  offline: ['Network link lost.'], online: ['Network link restored.'],
  phishing: ['That notification matches a phishing pattern. Do not follow its links.'],
  marketing: ['That notification is promotional. You may disregard it.'],
  recap: ['Session summary follows.'],
  beeSync: ['The Bee archive has been updated.'],
  beeSyncError: ['The Bee sync failed. The archive is out of date.'],
  beeSyncStopped: ["Alert. The Bee sync has stopped reporting. I recommend a look."],
  beeSyncFailing: ["Alert. The Bee sync is running, but it is not saving to the archive."],
};
const HEXIE = {
  phishing: ["Hold it right there! That notification's a phishing trick. Don't click nothin' in it!", "Golly, no way. That one's a scam. Don't you dare click it."],
  marketing: ['Just somebody sellin\' stuff. I\'ll let it slide.', 'Willikers, more ads. You can ignore that one.'],
  permission: ['Hold up! Claude wants permission. Your call, boss.', 'Who goes there? Claude needs your okay before it goes in.'],
  question: ['Hey! Claude needs an answer from you.'],
  done: ['All done! Nice and tidy.'],
  idle: ['Claude\'s waitin\' on you.'],
  error: ['Golly, something broke. Better take a look.'],
  toolError: ['A tool just flopped. Claude\'s on it.'],
  rateLimit: ['Whoa, slow down! Claude hit the limit.'],
  notification: ['You got mail! Well, a notification.'],
  briefing: ['Here\'s the rundown!'],
  hello: ['Hexie on duty! Nobody gets past me.'],
  lock: ['Steppin\' out? I\'ll guard the door.'], unlock: ['Welcome back, boss!'],
  sleep: ['Lights out. Nighty night!'], wake: ['Up and at \'em!'],
  onBattery: ['Uh oh, we\'re on battery.'], onAC: ['Plugged in. Golly, that\'s better.'],
  batteryLow: ['Battery\'s gettin\' low. Plug in!'], batteryCritical: ['Battery\'s almost gone! Plug in now!'],
  displayAdded: ['Ooh, a new screen!'], displayRemoved: ['A screen went away.'],
  offline: ['Hey, the internet dropped!'], online: ['We\'re back online!'],
  recap: ['Here\'s what happened today.'],
  beeSync: ['Golly, your Bee just synced!'],
  beeSyncError: ['Willikers, the Bee sync broke down.'],
  beeSyncStopped: ["Hey, boss! The Bee sync never showed up for its shift. Better go check on it."],
  beeSyncFailing: ["Willikers! The Bee sync keeps tryin', but nothin's gettin' saved. Take a look, boss."],
};
const GIDEON = {
  sleep: ['Um, powering down for a bit. Night.'], wake: ['Systems back up. I think everything\'s okay.'],
  onBattery: ['Uh, we\'re on battery now. Just so you know.', 'Main power\'s gone. Running on reserves.'],
  onAC: ['Power\'s back. Phew.', 'Plugged in. That feels better.'],
  batteryLow: ['Um, battery\'s getting low. Maybe plug in?'],
  batteryCritical: ['Battery\'s almost out! Okay. I\'ve got this. Plug in, quick!'],
  displayAdded: ['Oh! A new screen. Cool.'], displayRemoved: ['A screen got unplugged. Hope that was on purpose.'],
  rateLimit: ['Claude hit the rate limit. We just have to wait it out.', 'Too much, too fast. Claude needs a breather.'],
  question: ['Um, Claude has a question for you.'],
  permission: ['Claude needs your permission. Is that okay?'],
  done: ['Job\'s done. I hope I did okay.'],
  idle: ['Claude\'s waiting on you. No rush.'],
  error: ['Oh no, something went wrong.'],
  toolError: ['A tool failed. I didn\'t touch anything, I swear.'],
  notification: ['You got a notification.'],
  briefing: ['Um, here\'s the briefing.'],
  hello: ['Hey. Gideon here. Time to rock and roll!'],
  lock: ['I\'ll keep an eye on things.'], unlock: ['Oh, hey. Welcome back.'],
  offline: ['Lost the network. Sorry.'], online: ['Network\'s back.'],
  phishing: ['That one looks like a trap. Don\'t click it.'],
  marketing: ['Just an ad, I think.'],
  recap: ['Here\'s how today went.'],
  beeSync: ['Bee sync is done.'],
  beeSyncError: ['Um, the Bee sync didn\'t make it.'],
  beeSyncStopped: ["Um, the Bee sync's gone quiet. It hasn't run in a while. I think it stopped."],
  beeSyncFailing: ["Um, the Bee sync keeps running, but nothing's being saved. You should probably look."],
};
const NEURO = {
  offline: ['Whoa, brah, the network just dropped. Scanning for signal.', 'Signal\'s gone, dude. Cranial wifi is flatlining.'],
  online: ['We\'re back on the grid, my bros!', 'Signal locked. Let\'s gooo!'],
  error: ['Uh, dude, something broke. I got eyes on it.', 'Heads up, brah. That run crashed.'],
  toolError: ['A tool wiped out, dude. Claude\'s getting back up.', 'Tool fail spotted. No biggie.'],
  recap: ['Recap time, my bros.'],
  question: ['Yo, Claude\'s got a question for you.'],
  permission: ['Claude wants the green light, brah.'],
  done: ['That\'s a wrap, dude!'],
  idle: ['Claude\'s chillin\', waiting on you.'],
  rateLimit: ['Rate limit, brah. Gotta wait a sec.'],
  notification: ['Yo, new notification just dropped.'],
  briefing: ['Here\'s the 411, my bros.'],
  hello: ['Neuro in the house! Love is the music, and you are the notes.'],
  lock: ['Later, dude!'], unlock: ['Welcome back, brah!'],
  sleep: ['Fading out. Peace.'], wake: ['And we\'re back, my bros!'],
  onBattery: ['Running on battery, dude.'], onAC: ['Plugged in. Sweet.'],
  batteryLow: ['Battery\'s low, brah. Plug in.'], batteryCritical: ['Dude! Battery\'s about to die!'],
  displayAdded: ['New screen? Radicool.'], displayRemoved: ['Screen\'s gone, dude.'],
  phishing: ['That one\'s sketchy, brah. Don\'t click it.'],
  marketing: ['Just an ad, dude.'],
  beeSync: ['Yo, the Bee just synced, dude. Fresh memories in the vault.', 'Bee download complete, my bros. All logged.'],
  beeSyncError: ['Bee sync wiped out, brah. Nothing came through.'],
  beeSyncStopped: ["Yo, heads up, my bros. The Bee sync's gone silent. No new runs on my radar."],
  beeSyncFailing: ["Dude, the Bee sync keeps running, but nothing's getting saved. You gotta check that one, brah."],
};

// Turn the plain tables into { clip, line } entries with clip names <id>_<kind>_<n>.
function withClips(id, table) {
  const out = {};
  for (const [kind, list] of Object.entries(table)) {
    out[kind] = list.map((line, i) => (typeof line === 'object' ? line : { clip: `${id}_${kind.toLowerCase()}_${i + 1}`, line }));
  }
  return out;
}

const LINES = {
  jinxie: JINXIE,
  bates: withClips('bates', BATES),
  hexie: withClips('hexie', HEXIE),
  gideon: withClips('gideon', GIDEON),
  neuro: withClips('neuro', NEURO),
};

// Personal lines (recorded for one person, e.g. a welcome-back by name) are used only when
// hasClip(clip) says their recording is on disk; otherwise the general lines stand in for them.
let hasClip = () => false;
function setPersonalLines(fn) { hasClip = typeof fn === 'function' ? fn : () => false; }
function usable(list) {
  if (!Array.isArray(list)) return list;
  const personal = list.filter((l) => l && l.personal && hasClip(l.clip));
  if (personal.length) return personal;
  return list.filter((l) => !(l && (l.personal || l.general))).concat(list.filter((l) => l && l.general));
}

module.exports = { LINES, CUES, BANTER, setPersonalLines, usable };
