// Is Bee AI set up on this PC? Decides whether the Bee AI sync feature starts on by itself.
// Bee has no Windows desktop app, so we look for the ways people use Bee from a PC:
//   cli      - the Bee CLI (npm package @beeai/cli, command "bee")
//   mcp      - Bee connected as an MCP server to Claude Code, Claude Desktop or Codex
//              ("bee mcp connect claude-code | claude | codex")
//   report   - a Bee capture task's run report (bee-capture-last-run.json) under Documents\Codex
//   toast    - a Windows notification from an app named "Bee" (remembered by the app, see main.js)
// Only file names and config keys are read; nothing from Bee itself is opened.

const fs = require('fs');
const path = require('path');
const os = require('os');
const { findReportDir } = require('./bee-sync');

const BEE_RE = /(^|[^a-z])bee([^a-z]|$)|@beeai|beeai|bee\.computer/i;

const exists = (p) => { try { fs.accessSync(p); return true; } catch { return false; } };
const readText = (p, max = 5e6) => {
  try { const s = fs.statSync(p); if (!s.isFile() || s.size > max) return ''; return fs.readFileSync(p, 'utf8'); } catch { return ''; }
};
const readJson = (p) => { try { return JSON.parse(readText(p).replace(/^﻿/, '')); } catch { return null; } };

// Does any MCP server entry in this object look like Bee (by name, command or args)?
function hasBeeServer(servers) {
  if (!servers || typeof servers !== 'object') return false;
  return Object.entries(servers).some(([name, def]) => {
    if (BEE_RE.test(name)) return true;
    if (!def || typeof def !== 'object') return false;
    const cmd = [def.command, ...(Array.isArray(def.args) ? def.args : []), def.url].filter(Boolean).join(' ');
    return BEE_RE.test(cmd);
  });
}

function findCli(env = process.env, home = os.homedir()) {
  const appData = env.APPDATA || path.join(home, 'AppData', 'Roaming');
  // npm's global folder on Windows
  if (exists(path.join(appData, 'npm', 'node_modules', '@beeai', 'cli'))) return true;
  const names = process.platform === 'win32' ? ['bee.cmd', 'bee.exe', 'bee.ps1'] : ['bee'];
  const dirs = String(env.PATH || env.Path || '').split(path.delimiter).filter(Boolean);
  for (const d of dirs) for (const n of names) {
    const p = path.join(d, n);
    if (!exists(p)) continue;
    // make sure it is Bee's CLI and not some other "bee" tool
    const txt = readText(p, 2e5);
    if (!txt || /@beeai|beeai/i.test(txt) || n.endsWith('.exe')) return true;
  }
  return false;
}

function findMcp(env = process.env, home = os.homedir()) {
  const appData = env.APPDATA || path.join(home, 'AppData', 'Roaming');
  const where = [];
  // Claude Code: ~/.claude.json (user + per-project servers), ~/.claude/settings.json
  const cc = readJson(path.join(home, '.claude.json'));
  if (cc && (hasBeeServer(cc.mcpServers) || Object.values(cc.projects || {}).some((p) => p && hasBeeServer(p.mcpServers)))) where.push('Claude Code');
  // Claude Desktop: config file, or a Bee extension installed from "bee mcp connect claude"
  const cd = readJson(path.join(appData, 'Claude', 'claude_desktop_config.json'));
  let ext = [];
  try { ext = fs.readdirSync(path.join(appData, 'Claude', 'Claude Extensions')); } catch {}
  if ((cd && hasBeeServer(cd.mcpServers)) || ext.some((n) => BEE_RE.test(n))) where.push('Claude Desktop');
  // Codex: ~/.codex/config.toml  [mcp_servers.bee] or a server that runs "bee mcp serve"
  const toml = readText(path.join(env.CODEX_HOME || path.join(home, '.codex'), 'config.toml'));
  if (/^\s*\[mcp_servers\.["']?[^\]]*bee[^\]]*\]/im.test(toml) || /command\s*=\s*["'][^"']*\bbee(\.cmd|\.exe)?["']/i.test(toml)) where.push('Codex');
  return where;
}

// { found, reasons: ['Bee CLI', 'Bee MCP in Claude Code', ...] }
function detectBee({ env = process.env, home = os.homedir(), toastSeen = false } = {}) {
  const reasons = [];
  try { if (findCli(env, home)) reasons.push('Bee CLI'); } catch {}
  try { for (const w of findMcp(env, home)) reasons.push(`Bee MCP in ${w}`); } catch {}
  try { if (findReportDir(home)) reasons.push('Bee sync reports'); } catch {}
  if (toastSeen) reasons.push('Bee notifications');
  return { found: reasons.length > 0, reasons };
}

module.exports = { detectBee, hasBeeServer, findMcp, findCli };
