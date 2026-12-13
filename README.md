[![JinxieBot — The Gadget Pack Desktop Companions](app/assets/JinxieBot-neon-hologram-team.png)](https://github.com/Pythonquest/jinxie-gadget-pack/blob/main/app/assets/JinxieBot-1.0.0-Demo.mp4)

# JinxieBot

Jinxie and the rest of the Gadget Pack (Bates, Hexie, Gideon, Neuro) as floating desktop pets that speak Claude Code notifications.

## Video demo

https://github.com/user-attachments/assets/1c90d2a8-e3eb-4f27-a882-65f5966347b8

## Install (Windows 10 or 11, 64-bit)
1. Download **Jinxie-Setup-1.5.0.exe** (from the Releases page) and run it. No admin rights are needed; it installs for your Windows account only.
   Windows SmartScreen may say the app is from an unknown publisher (it isn't code-signed yet): click **More info**, then **Run anyway**.
2. Jinxie starts with a short intro (neon title card, a music sting, then Jinxie: "The Gadget Pack has got your back!"). Click or press Esc to skip it; turn it off or skip it at Windows sign-in from the tray menu (**Start-up intro**). Then he asks once whether to **connect to Claude Code**. Say yes and he'll speak up when Claude Code asks a question, finishes a job or hits an error. You can change this later from the tray menu (**Connected to Claude Code**).
3. The installer also asks whether to **hide other apps' pop-up banners**, so the Gadget Pack announces new notifications instead of Windows popping them up. It's off unless you say yes. Notifications stay on and still collect in the notification center, Do Not Disturb isn't touched, and your settings are backed up first (`%APPDATA%\jinxie-desktop-pet\banner-backup-*.reg`). Turn banners back on from the tray menu (**Hide other apps' pop-up banners**) or when you uninstall. The change shows fully after you sign out and back in.
4. Right-click Jinxie or the tray icon for everything else: **Start with Windows**, Mute, the Gadget Pack options, Quit.

Uninstall from Windows Settings > Apps. The uninstaller also takes Jinxie's hooks back out of Claude Code's settings and offers to turn pop-up banners back on. Your Jinxie settings in `%APPDATA%\jinxie-desktop-pet` are kept in case you reinstall.

Nothing leaves your PC: no account, no API keys, no tracking. The voices are recordings bundled with the app; when no recording fits, a character plays their own chime instead (never a generic computer voice).

### Bee AI sync
If you use a [Bee](https://bee.computer) wearable, the Pack can react to your Bee sync runs. The feature turns itself on only when Bee AI is found on your PC, and stays off otherwise. Jinxie looks for any of these:
- the Bee CLI (`npm install -g @beeai/cli`)
- Bee connected as an MCP server to Claude Code, Claude Desktop or Codex (`bee mcp connect ...`)
- a Bee capture task's run report (`bee-capture-last-run.json` under `Documents\Codex`)
- a Windows notification from an app named Bee

She checks at start-up and every 30 minutes. Override it in the tray menu under **Bee AI sync** (Automatic, Always on, Off).

## The Pack
| Member | Role | Handles by default |
|---|---|---|
| Jinxie | Lead detective (always on screen) | Claude questions, finished jobs, hellos |
| Bates | Dispatcher (hologram) | Other apps' notifications, daily briefing |
| Hexie | Bouncer | Phishing and spam warnings, permission prompts |
| Gideon | The muscle | Battery, power, sleep and wake, screens, rate limits |
| Neuro | Scout | Network up and down, errors and tool failures, session recap |

Right-click any member (or the tray icon) and open **Gadget Pack** to change the display (lead + guests, Full Pack, lead only), the lead, who is shown, who handles what, hand-offs, banter and quiet hours.
### Other apps' notifications
Each card shows the app's name, the notification's title and its message (turn the text off with **Show what notifications say** in the tray menu). Click a card to open it: Jinxie hands the notification back to the app that sent it, the same way clicking it in Windows would, so apps that support it (Chrome and Edge sites, Teams, Outlook and most modern apps) open that exact message. Apps that don't just open to their main window. A card flagged as phishing or marketing only ever opens the app, never the notification's own link.

The same menu has **Neuro's recap of today**, **Bates's briefing** and **Open the Pack's log folder** (a small daily log of event kinds, no message text).

- `cast/cast.js` holds the cast: looks, entrances, expressions and default roles. Portraits are in `cast/<name>/` (Jinxie's stay in `portraits/`).
- `src/lines.js` holds everyone's lines.
- **Recorded voices only.** The Pack never uses a generic or text-to-speech voice. Each member speaks only recorded clips in their own ElevenLabs voice. Live details (message text, sender, error text, debrief counts) show in the speech bubble. Short recorded fill-in pieces in `src/phrases.js` let a member say a few live details in their own voice: how many came in ("Two new ones!"), which app ("From Outlook!", for Outlook, Teams, Slack, Discord, Gmail, Calendar, Mail, WhatsApp, Phone Link and Zoom), how many things are waiting on you, and whether a build or test run passed or failed. When no clip fits, or a clip isn't on disk yet, the member plays their own chime with a gesture instead. `voice/fill-lines.tsv` lists the pieces to record.
- Try it: `node app\test\send-pack-demo.js` while the app runs.

### The Pack on watch
The Pack has your back so you don't have to keep checking. One member is **on watch** (Gideon by default) and sorts everything that comes in:

| Pile | What goes there | What happens |
|---|---|---|
| Needs you now | Claude questions, permission prompts, errors, rate limits, finished jobs, phishing, critical battery, notifications that say they're urgent | Spoken right away, card marked with a yellow dot |
| Can wait | Other apps' notifications, Claude idle reminders, low battery, network drops, Bee sync errors | Goes in the queue quietly and into the next debrief |
| Handled | Ads, tool failures Claude retries, lock and unlock, sleep and wake, power and screen changes, Bee syncs | Only logged; the debrief says how many |

- **Debriefs**: the one on watch gives one short summary at the times you pick (every hour, every two hours, four times a day, or only when you ask), and after you've been away 10 minutes or more. Nothing new means no debrief.
- **Anything need me?** gives the list, or a clear all-clear so you can trust the quiet. When you dismiss the last thing that needed you, the one on watch says all clear on their own.
- **Focus missions** (25, 50 or 90 minutes): Hexie announces it, only "needs you now" gets through (finished jobs wait too), no hand-offs or banter, and the tray shows the minutes left. Hexie cheers at the end and you get a debrief of what came in.
- **Bates steps in** with something grounding ("Nothing is on fire. One thing at a time.") when an error or rate limit lands, or when three things need you within ten minutes. At most once every fifteen minutes.
- **Neuro's wins** reads back what got finished today (jobs per project, focus missions, Bee syncs), and does it on its own when you lock the PC after 5 PM.
- Settings are under **Pack on watch** in the menu. Turn off **Keep watch** to get every event out loud like before. `voice/watch-lines.tsv` lists the new lines for recording.

## Folders
- `app/` Electron + three.js desktop pet. `app/models/jinxie.glb` is built by the Blender script; without it a placeholder Jinxie is shown.
- `blender/build_jinxie.py` builds, rigs and animates Jinxie, exports the glb and renders previews to `renders/`.
- `hooks/` Claude Code hook settings that send events to Jinxie.

## Build the model
    "C:\Program Files\Blender Foundation\Blender 5.2\blender.exe" -b -P blender\build_jinxie.py -- --save

## Run from source
    cd app
    npm install
    npm start
    npm test

## Build the installer
    cd app
    npm run dist
This makes `app\dist\Jinxie-Setup-<version>.exe`. It needs [NSIS](https://nsis.sourceforge.io) (on Windows install NSIS; on Linux `apt install nsis`). electron-builder packs the app into `dist\win-unpacked`, then `build\make-installer.js` wraps it with `build\jinxie.nsi`, skinned in Gadget Pack colors with the bitmaps in `build\art` (remake them with `python3 build/art/make-installer-art.py`).
Voice clips with a name in them (`voice\unlock_1.mp3`, `voice\bates_unlock_1.mp3`) are left out of the installer; everyone else hears the general welcome-back line.

Right-click the tray icon for Mute, React to tool errors, Reset position and Quit. Drag Jinxie to move him.

## Connect Claude Code
Use the tray menu (**Connected to Claude Code**), or from source run `node hooks\merge-hooks.js`.
This adds HTTP hooks for Notification, Stop, StopFailure and PostToolUseFailure to `%USERPROFILE%\.claude\settings.json` (a backup is saved next to it). If Jinxie isn't running, the hooks fail silently and Claude Code carries on.

Test without Claude Code: `node app\test\send-test-events.js` while Jinxie runs.

Voices were made with ElevenLabs and are bundled as mp3 files; the app never calls ElevenLabs.

## License
The code is yours to read and build. Jinxie, Bates, Hexie, Gideon, Neuro, their art and their voices are characters from the Gadget Pack comics and are not licensed for reuse.
