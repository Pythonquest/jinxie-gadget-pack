// When the start-up splash (splash/) shows. settings.splash:
//   'always' (default)  every time Pack Shack starts
//   'manual'            only when you open Pack Shack yourself, not when it starts with Windows
//   'off'               never
const SPLASH_MODES = {
  always: 'Every time Pack Shack starts',
  manual: 'Only when I open Pack Shack (not at Windows sign-in)',
  off: 'Off',
};

function splashWanted(mode, argv = []) {
  if (mode === 'off') return false;
  if (mode === 'manual' && argv.includes('--at-login')) return false;
  if (argv.includes('--no-splash')) return false;
  return true;
}

module.exports = { SPLASH_MODES, splashWanted };
