// The Gadget Pack cast: who is in the app, what each one looks like on screen, and who handles which events.
// Loaded by the main process (require) and by the window (<script>), so it holds plain data only.
// To change a look later, swap the portraits in cast/<id>/ (or app/portraits/ for Jinxie) and re-run the cutter.
(function (root) {
  const CAST = {
    jinxie: {
      name: 'Jinxie',
      role: 'Lead detective',
      portraits: '../portraits/',          // Jinxie keeps his original folder
      color: '#ff4fd8',
      heightScale: 1.0,
      sway: 1.0,                           // ear sway strength (tall ears)
      entrance: 'float',
      hologram: false,
      voiceId: 'uqwuw340aD4uQaVSQoKd',     // approved ElevenLabs voice "Jinxie"
      // When no recorded line fits, a character plays their own chime instead (never a generic voice).
      chime: { wave: 'triangle', notes: [988, 1319, 1976], step: 0.07, len: 0.22 },   // bright sparkle
      expressions: {
        hello: ['grin', 'wink_thumbsup'], question: ['thinking', 'surprised'], permission: ['oh', 'hologram'],
        done: ['wink_thumbsup', 'laughing', 'cheering'], idle: ['calm'], error: ['worried', 'sheepish'],
        toolError: ['determined', 'sheepish'], rateLimit: ['worried'], click: ['tongue', 'laughing', 'wink_thumbsup'],
        sleep: ['calm'], wake: ['grin', 'cheering'], lock: ['wink_thumbsup', 'smug'], unlock: ['laughing', 'grin'],
        onBattery: ['surprised', 'oh'], onAC: ['wink_thumbsup', 'grin'], batteryLow: ['worried', 'oh'],
        batteryCritical: ['worried'], offline: ['sheepish', 'worried'], online: ['cheering', 'laughing'],
        displayAdded: ['surprised', 'grin'], displayRemoved: ['sheepish'], notification: ['hologram', 'oh'],
        phishing: ['determined', 'worried'], marketing: ['smug', 'sly'], cue: ['hologram', 'grin'],
        banter: ['laughing', 'grin'], recap: ['hologram'], briefing: ['hologram'],
      },
      idle: ['calm', 'grin', 'sly', 'smug', 'calm', 'tongue'],
    },
    bates: {
      name: 'Bates',
      role: 'Dispatcher',
      portraits: '../cast/bates/',
      color: '#ff8ae6',
      heightScale: 0.99,
      edges: 'bottom',          // art was re-cut with rounded edges; only fade the bust's bottom
      mouth: { fill: '#7a2856', tongue: '#f08cc0', line: '#5a1840' },
      sway: 0.15,                          // lop ears: barely move
      entrance: 'project',
      hologram: true,
      voiceId: 'm611MbZ1ZKOJLp6kUzbE',     // ElevenLabs voice "Bates"
      chime: { wave: 'sine', notes: [1568, 1568, 2093], step: 0.09, len: 0.12 },     // digital blips
      expressions: {
        hello: ['gentle', 'smile'], question: ['curious', 'attentive'], permission: ['attentive', 'explaining'],
        done: ['pleased', 'smile'], idle: ['serene'], error: ['pondering', 'curious'], toolError: ['pondering'],
        rateLimit: ['meditative'], click: ['shy', 'smile', 'sly'], sleep: ['meditative'], wake: ['serene', 'gentle'],
        lock: ['serene'], unlock: ['smile'], onBattery: ['attentive'], onAC: ['pleased'], batteryLow: ['curious'],
        batteryCritical: ['curious'], offline: ['pondering'], online: ['pleased'], displayAdded: ['wonder'],
        displayRemoved: ['sidelong'], notification: ['explaining', 'attentive', 'calm'], phishing: ['sidelong'],
        marketing: ['sly'], cue: ['explaining'], banter: ['wonder', 'smile', 'sly'], recap: ['explaining'],
        briefing: ['explaining', 'thinking'],
      },
      idle: ['calm', 'serene', 'thinking', 'gentle', 'sidelong', 'wonder'],
    },
    hexie: {
      name: 'Hexie',
      role: 'Bouncer',
      portraits: '../cast/hexie/',
      color: '#3cf0ff',
      heightScale: 1.0,
      edges: 'bottom',          // art was re-cut with rounded edges; only fade the bust's bottom
      sway: 0.9,
      entrance: 'hop',
      hologram: false,
      voiceId: 'EViUrf9JbPqVDukrgDLV',     // ElevenLabs voice "Hexie"
      chime: { wave: 'sine', notes: [1319, 1047], step: 0.18, len: 0.5 },           // doorbell ding-dong
      expressions: {
        hello: ['wink_wave', 'grin'], question: ['thinking', 'oh'], permission: ['serious', 'determined'],
        done: ['proud', 'laughing', 'wink_point'], idle: ['smug'], error: ['surprised', 'oh'], toolError: ['determined'],
        rateLimit: ['serious'], click: ['sheepish', 'laughing', 'wink_point'], sleep: ['sly'], wake: ['grin', 'excited'],
        lock: ['serious'], unlock: ['excited'], onBattery: ['oh'], onAC: ['grin'], batteryLow: ['surprised'],
        batteryCritical: ['surprised'], offline: ['surprised'], online: ['proud'], displayAdded: ['excited'],
        displayRemoved: ['oh'], notification: ['offer'], phishing: ['determined', 'serious'], marketing: ['smug', 'sly'],
        cue: ['offer'], banter: ['wink_point', 'laughing', 'proud'], recap: ['offer'], briefing: ['offer'],
      },
      idle: ['smug', 'grin', 'sly', 'serious', 'smug', 'excited'],
    },
    gideon: {
      name: 'Gideon',
      role: 'The muscle',
      portraits: '../cast/gideon/',
      color: '#b07cff',
      heightScale: 1.18,
      mouth: { fill: '#3a1a14', tongue: '#d8707a', line: '#2a120c' },
      sway: 0.8,
      entrance: 'stomp',
      hologram: false,
      voiceId: '4jC8EryvH2LMrsMQlqHJ',     // ElevenLabs voice "Gideon"
      chime: { wave: 'square', notes: [196, 262], step: 0.12, len: 0.25, gain: 0.08 }, // low armor clank
      expressions: {
        hello: ['wave', 'content'], question: ['pondering', 'thinking'], permission: ['serious'],
        done: ['grin', 'laughing'], idle: ['calm'], error: ['worried', 'startled'], toolError: ['worried'],
        rateLimit: ['focused', 'serious'], click: ['shy', 'startled', 'laughing'], sleep: ['wistful'],
        wake: ['wave', 'content'], lock: ['calm'], unlock: ['wave'], onBattery: ['worried', 'surprised'],
        onAC: ['content', 'grin'], batteryLow: ['worried', 'thinking'], batteryCritical: ['determined', 'focused'],
        offline: ['worried'], online: ['content'], displayAdded: ['surprised', 'grin'], displayRemoved: ['startled'],
        notification: ['calm'], phishing: ['determined'], marketing: ['shy'], cue: ['serious'],
        banter: ['shy', 'laughing', 'content'], recap: ['thinking'], briefing: ['thinking'],
      },
      idle: ['calm', 'content', 'wistful', 'calm', 'shy', 'focused'],
    },
    neuro: {
      name: 'Neuro',
      role: 'Scout',
      portraits: '../cast/neuro/',
      color: '#7dff3c',
      heightScale: 0.88,
      mouth: { scale: 0.5, max: 34 },
      sway: 0.25,
      entrance: 'slide',
      hologram: false,
      voiceId: 'jQikEnfkKoyqgZKSoFB8',     // ElevenLabs voice "Neuro"
      chime: { wave: 'sawtooth', notes: [523, 659, 784, 1047], step: 0.06, len: 0.16, gain: 0.07 }, // synth riff
      expressions: {
        hello: ['wave', 'grin'], question: ['thinking', 'oh'], permission: ['serious'], done: ['cool', 'laughing'],
        idle: ['calm'], error: ['surprised', 'adjust', 'sheepish'], toolError: ['adjust', 'oh', 'sheepish'],
        rateLimit: ['serious'], click: ['tongue', 'laughing', 'sheepish'], sleep: ['calm'], wake: ['grin'],
        lock: ['sly'], unlock: ['wave'], onBattery: ['oh'], onAC: ['grin'], batteryLow: ['surprised'],
        batteryCritical: ['surprised'], offline: ['surprised', 'adjust'], online: ['cool', 'laughing'],
        displayAdded: ['oh'], displayRemoved: ['sheepish'], notification: ['talking'], phishing: ['serious'],
        marketing: ['smug'], cue: ['talking'], banter: ['cool', 'tongue', 'laughing'], recap: ['talking', 'smug'],
        briefing: ['talking'],
      },
      idle: ['calm', 'smug', 'grin', 'sly', 'calm', 'cool'],
    },
  };

  // Bee AI sync reuses each member's finished-job and error faces.
  for (const c of Object.values(CAST)) {
    c.expressions.beeSync = c.expressions.beeSync || c.expressions.done;
    c.expressions.beeSyncError = c.expressions.beeSyncError || c.expressions.error;
    c.expressions.beeSyncStopped = c.expressions.beeSyncStopped || c.expressions.error;
    c.expressions.beeSyncFailing = c.expressions.beeSyncFailing || c.expressions.error;
    // The Pack on watch (src/watch.js) borrows faces too.
    const borrow = { onWatch: 'lock', debrief: 'briefing', allClear: 'done', missionStart: 'hello',
      missionEnd: 'done', wins: 'recap', calm: 'idle' };
    for (const [k, from] of Object.entries(borrow)) c.expressions[k] = c.expressions[k] || c.expressions[from];
  }

  // Line-up for Full Pack mode, from the height chart (left to right).
  const PACK_ORDER = ['neuro', 'jinxie', 'gideon', 'hexie', 'bates'];

  // Event groups, who handles each one by default, and the menu label.
  const GROUPS = {
    questions: { label: 'Claude questions', kinds: ['question', 'idle'], owner: 'jinxie' },
    done: { label: 'Finished jobs', kinds: ['done'], owner: 'jinxie' },
    greetings: { label: 'Hellos and welcome-backs', kinds: ['hello', 'lock', 'unlock'], owner: 'jinxie' },
    permission: { label: 'Permission prompts', kinds: ['permission'], owner: 'hexie' },
    security: { label: 'Phishing and spam warnings', kinds: ['phishing', 'marketing'], owner: 'hexie' },
    notifications: { label: 'Other apps’ notifications', kinds: ['notification', 'briefing'], owner: 'bates' },
    power: { label: 'Power, battery and screens', kinds: ['sleep', 'wake', 'onBattery', 'onAC', 'batteryLow', 'batteryCritical', 'displayAdded', 'displayRemoved'], owner: 'gideon' },
    rateLimit: { label: 'Rate limits', kinds: ['rateLimit'], owner: 'gideon' },
    network: { label: 'Network up and down', kinds: ['offline', 'online'], owner: 'neuro' },
    errors: { label: 'Errors and tool failures', kinds: ['error', 'toolError', 'recap'], owner: 'neuro' },
    // Neuro "records everything" in the story bible, so the Bee wearable's memories are his beat.
    bee: { label: 'Bee AI sync', kinds: ['beeSync', 'beeSyncError', 'beeSyncStopped', 'beeSyncFailing'], owner: 'neuro' },
  };

  const GROUP_OF = {};
  for (const [g, def] of Object.entries(GROUPS)) for (const k of def.kinds) GROUP_OF[k] = g;

  // Who speaks for an event, given the settings: { lead, display, hidden: [], roles: { group: id } }.
  function whoHandles(kind, s = {}) {
    const lead = CAST[s.lead] ? s.lead : 'jinxie';
    if (s.display === 'lead') return lead;
    const g = GROUP_OF[kind];
    if (!g) return lead;
    const id = (s.roles && s.roles[g]) || GROUPS[g].owner;
    if (!CAST[id] || (s.hidden || []).includes(id)) return lead;
    return id;
  }

  const api = { CAST, PACK_ORDER, GROUPS, GROUP_OF, whoHandles };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GADGET_PACK = api;
})(typeof window !== 'undefined' ? window : this);
