// The story intro (intro/): a cut scene that introduces Robotown, the Gadget Pack and what they do.
// It plays by itself once, the first time you open Pack Shack after installing it, in place of that start's neon splash.
// Updates don't bring it back; a reinstall does (the installer clears storySeen, see forgetStory in forget.js).
// After that it's in the right-click menu and in Options.
//   not at Windows sign-in     it waits until you open Pack Shack yourself
//   not with --no-splash       (used by the installer check)
//   not if the start-up intro is switched off: whoever did that doesn't want films at start-up
function storyWanted(settings, argv = []) {
  if (settings.storySeen || settings.splash === 'off') return false;
  return !argv.includes('--at-login') && !argv.includes('--no-splash');
}

// Its lines are part of the film, so Voice decides about the whole soundtrack; the captions are always there.
// Playing by itself, it's silent unless the Pack may always speak. When you ask for it, only Never speak and quiet hours mute it.
function storyMuted({ speech, quiet, asked }) {
  if (speech === 'never' || quiet) return true;
  return !asked && speech !== 'always';
}

module.exports = { storyWanted, storyMuted };
