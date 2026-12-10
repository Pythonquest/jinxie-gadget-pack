const assert = require('assert');
const { parseToast, appName } = require('../src/toast-xml');
const { toastAction } = require('../src/feed');

// A typical modern toast: sender, message lines, attribution, app launch argument
const t = parseToast(Buffer.from(`<toast launch="action=openThread&amp;threadId=92187"><visual><binding template="ToastGeneric">
  <text hint-maxLines="1">Andrew Bares</text><text>Hey, are we still on for lunch?</text><text>It&apos;s at 12 &amp; 1</text>
  <text placement="attribution">via SMS</text></binding></visual></toast>`, 'utf8'));
assert.strictEqual(t.title, 'Andrew Bares');
assert.strictEqual(t.body, "Hey, are we still on for lunch?\nIt's at 12 & 1");
assert.strictEqual(t.attribution, 'via SMS');
assert.strictEqual(t.launch, 'action=openThread&threadId=92187');
assert.strictEqual(t.url, '', 'app arguments are not a link');
assert.ok(t.text.includes('lunch') && t.text.includes('via SMS'));

// Protocol toast and Chrome-style toast
assert.strictEqual(parseToast('<toast activationType="protocol" launch="msteams:/l/message/1"><text>a</text></toast>').url, 'msteams:/l/message/1');
const c = parseToast('<toast launch="1|1|0|Default|0|https://mail.google.com/|abc"><visual><binding template="ToastGeneric"><text>New mail</text><text>From Bob</text><text placement="attribution">mail.google.com</text></binding></visual></toast>');
assert.strictEqual(c.url, '');
assert.strictEqual(c.launch.slice(0, 6), '1|1|0|');
assert.strictEqual(c.attribution, 'mail.google.com');
// numeric entities, CDATA, empty and self-closing text
const d = parseToast('<toast><text/><text></text><text><![CDATA[Hi <b>there</b>]]></text><text>caf&#233; &#x1F600;</text></toast>');
assert.strictEqual(d.title, 'Hi there');
assert.strictEqual(d.body, 'café 😀');
assert.deepStrictEqual(parseToast(null).title, '');

// App names
const names = new Map([['308046b0af4a39cb', 'Firefox']]);
assert.strictEqual(appName('308046B0AF4A39CB', names), 'Firefox');
assert.strictEqual(appName('308046B0AF4A39CB'), 'An app', 'never show a raw ID');
assert.strictEqual(appName('Chrome._crx_abcdefghijklmnopabcdefghijklmnop'), 'Chrome app');
assert.strictEqual(appName('MSTeams_8wekyb3d8bbwe!MSTeams'), 'Teams');
assert.strictEqual(appName('5319275A.WhatsAppDesktop_cv1g1gvanyjgm!App'), 'WhatsApp');
assert.strictEqual(appName('Microsoft.Office.OUTLOOK.EXE.15'), 'Outlook');
assert.strictEqual(appName('C:\\Users\\x\\AppData\\Local\\Discord\\Discord.exe'), 'Discord');
assert.strictEqual(appName('com.squirrel.slack.slack'), 'Slack');
assert.strictEqual(appName('{6D809377-6AF0-444B-8957-A3773F02200E}\\Foo\\bar.exe'), 'Bar');

// Click actions
assert.deepStrictEqual(toastAction({ handler: 'A!B', launch: '', args: 'id=5' }), { type: 'toast', handler: 'A!B', launch: 'id=5' });
assert.deepStrictEqual(toastAction({ handler: 'A!B', launch: 'ms-msdt:/x', args: 'ms-msdt:/x' }), { type: 'app', handler: 'A!B' }, 'unsafe link: only the app');
assert.deepStrictEqual(toastAction({ handler: 'A!B', launch: '', args: '' }), { type: 'app', handler: 'A!B' });
console.log('toast tests passed');
