const assert = require('assert');
const { classify } = require('../src/spam-check');
const cases = [
  ['Your account has been suspended', 'Verify your account immediately to avoid closure', 'phishing'],
  ['USPS', 'Your package could not be delivered. Reschedule: bit.ly/abc', 'phishing'],
  ['Congratulations!', "You've won a $500 gift card. Claim your prize now", 'phishing'],
  ['Microsoft account', 'Unusual sign-in activity detected', 'phishing'],
  ['Big Spring Sale', '40% off everything, today only', 'marketing'],
  ['Old Navy', 'Free shipping + promo code inside', 'marketing'],
  ['Jane Doe', 'Are we still on for lunch tomorrow?', null],
  ['Build finished', 'All 12 tests pass now.', null],
  ['Meeting in 10 minutes', 'Weekly sync', null],
  ['', '', null],
];
for (const [title, text, want] of cases) assert.strictEqual(classify({ title, text }), want, `${title} / ${text}`);
console.log('spam tests passed');
