// Walks through one event per Gadget Pack member on a running app. Run: node test/send-pack-demo.js
const demo = [
  { kind: 'hello' },
  { kind: 'permission', bubble: '[demo] Claude needs your permission to use Bash' },
  { kind: 'phishing', bubble: 'A notification from Outlook looks like phishing. Don\'t click links in it.' },
  { kind: 'notification', bubble: 'New notification from Teams' },
  { kind: 'batteryLow', bubble: 'Battery at 15%' },
  { kind: 'offline', bubble: 'Network is down' },
  { kind: 'error', bubble: '[demo] Error: server_error' },
  { kind: 'done', bubble: '[demo] All 12 tests pass now.' },
];
(async () => {
  for (const d of demo) {
    await fetch('http://127.0.0.1:47800/say', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d) });
    console.log('sent', d.kind);
    await new Promise((r) => setTimeout(r, 11000));
  }
})().catch((e) => { console.error('Is the Pack running?', e.message); process.exit(1); });
