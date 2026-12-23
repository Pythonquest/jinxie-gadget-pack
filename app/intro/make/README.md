# How the story intro is made

`../story.mp4` is drawn by code from the Pack's own art, so a line, a picture or a timing can be changed and the film made again. Run these from `app/`, with ffmpeg and Python (numpy) installed:

```
python intro/make/timeline.py work
npx electron intro/make/render.js work intro/story.mp4
```

- `lines.tsv`: the script and each character's ElevenLabs voice. `audio/` holds the recordings, their word timings and the two music tracks. "Wally" has to rhyme with "Pally", so the text sent to ElevenLabs spells it in IPA (`pally /ˈwæliz/`); the captions come from `audio/words.json`.
- `timeline.py`: lays the lines out in time, makes the sound effects and mixes the sound.
- `scene.js`: the shots, in order. `lib.js`: the pixel font, talking portraits, beam-ins and other drawing helpers.
- `render.js`: draws each frame at 640x360, scales it up three times and encodes it. Add `--stills=12,30.5` and a folder name to get single frames instead.
- `art/`: the full-body figures from the height comparison chart (Bates is from "Bates hologram panels with projector drones.png", the sheet for how she looks) and the planet from the first page of the comic.

None of this folder goes into the installer.
