// Reads a Windows toast's XML payload (from the notification database) into plain text:
// the title, the message body, the "via ..." attribution line, and how a click on it opens.
// Pure string work, no Windows calls, so it can be tested anywhere.

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

function decode(s) {
  return String(s || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&#x([0-9a-f]{1,6});/gi, (m, h) => safeChar(parseInt(h, 16), m))
    .replace(/&#(\d{1,7});/g, (m, d) => safeChar(Number(d), m))
    .replace(/&([a-z]+);/gi, (m, n) => (n.toLowerCase() in ENTITIES ? ENTITIES[n.toLowerCase()] : m));
}
function safeChar(code, fallback) {
  try { return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : fallback; } catch { return fallback; }
}
const clean = (s) => decode(s).replace(/<[^>]*>/g, '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/[ \t]+/g, ' ').trim();

function attr(tag, name) {
  const m = tag.match(new RegExp(`\\b${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, 'i'));
  return m ? decode(m[2] !== undefined ? m[2] : m[3]) : '';
}

function toXml(payload) {
  if (!payload) return '';
  if (typeof payload === 'string') return payload;
  try { return Buffer.from(payload).toString('utf8'); } catch { return ''; }
}

// payload -> { title, body, attribution, text, launch, activationType, url }
//   title        first text line (usually the sender or subject)
//   body         the rest of the message lines
//   attribution  the small "via website" line, if any
//   text         everything, for the phishing/marketing check
//   launch       the toast's launch argument, exactly as the app wrote it
//   url          that launch argument when it is a link (protocol activation)
function parseToast(payload) {
  const xml = toXml(payload);
  const out = { title: '', body: '', attribution: '', text: '', launch: '', activationType: '', url: '' };
  if (!xml) return out;
  const lines = [];
  for (const m of xml.matchAll(/<text\b([^>]*?)(?:\/>|>([\s\S]*?)<\/text>)/gi)) {
    const tag = m[1] || '';
    const t = clean(m[2] || '');
    if (!t) continue;
    if (/placement\s*=\s*["']attribution["']/i.test(tag)) { out.attribution = out.attribution || t; continue; }
    lines.push(t.slice(0, 1000));
  }
  out.title = (lines[0] || '').slice(0, 300);
  out.body = lines.slice(1).join('\n').slice(0, 1200);
  out.text = [...lines, out.attribution].filter(Boolean).join(' \n ').slice(0, 2000);
  const toast = xml.match(/<toast\b[^>]*>/i);
  if (toast) {
    out.launch = attr(toast[0], 'launch').slice(0, 4000);
    out.activationType = attr(toast[0], 'activationType').toLowerCase();
    if (/^[a-z][a-z0-9+.-]*:/i.test(out.launch)) out.url = out.launch;
  }
  return out;
}

// What to call the sending app, given its ID from the notification database.
// `names` maps app IDs to the names Windows shows in the Start menu (see win-apps.js).
// "MSTeams_8wekyb3d8bbwe!MSTeams" -> "Teams"; "Microsoft.Office.OUTLOOK.EXE.15" -> "Outlook";
// "C:\\...\\Discord.exe" -> "Discord"; Firefox's "308046B0AF4A39CB" -> "Firefox" (from names) or "An app".
function appName(id, names = null) {
  if (!id) return 'An app';
  const raw = String(id);
  if (names) {
    const hit = names.get ? names.get(raw.toLowerCase()) : null;
    if (hit) return hit;
  }
  let s = raw;
  if (s.includes('!')) {
    // A store app: "Publisher.AppName_hash!App" -> use the package name, not the entry point
    const [pkg, entry] = s.split('!');
    s = /^app$/i.test(entry) ? pkg : entry;
  }
  s = s.split(/[\\/]/).pop();
  s = s.replace(/_[a-z0-9]{13}$/i, '').replace(/\.exe(\.\d+)?$/i, '').replace(/\.\d+$/, '');
  const parts = s.split('.').filter((p) => p && !/^(microsoft|windows|com|app|desktop|exe|systemtoast)$/i.test(p));
  // Chromium web apps: "Chrome._crx_abc..." -> "Chrome app"
  const crx = parts.findIndex((p) => /^_crx_/i.test(p));
  if (crx > 0) return `${friendly(parts[crx - 1])} app`;
  let name = parts.filter((p) => !looksLikeId(p)).pop() || (/windows/i.test(raw) ? 'Windows' : '');
  if (!name) return 'An app';
  return friendly(name);
}

function looksLikeId(p) {
  return /^_crx_/i.test(p) || /^\{?[0-9a-f]{8}-[0-9a-f]{4}-/i.test(p) || (/^[0-9a-f]{12,}$/i.test(p) && /\d/.test(p)) || /^[0-9A-Z]{6,}$/.test(p) && /\d/.test(p);
}

function friendly(name) {
  const FRIENDLY = { outlook: 'Outlook', msteams: 'Teams', explorer: 'Windows', windowsterminal: 'Terminal', msedge: 'Edge',
    whatsappdesktop: 'WhatsApp', yourphone: 'Phone Link', windowscommunicationsapps: 'Mail' };
  if (FRIENDLY[name.toLowerCase()]) return FRIENDLY[name.toLowerCase()];
  if (/^[A-Z0-9]+$/.test(name) && name.length > 4) name = name[0] + name.slice(1).toLowerCase();
  if (/^[a-z]/.test(name)) name = name[0].toUpperCase() + name.slice(1);
  return name.replace(/([a-z])([A-Z])/g, '$1 $2');
}

module.exports = { parseToast, appName, decode };
