// Looks at a notification's text and guesses whether it's phishing or marketing.
// Runs entirely on this PC: nothing is sent anywhere. It's a rule-based guess, so it
// will miss some and occasionally flag a real message; Jinxie says "looks like", never "is".

const PHISHING_RULES = [
  // account / security scares
  [3, /verify (your )?(account|identity|email)|confirm your (account|identity|details|information)|unusual (sign[- ]?in|activity|login)|suspicious (activity|sign[- ]?in|login)|account (has been |was |is )?(suspended|locked|disabled|limited|compromised|on hold)|password (expires|has expired|expired)|update (your )?(payment|billing) (info|information|details|method)/i],
  // money, prizes, refunds
  [3, /you('ve| have) (won|been selected)|claim your (prize|reward|gift|refund)|gift ?card|lottery|inheritance|wire transfer|tax refund|refund (is )?(pending|available|approved)|send (us )?(bitcoin|crypto|btc)/i],
  // fake delivery problems
  [3, /(package|parcel|delivery|shipment).{0,40}(failed|on hold|held|unable|could not be delivered|reschedule|customs fee)/i],
  // asking for secrets
  [2, /social security|\bssn\b|bank (details|account number)|card number|\bpin\b|one[- ]time (code|password)|security code/i],
  // short or raw-IP links
  [2, /\b(bit\.ly|tinyurl\.com|t\.co|is\.gd|goo\.gl|rb\.gy|cutt\.ly)\/|https?:\/\/\d{1,3}(\.\d{1,3}){3}/i],
  // pressure
  [1, /\burgent\b|immediately|within 24 hours|final (notice|warning)|act now|action required|last warning/i],
];

const MARKETING_RULES = [
  [2, /\d{1,2}\s?% off|coupon|promo ?code|free shipping|black friday|cyber monday|flash sale|clearance/i],
  [1, /\bsale\b|\bdeals?\b|discount|limited[- ]time|shop now|buy now|order now|exclusive offer|don'?t miss|last chance|new arrivals|save \$\d+|unsubscribe|special offer|members? only|today only|ends (tonight|soon|today)/i],
];

function score(rules, text) {
  let s = 0;
  for (const [w, re] of rules) if (re.test(text)) s += w;
  return s;
}

// n = { app, title, text } -> 'phishing' | 'marketing' | null
function classify(n) {
  if (!n) return null;
  const text = [n.title, n.text].filter(Boolean).join(' \n ').slice(0, 2000);
  if (!text.trim()) return null;
  if (score(PHISHING_RULES, text) >= 3) return 'phishing';
  if (score(MARKETING_RULES, text) >= 2) return 'marketing';
  return null;
}

module.exports = { classify };
