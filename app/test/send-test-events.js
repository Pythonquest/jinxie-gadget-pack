// Sends sample Claude Code hook events to a running Pack Shack. Run: node test/send-test-events.js
const events = [
  { hook_event_name: 'Notification', notification_type: 'permission_prompt', message: 'Claude needs your permission to use Bash', cwd: 'C:\\demo' },
  { hook_event_name: 'Stop', last_assistant_message: 'All 12 tests pass now. I also tidied the README.', cwd: 'C:\\demo' },
  { hook_event_name: 'StopFailure', error_type: 'server_error', cwd: 'C:\\demo' },
  { hook_event_name: 'Notification', notification_type: 'idle_prompt', message: 'Claude is waiting for your input', cwd: 'C:\\demo' },
];
(async () => {
  for (const e of events) {
    await fetch('http://127.0.0.1:47800/hook', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(e) });
    console.log('sent', e.hook_event_name, e.notification_type || '');
    await new Promise((r) => setTimeout(r, 9000));
  }
})().catch((e) => { console.error('Is Pack Shack running?', e.message); process.exit(1); });
