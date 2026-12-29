[![Pack Shack — The Gadget Pack Desktop Companions](app/assets/Pack-Shack-neon-hologram-team.png)](https://github.com/Pythonquest/jinxie-gadget-pack/blob/main/app/assets/Pack-Shack-Demo.mp4)

# Pack Shack

Jinxie, Bates, Hexie, Gideon and Neuro are floating Windows desktop companions. They flag Claude Code questions, finished jobs and errors, sort notifications and keep watch while you focus.

## Video demo

[![Watch the Pack Shack demo video](docs/images/demo-poster.jpg)](https://github.com/Pythonquest/jinxie-gadget-pack/blob/main/app/assets/Pack-Shack-Demo.mp4)

This one-minute demo (with sound) shows the features from version 1.0.0.

## Source and downloads

**[Download the latest Windows installer](https://github.com/Pythonquest/jinxie-gadget-pack/releases/latest)**

The [source manifest](app/package.json) tracks the version on the main branch. Published installers and their checksums are listed separately in [GitHub Releases](https://github.com/Pythonquest/jinxie-gadget-pack/releases). Versions 1.3.0, 1.3.1 and 1.4.0 appear in source history without separate published installers.

Pack Shack was called Jinxie (or JinxieBot) up to version 1.12.4. Updating from one of those versions keeps your settings, game progress, Claude Code connection and **Start with Windows** choice, and replaces the old program and shortcuts. A taskbar pin for the old app has to be pinned again.

Read the [1.17.0 notes](docs/releases/1.17.0.md), the [1.16.0 notes](docs/releases/1.16.0.md), the [1.15.0 notes](docs/releases/1.15.0.md), the [1.14.3 notes](docs/releases/1.14.3.md), the [1.14.2 notes](docs/releases/1.14.2.md), the [1.14.1 notes](docs/releases/1.14.1.md), the [1.14.0 notes](docs/releases/1.14.0.md), the [1.13.0 notes](docs/releases/1.13.0.md), the [1.7.0 notes](docs/releases/1.7.0.md), the [1.6.0 notes](docs/releases/1.6.0.md), the [1.5.0 notes](docs/releases/1.5.0.md) or the [historical 1.3.0 notes](docs/releases/1.3.0.md).

## Install on Windows 10 or 11 (64-bit)

1. Download the Windows x64 `.exe` from **Assets** on the release page linked in [Source and downloads](#source-and-downloads). The installer is unsigned. Windows SmartScreen may warn about an unknown publisher.
2. In PowerShell, open your download folder and run `Get-FileHash -Algorithm SHA256 -LiteralPath '.\Pack-Shack-Setup-<version>.exe'`, replacing `<version>` with the version in your downloaded filename. Compare the result with the SHA-256 shown for that exact `.exe` in the release’s **Assets**. Stop if they differ. A match confirms file integrity only.

3. Run the installer for your Windows account. No admin rights are needed. **Hide other apps’ pop-up banners** is optional and off by default. Windows still collects notifications and keeps your Do Not Disturb setting. Pack Shack backs up the banner settings first (`%APPDATA%\jinxie-desktop-pet\banner-backup-*.reg`). Restore them from the tray menu or during uninstall. Sign out and back in for all apps to pick up the change.
4. Launch Pack Shack. The first time after installing, a story intro plays: a cut scene of about a minute and a half that introduces Robotown, the Gadget Pack and what they do. Press Esc or **Skip** to skip it, and replay it any time with **Play the story intro** in the right-click or tray menu. It has captions and is silent in quiet hours or when **Voice** is set to Never speak. From then on, a short neon intro plays at start-up. Click or press Esc to skip it. Under **Start-up intro** you can replay it, skip it at Windows sign-in or turn it off. **Voice → Never speak** and quiet hours silence the intro. With **Only for critical events** the music plays but Jinxie's line is shown, not spoken. When the Pack appears, the lead says their signature greeting. Choose whether to [connect Claude Code](#connect-claude-code) when prompted.
5. Drag Jinxie to move him. Hover over the lead or press **Ctrl+Alt+J** for the quick-start gadget ring (play, choose the lead, Bates’s briefing, Neuro’s recap, Options). Right-click a member or the tray icon for **Start with Windows**, **Voice** (always, only for critical events or never), **React to tool errors**, **Reset position** and **Quit**.

To uninstall, open **Settings → Apps** and remove **Pack Shack**. The uninstaller runs the Claude hook removal command, clears the startup entry and offers to restore hidden banners. It also deletes everything Pack Shack saved in `%APPDATA%\jinxie-desktop-pet` (settings, mini-game progress, queues and logs) unless you tick **Keep my settings and game progress**. For a silent uninstall, add `/KEEPSETTINGS` to keep them. If you leave other apps' banners hidden, their backup stays there so you can still restore them. After a reinstall the story intro plays again; after an update it doesn't.

### Local data

Pack Shack needs no account or API key. Queued cards can contain notification text and actions and survive restarts. The daily Pack log stores event metadata such as source, character, priority and project name, without message text. Opening a card can launch another app or website.

### Bee AI sync
If you use a [Bee](https://bee.computer) wearable, the Pack can react to your Bee sync runs. The feature turns itself on only when Bee AI is found on your PC, and stays off otherwise. Pack Shack looks for any of these:
- the Bee CLI (`npm install -g @beeai/cli`)
- Bee connected as an MCP server to Claude Code, Claude Desktop or Codex (`bee mcp connect ...`)
- a Bee capture task's run report (`bee-capture-last-run.json` under `Documents\Codex`)
- a Windows notification from an app named Bee

Pack Shack checks at start-up and every 30 minutes. Override it in the tray menu under **Bee AI sync** (Automatic, Always on, Off).

Neuro reports Bee syncs by default. To pick someone else, use **Bee AI sync → Who reports the Bee sync** in the tray menu. Every member has their own recorded Bee lines. If you pick a member you'd hidden, they come back on screen; in Lead only display, the lead reports everything.

**The alarm.** Whoever reports the sync also speaks up when it's in trouble: no run for 3 hours, or three runs in a row that couldn't save. The card stays in their queue until the sync works again, and the alarm repeats once a day while it doesn't. A sleeping PC doesn't set it off: after a wake or a start, the sync gets 90 minutes to run first. Change the time or turn it off under **Bee AI sync → Sound the alarm if the sync stops** or in Options. It only works while Pack Shack is open.

## The Pack
| Member | Role | Handles by default |
|---|---|---|
| Jinxie | Default lead detective | Claude questions, finished jobs, hellos |
| Bates | Dispatcher (hologram) | Other apps' notifications, daily briefing |
| Hexie | Bouncer | Phishing and spam warnings, permission prompts |
| Gideon | The muscle | Battery, power, sleep and wake, screens, rate limits |
| Neuro | Scout | Network up and down, errors and tool failures, session recap |

### Options dialog

Open **Options…** from the tray menu (or right-click any member), or use the gear on the quick-start gadget ring. Every tray setting is there on its own tab: Voice & sound, The Pack, Who handles what, On watch, Notifications, Bee AI sync, Games & gadgets, and Claude Code & PC. Changes save as you make them, and the tray menu and the dialog always show the same settings, whichever one you use.

![Options dialog, The Pack tab](docs/images/options-pack.png)

Right-click any member (or the tray icon) and open **Gadget Pack** to change the display (lead + guests, Full Pack, lead only), the lead, who is shown, who handles what, hand-offs, banter and quiet hours.

### Other apps' notifications
Each card shows the app's name, the notification's title and its message (turn the text off with **Show what notifications say** in the tray menu). Click a card to open it: Jinxie hands the notification back to the app that sent it, the same way clicking it in Windows would, so apps that support it (Chrome and Edge sites, Teams, Outlook and most modern apps) open that exact message. Apps that don't just open to their main window. A card flagged as phishing or marketing only ever opens the app, never the notification's own link.

The same menu has **Neuro's recap of today**, **Bates's briefing** and **Open the Pack's log folder** (a small daily log of event kinds, no message text).

### What you hear

The default Pack uses bundled ElevenLabs recordings in each character's own voice. There is no stand-in voice, speech synthesis or live ElevenLabs request. A message, sender or error can appear in a bubble or card without being read aloud.

- **Debriefs and Neuro’s wins** play just the recorded opener. Read the details in the bubble.
- **Anything need me?** can add a recorded waiting count or play the all-clear line.
- **Notification batches** can add a count and, for a single recognized source, an app name. The recordings cover Outlook, Teams, Slack, Discord, Gmail, Calendar, Mail, WhatsApp, Phone Link and Zoom. Counts above five use a general phrase.
- **Claude Code** completion and failure events can add a recorded build result when the text clearly mentions a build or test outcome.
- **Hand-offs** use Jinxie’s recorded cues. With another lead, the guest steps in directly.

If no main clip fits or it fails to load, the member plays a personal chime and keeps the reaction’s gesture. A missing extra clip is skipped. Gestures depend on the event, from a wave or celebratory bounce to an alarmed shake or sleepy tilt. Reactions the **Voice** setting doesn't speak stay silent but still show their bubble. With **Only for critical events**, the Pack speaks for Claude Code questions, permission requests and errors, phishing warnings, a critically low battery and notifications that say they are urgent (security alerts, verification codes, action required).

| Member | Chime | Guest entrance |
|---|---|---|
| Jinxie | Three rising sparkle notes | Floats in |
| Bates | Three digital blips | Projects as a hologram |
| Hexie | Two-note doorbell | Hops in |
| Gideon | Low armor clank | Stomps in |
| Neuro | Four-note synth riff | Slides in |

See [cast and entrances](app/cast/cast.js), [lines](app/src/lines.js), [fill-in rules](app/src/phrases.js) and the [recorded lines](app/voice/fill-lines.tsv). Portraits live in `app/cast/<name>/` and `app/portraits/`. To try reactions from the repository root, run `node app\test\send-pack-demo.js` while Pack Shack runs.

### The Pack on watch
The Pack has your back so you don't have to keep checking. One member is **on watch** (Gideon by default) and sorts everything that comes in:

| Pile | What goes there | What happens |
|---|---|---|
| Needs you now | Claude questions, permission prompts, errors, rate limits, finished jobs, phishing, critical battery, notifications that say they're urgent | Spoken right away, card marked with a yellow dot |
| Can wait | Other apps' notifications, Claude idle reminders, low battery, network drops, Bee sync errors | Goes in the queue and into the next debrief |
| Handled | Ads, tool failures Claude retries, lock and unlock, sleep and wake, power and screen changes, Bee syncs | Logged; the debrief says how many |

The **Voice** setting decides what is said out loud. With **Always speak**, the member whose job it is still speaks "can wait" and "handled" items as they land (other apps' notifications are grouped, at most one spoken batch every 20 seconds), and the watch still sorts them into queues and debriefs. With **Only for critical events**, those two piles stay quiet. During a focus mission they always wait quietly.

- **Debriefs**: the one on watch gives one short summary on a daytime schedule you pick (every hour, every two hours, four times a day, or only when you ask), and after you've been away 10 minutes or more. Nothing new means no debrief.
- **Anything need me?** gives the list, or a clear all-clear so you can trust the quiet. When you dismiss the last thing that needed you, the one on watch says all clear on their own.
- **Focus missions** (25, 50 or 90 minutes): Hexie announces it, only "needs you now" gets through (finished jobs wait too), no hand-offs or banter, and the tray shows the minutes left. Hexie cheers at the end and you get a debrief of what came in.
- **Bates steps in** with something grounding ("Nothing is on fire. One thing at a time.") when an error, rate limit or critical battery warning lands, or when three things need you within ten minutes. At most once every fifteen minutes.
- **Neuro's wins** shows what got finished today (jobs per project, focus missions, Bee syncs), and does it on its own when you lock the PC after 5 PM.
- Settings are under **Pack on watch** in the menu. Turn off **Keep watch** to skip the sorting and debriefs. See the [watch recordings](app/voice/watch-lines.tsv).

### Play with the Pack

Open **Play with the Pack** from the tray menu. Collect clues to solve a **Robotown Case File**, or rotate wires to connect the circuit in **Delta Hack**. The desktop Pack steps aside during play. Notifications still enter the queues and log. Close the game for a summary of what waited. When the game room opens, the whole Pack says hi in turn: Jinxie, Bates, Neuro, Hexie and Gideon.

There are ten Robotown Case Files (0001 to 0010), from The Stopped Clocktower to The Stolen Starlight, plus a **Boss Level**: Rabbit Town Case File 0011, The Midnight Moonstone. Inspector Jack of the Rabbit Town Police Department brings it to the Pack, and the suspects (Switchback, Sally Chive and Fortune) each speak up in their own voices before five clues come in. The Boss Level stays locked until you've solved all ten Robotown cases, in any order.

Delta Hack has 22 networks: the first twelve, then ten bigger **Deep Delta** networks with more junctions. Stuck? Spend an **eyejack** on Neuro's **Eyejacker** (button or the E key): his mechanical eyes read the board and snap the next wrong tile into place, locked. You earn 1 eyejack for every network you finish, or 2 if you finished it without using any. Eyejacks stockpile and are saved with your game progress.

**Jinxie's Tune-Up** is his weekly maintenance, with you as his mechanic and best friend. Plug in his back panel, press the calibration buttons in order, tune his ear antennas, find his core's beat and shine his goggles. Slips push up the Loopy-o-meter, and three in one job make him go "silly silly", but there is no clock and no way to lose. He gets loopier each day and is due again after a week. Tune him up every week to build a streak, and finish with a high five, ear scritches or a hug.

## Folders
- `app/` Electron + three.js desktop pet. `app/models/jinxie.glb` is built by the Blender script. Set `JINXIE_MODE=3d` to use it instead of the default portraits. The 3D mode shows a placeholder if the model is missing.
- `blender/build_jinxie.py` builds, rigs and animates Jinxie, exports the glb and renders previews to `renders/`.
- `hooks/` Claude Code hook settings that send events to Pack Shack.

## Build the model
    "C:\Program Files\Blender Foundation\Blender 5.2\blender.exe" -b -P blender\build_jinxie.py -- --save

## Run from source

Use Node.js 24 and npm from the repository root.

    cd app
    npm ci
    npm test
    npm start

## Build the installer

After installing dependencies, run these commands from the repository root with NSIS on your PATH.

    cd app
    npm run dist

This makes `app\dist\Pack-Shack-Setup-<version>.exe`. It needs [NSIS](https://nsis.sourceforge.io) (on Windows install NSIS; on Linux `apt install nsis`). electron-builder packs the app into `dist\win-unpacked`, then `build\make-installer.js` wraps it with `build\pack-shack.nsi`, skinned in Gadget Pack colors with the bitmaps in `build\art` (remake them with `python3 build/art/make-installer-art.py`).

Voice clips with a name in them (`voice\unlock_1.mp3`, `voice\bates_unlock_1.mp3`) are left out of the installer; everyone else hears the general welcome-back line.

## Connect Claude Code
Use the tray menu (**Connected to Claude Code**), or from the repository root run `node hooks\merge-hooks.js`.
This adds HTTP hooks for Notification, Stop, StopFailure, PostToolUseFailure, PermissionRequest and PostToolUse to `%USERPROFILE%\.claude\settings.json` on your PC. Existing settings are backed up to `settings.json.jinxie-backup` before edits. Clear **Connected to Claude Code** to disconnect. The hooks post to `http://127.0.0.1:47800/hook` by default. With Pack Shack running, open `http://127.0.0.1:47800/health` to check the listener.

### Answer permission requests from the desktop
When Claude Code asks for permission, Hexie (or whoever handles **Permission prompts**) shows the whole request with **Allow** and **Deny**.

![Hexie's card with Allow and Deny buttons](docs/images/desktop-answer.png)

- Claude Code's own prompt stays open too, and the first answer counts. If you allow a command there, the card goes once that command has finished.
- **Allow** covers this one request. To allow something from now on, answer in Claude Code.
- Closing the card with **×**, quitting Pack Shack or waiting 10 minutes decides nothing: the prompt is still open in Claude Code.
- Questions with choices and plans to approve are announced as before, and answered in Claude Code. So are requests too long to show in full (they can be denied from the card).
- `claude -p` has no prompt of its own. There, a request that would have been refused right away now waits up to 10 minutes for your click.
- Sessions that were already open may need a restart. To turn the buttons off, clear **Answer Claude's permission requests from the desktop** in the menu or in Options under **Claude Code & PC**.

Test without Claude Code: `node app\test\send-test-events.js` while Pack Shack runs.

## License
The code is yours to read and build. Jinxie, Bates, Hexie, Gideon, Neuro, their art and their voices are characters from the Gadget Pack comics and are not licensed for reuse.
