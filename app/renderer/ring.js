// The quick-start gadget ring: five neon icons that fan out in an arc beside the lead.
// Plain data and layout maths only, so the main process, the window and the tests share it.
(function (root) {
  // Each gadget: what it does, whose it is (that member peeks out while you hover), and its icon.
  const GADGETS = [
    { id: 'play', label: 'Play with the Pack', member: 'hexie', icon: 'cartridge' },
    { id: 'lead', label: 'Choose the lead', member: null, icon: 'wheel' },
    { id: 'briefing', label: 'Bates’s briefing', member: 'bates', icon: 'notepad' },
    { id: 'recap', label: 'Neuro’s recap', member: 'neuro', icon: 'headphones' },
    { id: 'options', label: 'Options', member: null, icon: 'gear' },
  ];
  const ACTIONS = GADGETS.map((g) => g.id);
  const HOTKEY = 'CommandOrControl+Alt+J';
  const HOTKEY_LABEL = 'Ctrl+Alt+J';

  // Is this a request the main process should act on? { action, id } (id only for 'lead').
  function validAction(msg, castIds) {
    if (!msg || typeof msg !== 'object' || !ACTIONS.includes(msg.action)) return false;
    if (msg.action === 'lead') return typeof msg.id === 'string' && castIds.includes(msg.id);
    return true;
  }

  const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), Math.max(lo, hi));

  // Icon centres for the arc. head = { x, y } of the lead's head, r = how far out the arc sits.
  // The arc opens on the side with more room (left by default, since the lead stands at the right),
  // fanning from above the head down to the shoulder. Every icon stays inside the W x H stage.
  function arcLayout(head, r, W, H, n = GADGETS.length, size = 46) {
    const pad = size / 2 + 4;
    const side = head.x - r >= pad ? -1 : (W - head.x > head.x ? 1 : -1);
    const from = 115, to = 215; // degrees, measured with y up: upper-left round to lower-left
    const out = [];
    for (let i = 0; i < n; i++) {
      const deg = from + ((to - from) * i) / Math.max(1, n - 1);
      const rad = (deg * Math.PI) / 180;
      const dx = Math.cos(rad) * r, dy = -Math.sin(rad) * r;
      out.push({
        x: Math.round(clamp(head.x + (side < 0 ? dx : -dx), pad, W - pad)),
        y: Math.round(clamp(head.y + dy, pad, H - pad)),
      });
    }
    return out;
  }

  // Portrait spots for the lead-picker wheel: n faces on a circle around a centre kept inside the stage.
  function wheelLayout(center, n, W, H, size = 70) {
    const r = Math.max(72, Math.min(118, (Math.min(W, H) - size - 16) / 2));
    const cx = clamp(center.x, r + size / 2 + 6, W - r - size / 2 - 6);
    const cy = clamp(center.y, r + size / 2 + 6, H - r - size / 2 - 6);
    const spots = [];
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (i * 2 * Math.PI) / n; // first face at the top, then clockwise
      spots.push({ x: Math.round(cx + Math.cos(a) * r), y: Math.round(cy + Math.sin(a) * r) });
    }
    return { cx: Math.round(cx), cy: Math.round(cy), r, spots };
  }

  const api = { GADGETS, ACTIONS, HOTKEY, HOTKEY_LABEL, validAction, arcLayout, wheelLayout };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GADGET_RING = api;
})(typeof window !== 'undefined' ? window : this);
