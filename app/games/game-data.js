// Mini-game content: the Robotown Case Files and every recorded line the gang says while you play.
// Plain data, loaded by the game window (<script>) and by Node (tests, the recording list).
// Every spoken line has its own recorded clip in voice/<clip>.mp3, in that member's own voice.
// `tts` (when present) is what was sent to the voice model; `text` is what the bubble shows.
// `unrecorded` marks a line whose clip isn't made yet: the speaker plays their chime and the bubble shows the words.
// Record it, drop the mp3 in voice/ and take the mark off (the tests check the two agree).
(function (root) {
  // ---------- Robotown Case Files ----------
  // Each case: Bates brings it, each member finds one clue, you accuse one of three suspects.
  // The clues together rule out two suspects and point at the third.
  const CASES = [
    {
      no: '0001', name: 'The Stopped Clocktower', culprit: 'tickwell',
      intro: { clip: 'cf0001_intro', who: 'bates', face: 'explaining',
        text: 'Robotown Case File 0001: The Stopped Clocktower. The town clock froze at 3:14 this morning, and its brass mainspring is gone.',
        tts: 'Robotown Case File zero zero zero one. The Stopped Clocktower. The town clock froze at three fourteen this morning, and its brass mainspring is gone.' },
      suspects: [
        { id: 'tickwell', name: 'Tickwell', art: 'suspect_tickwell', bio: 'Retired clock-repair bot. Climbs on magnet feet and hums in perfect time.' },
        { id: 'vendra', name: 'Vendra', art: 'suspect_vendra', bio: 'Vending-machine bot who runs the all-night noodle stand. Rolls on four squeaky wheels.' },
        { id: 'zip7', name: 'Zip-7', art: 'suspect_zip7', bio: 'Pocket-sized courier drone. Zips parcels across the rooftops all night.' },
      ],
      clues: [
        { clip: 'cf0001_clue_jinxie', who: 'jinxie', face: 'hologram', short: 'Nobody used the tower door. The thief climbed the wall.',
          text: 'Jinxie hacked the tower\'s door log. Nobody used the door all night, so our thief climbed right up the wall, neh?' },
        { clip: 'cf0001_clue_hexie', who: 'hexie', face: 'surprised', short: 'Magnet-feet scuffs by the clock face.',
          text: 'Golly! There are little round scuff marks all around the clock face. Like magnet feet, willikers!' },
        { clip: 'cf0001_clue_gideon', who: 'gideon', face: 'thinking', short: 'The spring weighs 40 kg. Too heavy for a tiny drone.',
          text: 'Um, that mainspring weighs forty kilos. I lifted the spare. A tiny drone could never carry it.' },
        { clip: 'cf0001_clue_neuro', who: 'neuro', face: 'talking', short: 'Someone was humming in perfect time at 3:14.',
          text: 'Dude, my mics caught somebody humming up there at 3:14. Perfect rhythm, not one beat off, brah.',
          tts: 'Dude, my mics caught somebody humming up there at three fourteen. Perfect rhythm, not one beat off, brah.' },
      ],
      solved: { clip: 'cf0001_solved', who: 'jinxie', face: 'cheering',
        text: 'Tickwell did it! He stopped the clock so folks would finally notice it needed a tune-up. Now he\'s fixin\' it, sure as sure!' },
    },
    {
      no: '0002', name: 'The Neon Nabbing', culprit: 'patty',
      intro: { clip: 'cf0002_intro', who: 'bates', face: 'explaining',
        text: 'Robotown Case File 0002: The Neon Nabbing. The Glowworm Diner\'s famous neon sign vanished last night, right off the roof.',
        tts: 'Robotown Case File zero zero zero two. The Neon Nabbing. The Glowworm Diner\'s famous neon sign vanished last night, right off the roof.' },
      suspects: [
        { id: 'lumen', name: 'Lumen', art: 'suspect_lumen', bio: 'Streetlamp bot bolted to the sidewalk outside. Grumbles that the sign outshines him.' },
        { id: 'patty', name: 'Patty Flip', art: 'suspect_patty', bio: 'The diner\'s grill bot. Works the kitchen, saves her tips, dreams big.' },
        { id: 'scrapjaw', name: 'Scrapjaw', art: 'suspect_scrapjaw', bio: 'Junkyard crane bot with a giant magnet claw. Collects anything shiny.' },
      ],
      clues: [
        { clip: 'cf0002_clue_hexie', who: 'hexie', face: 'serious', short: 'Scrapjaw crushed cans at the junkyard all night.',
          text: 'Golly, I checked the junkyard gate. Scrapjaw was crushin\' cans from ten \'til two. Never left!' },
        { clip: 'cf0002_clue_gideon', who: 'gideon', face: 'pondering', short: 'The bolts were undone from the kitchen window.',
          text: 'The sign\'s bolts were undone from the inside. Um, from the kitchen window. Nobody on the sidewalk could reach.' },
        { clip: 'cf0002_clue_neuro', who: 'neuro', face: 'adjust', short: 'Grill sizzle in the background of the recording.',
          text: 'Brah, I recorded the sign coming down. Listen close: there\'s grill sizzle in the background!' },
        { clip: 'cf0002_clue_jinxie', who: 'jinxie', face: 'smug', short: 'A repair order paid for with diner tip money.',
          text: 'Jinxie found a repair order! One neon sign, make it extra glowy, paid with diner tip money. Hmm, neh?' },
      ],
      solved: { clip: 'cf0002_solved', who: 'jinxie', face: 'laughing',
        text: 'Patty Flip! She sneaked the sign out for a surprise upgrade. Now the Glowworm glows twice as bright, really truly!' },
    },
    {
      no: '0003', name: 'The Jukebox Ghost', culprit: 'mopsy',
      intro: { clip: 'cf0003_intro', who: 'bates', face: 'pondering',
        text: 'Robotown Case File 0003: The Jukebox Ghost. Every midnight, the jukebox at the Static Lounge plays nothing but slow songs, all by itself.',
        tts: 'Robotown Case File zero zero zero three. The Jukebox Ghost. Every midnight, the jukebox at the Static Lounge plays nothing but slow songs, all by itself.' },
      suspects: [
        { id: 'wobble', name: 'DJ Wobble', art: 'suspect_wobble', bio: 'A rival DJ bot with a bass-speaker belly. Wants the Lounge\'s Friday slot.' },
        { id: 'mopsy', name: 'Mopsy', art: 'suspect_mopsy', bio: 'Night-shift cleaning bot. Mops the floor after closing, all alone.' },
        { id: 'ampere', name: 'Ampere', art: 'suspect_ampere', bio: 'The Lounge\'s speaker-tower bot. Bolted to the stage, loves a crowd.' },
      ],
      clues: [
        { clip: 'cf0003_clue_hexie', who: 'hexie', face: 'determined', short: 'DJ Wobble left at ten. The songs start at midnight.',
          text: 'I run the door, and golly, DJ Wobble left at ten sharp. Those songs don\'t start \'til midnight.' },
        { clip: 'cf0003_clue_neuro', who: 'neuro', face: 'thinking', short: 'The songs were picked on the jukebox\'s own keypad.',
          text: 'Dude, the songs were punched in on the jukebox\'s own keypad. Somebody was standing right there.' },
        { clip: 'cf0003_clue_gideon', who: 'gideon', face: 'focused', short: 'Ampere is bolted to the stage, far from the jukebox.',
          text: 'Ampere is bolted to the stage. Um, I checked the bolts. He can\'t get across the room to the jukebox.' },
        { clip: 'cf0003_clue_jinxie', who: 'jinxie', face: 'surprised', short: 'Soap bubbles stuck in the keypad.',
          text: 'Whoa! Jinxie found soap bubbles stuck in the keypad. Squeaky clean fingerprints, neh?' },
      ],
      solved: { clip: 'cf0003_solved', who: 'jinxie', face: 'wink_thumbsup',
        text: 'It was Mopsy! She plays slow songs so she can dance with her mop. So now the whole Pack dances with her on Fridays!' },
    },
    {
      no: '0004', name: 'The Midnight Chorus', culprit: 'patchnotes',
      intro: { clip: 'cf0004_intro', who: 'bates', face: 'wonder',
        text: 'Robotown Case File 0004: The Midnight Chorus. At midnight, every streetlamp in Robotown started singing the same song.',
        tts: 'Robotown Case File zero zero zero four. The Midnight Chorus. At midnight, every streetlamp in Robotown started singing the same song.' },
      suspects: [
        { id: 'cantata', name: 'Cantata', art: 'suspect_cantata', bio: 'Old analog choir bot with a big voice. No wireless at all, only a tape deck.' },
        { id: 'volt', name: 'Grid Boss Volt', art: 'suspect_volt', bio: 'Runs the power plant. Controls every lamp\'s power switch.' },
        { id: 'patchnotes', name: 'Patch Notes', art: 'suspect_patchnotes', bio: 'Update-delivery bot. Fast, friendly, and famous for typos.' },
      ],
      clues: [
        { clip: 'cf0004_clue_jinxie', who: 'jinxie', face: 'hologram', short: 'The song came in a wireless firmware update.',
          text: 'Jinxie dug into the lamp firmware. That song arrived in a wireless update, version four oh four!' },
        { clip: 'cf0004_clue_gideon', who: 'gideon', face: 'content', short: 'Volt was at the power plant all night, with Gideon.',
          text: 'Volt was at the power plant all night. I was there too, um, fixing a turbine. He never left.' },
        { clip: 'cf0004_clue_hexie', who: 'hexie', face: 'smug', short: 'The update was signed P.N. and full of typos.',
          text: 'Willikers! The update was signed P.N., and it was spelled all wrong. Singging, with two g\'s!' },
        { clip: 'cf0004_clue_neuro', who: 'neuro', face: 'oh', short: 'It\'s Cantata\'s demo song. She mailed the tape out.',
          text: 'Bro, I know this song. It\'s Cantata\'s demo! She mailed the tape to somebody who delivers stuff.' },
      ],
      solved: { clip: 'cf0004_solved', who: 'jinxie', face: 'laughing',
        text: 'Patch Notes! He bundled Cantata\'s demo into the lamp update by mistake. Now Robotown has a midnight concert every week, oh poopie, it\'s catchy!' },
    },
    {
      no: '0005', name: 'The Power Cell Pinch', culprit: 'sparky',
      intro: { clip: 'cf0005_intro', who: 'bates', face: 'attentive',
        text: 'Robotown Case File 0005: The Power Cell Pinch. Gideon\'s spare power cell has disappeared from Pack headquarters.',
        tts: 'Robotown Case File zero zero zero five. The Power Cell Pinch. Gideon\'s spare power cell has disappeared from Pack headquarters.' },
      suspects: [
        { id: 'wattsworth', name: 'Sir Wattsworth', art: 'suspect_wattsworth', bio: 'A very proper butler bot who serves tea next door. Tall and stately.' },
        { id: 'gail', name: 'Gizmo Gail', art: 'suspect_gail', bio: 'Tinkerer from the workshop next door. Always borrowing parts.' },
        { id: 'sparky', name: 'Sparky', art: 'suspect_sparky', bio: 'A tiny robo-pup who loves shiny things and digging in the park.' },
      ],
      clues: [
        { clip: 'cf0005_clue_hexie', who: 'hexie', face: 'oh', short: 'Only the little pet flap opened, never the front door.',
          text: 'Golly, the front door never opened last night. Only the little pet flap at the bottom!' },
        { clip: 'cf0005_clue_neuro', who: 'neuro', face: 'cool', short: 'Gail was on camera building a toaster all night.',
          text: 'Dude, Gail\'s workshop cam shows her building a toaster all night. A really good toaster, honestly.' },
        { clip: 'cf0005_clue_gideon', who: 'gideon', face: 'shy', short: 'Wattsworth is far too tall for the pet flap.',
          text: 'Sir Wattsworth is taller than me. Um, he\'d never fit through a pet flap.' },
        { clip: 'cf0005_clue_jinxie', who: 'jinxie', face: 'determined', short: 'The cell\'s signal is buried in the park. Paw prints!',
          text: 'Jinxie tracked the cell\'s signal. It\'s buried in the park, with teeny paw prints all the way there, neh?' },
      ],
      solved: { clip: 'cf0005_solved', who: 'jinxie', face: 'cheering',
        text: 'Sparky buried it like a bone! Gideon traded him a squeaky toy, and now Sparky\'s an honorary Pack pup!' },
    },
    {
      no: '0006', name: 'The Vanishing Victory Cup', culprit: 'polly',
      intro: { clip: 'cf0006_intro', who: 'bates', face: 'explaining',
        text: 'Robotown Case File 0006: The Vanishing Victory Cup. The Robo-Rally trophy vanished from the town hall balcony, the night before the big race.',
        tts: 'Robotown Case File zero zero zero six. The Vanishing Victory Cup. The Robo-Rally trophy vanished from the town hall balcony, the night before the big race.' },
      suspects: [
        { id: 'turbo', name: 'Turbo Tread', art: 'suspect_turbo', bio: 'Three-time Robo-Rally champ. Rolls on big tank treads and never stops bragging.' },
        { id: 'polly', name: 'Polly Polish', art: 'suspect_polly', bio: 'Town hall\'s cleaning bot. Telescoping arms, a buffing pad, and a love of shine.' },
        { id: 'glint', name: 'Glint', art: 'suspect_glint', bio: 'A magpie drone who collects anything sparkly. Famous for "finding" spoons.' },
      ],
      clues: [
        { clip: 'cf0006_clue_jinxie', who: 'jinxie', face: 'hologram', short: 'The display alarm was switched off with a staff code.',
          text: 'Jinxie peeked at the alarm log. Somebody switched it off with a town hall staff code, neh? An inside job!' },
        { clip: 'cf0006_clue_hexie', who: 'hexie', face: 'serious', short: 'Glint was stuck in the repair shop with a bent wing.',
          text: 'Golly, Glint\'s got an alibi. Bent wing, stuck in the repair shop all night. I saw the ticket!' },
        { clip: 'cf0006_clue_gideon', who: 'gideon', face: 'thinking', short: 'Treads can\'t climb the balcony stairs. Long arms reached it.',
          text: 'Um, the balcony only has a spiral staircase. Treads can\'t climb it. Something with really long arms reached up.' },
        { clip: 'cf0006_clue_neuro', who: 'neuro', face: 'talking', short: 'Squeak-squeak buffing sounds at midnight.',
          text: 'Dude, my mics picked up a squeak, squeak, squeak at midnight. Like somebody buffing metal real hard.' },
      ],
      solved: { clip: 'cf0006_solved', who: 'jinxie', face: 'cheering',
        text: 'Polly Polish! She borrowed the cup to make it extra shiny for the race. Now it sparkles so bright, Glint wants a turn, really truly!' },
    },
    {
      no: '0007', name: 'The Flower Bed Downpour', culprit: 'sprout',
      intro: { clip: 'cf0007_intro', who: 'bates', face: 'curious',
        text: 'Robotown Case File 0007: The Flower Bed Downpour. All week it has rained on the park, and nowhere else in Robotown.',
        tts: 'Robotown Case File zero zero zero seven. The Flower Bed Downpour. All week it has rained on the park, and nowhere else in Robotown.' },
      suspects: [
        { id: 'nimbus', name: 'Nimbus', art: 'suspect_nimbus', bio: 'The weather tower bot. Makes the forecast, and sometimes the weather.' },
        { id: 'sprout', name: 'Sprout', art: 'suspect_sprout', bio: 'The park\'s gardener bot. Hums to the tulips and carries a tablet everywhere.' },
        { id: 'boltjr', name: 'Bolt Jr.', art: 'suspect_boltjr', bio: 'A mischievous kid bot with a squirt-gun arm and a big grin.' },
      ],
      clues: [
        { clip: 'cf0007_clue_gideon', who: 'gideon', face: 'serious', short: 'Nimbus\'s controls were locked for repairs all week.',
          text: 'I locked the weather tower\'s controls for repairs on Monday. Um, Nimbus couldn\'t change a thing all week.' },
        { clip: 'cf0007_clue_hexie', who: 'hexie', face: 'smug', short: 'Bolt Jr. was away at science camp all week.',
          text: 'Willikers, Bolt Jr. has been at science camp all week. I waved his bus off myself!' },
        { clip: 'cf0007_clue_jinxie', who: 'jinxie', face: 'thinking', short: 'The rain command came from a tablet with soil in the port.',
          text: 'Jinxie traced the rain command. It came from a tablet with soil stuck in its charging port. Muddy fingers, neh?' },
        { clip: 'cf0007_clue_neuro', who: 'neuro', face: 'surprised', short: 'It only rains on the flower beds, down to the inch.',
          text: 'Brah, I mapped the rain. It only falls on the flower beds, down to the inch. The lawn is bone dry!' },
      ],
      solved: { clip: 'cf0007_solved', who: 'jinxie', face: 'laughing',
        text: 'It was Sprout! The tulips were thirsty, so she ordered up some rain. Now the park has sprinklers, and the tulips are taller than Gideon!' },
    },
    {
      no: '0008', name: 'The Silent Arcade', culprit: 'hush',
      intro: { clip: 'cf0008_intro', who: 'bates', face: 'pondering',
        text: 'Robotown Case File 0008: The Silent Arcade. Every night at nine, every game at Pixel Palace goes completely quiet.',
        tts: 'Robotown Case File zero zero zero eight. The Silent Arcade. Every night at nine, every game at Pixel Palace goes completely quiet.' },
      suspects: [
        { id: 'hush', name: 'Hush', art: 'suspect_hush', bio: 'The library bot next door. Gentle, tidy, and very fond of quiet.' },
        { id: 'cassidy', name: 'Coin-Op Cassidy', art: 'suspect_cassidy', bio: 'The arcade\'s change machine. Jingly, chatty, plugged into the wall.' },
        { id: 'bleep', name: 'Bleep', art: 'suspect_bleep', bio: 'A retro game bot who just lost his high score. A very sore loser.' },
      ],
      clues: [
        { clip: 'cf0008_clue_hexie', who: 'hexie', face: 'determined', short: 'Bleep was banned at the door all week for sulking.',
          text: 'I\'m on the door at Pixel Palace, and golly, Bleep\'s been banned all week for sulkin\'. He never got in.' },
        { clip: 'cf0008_clue_gideon', who: 'gideon', face: 'focused', short: 'Cassidy\'s cord only reaches the counter.',
          text: 'Cassidy\'s power cord only reaches the counter. Um, the sound panel is all the way in the back.' },
        { clip: 'cf0008_clue_jinxie', who: 'jinxie', face: 'smug', short: 'The sound drops at nine on the dot: library quiet hours.',
          text: 'The sound drops at nine on the dot, every night. Hmm, isn\'t that when library quiet hours start, neh?' },
        { clip: 'cf0008_clue_neuro', who: 'neuro', face: 'oh', short: 'A soft "shhh" right before the sound cuts out.',
          text: 'Dude, listen. Right before the sound cuts out, there\'s this tiny, polite little shhh.' },
      ],
      solved: { clip: 'cf0008_solved', who: 'jinxie', face: 'wink_thumbsup',
        text: 'Hush did it! She turned the games down so the baby robo-kittens next door could nap. Now the arcade has headphones, and the kittens sleep sound as sound!' },
    },
    {
      no: '0009', name: 'The Topsy-Turvy Signs', culprit: 'flip',
      intro: { clip: 'cf0009_intro', who: 'bates', face: 'wonder',
        text: 'Robotown Case File 0009: The Topsy-Turvy Signs. Overnight, every street sign on Main Street was turned upside down.',
        tts: 'Robotown Case File zero zero zero nine. The Topsy-Turvy Signs. Overnight, every street sign on Main Street was turned upside down.' },
      suspects: [
        { id: 'flip', name: 'Flip', art: 'suspect_flip', bio: 'An acrobat bot from the gym. Walks on her hands more than her feet.' },
        { id: 'mapsy', name: 'Mapsy', art: 'suspect_mapsy', bio: 'A tour-guide bot with a map screen for a face. Never, ever gets lost.' },
        { id: 'crank', name: 'Crank', art: 'suspect_crank', bio: 'A grumpy construction crane bot with a giant hook and no patience.' },
      ],
      clues: [
        { clip: 'cf0009_clue_neuro', who: 'neuro', face: 'adjust', short: 'Hup! Hup! Handsprings bouncing down Main Street.',
          text: 'My mics caught it, bro: hup, hup, boing! Somebody doing handsprings all the way down Main Street.' },
        { clip: 'cf0009_clue_gideon', who: 'gideon', face: 'worried', short: 'Mapsy got lost twice and reported the signs first.',
          text: 'Mapsy got lost twice last night, um, because of the signs. She was the one who reported it. She looked so upset.' },
        { clip: 'cf0009_clue_hexie', who: 'hexie', face: 'oh', short: 'Crank was parked at the building site, dust untouched.',
          text: 'Golly, Crank was parked at the building site all night. There\'s a layer of dust on him nobody disturbed!' },
        { clip: 'cf0009_clue_jinxie', who: 'jinxie', face: 'surprised', short: 'The bolts were turned by hand. No tools at all.',
          text: 'Whoa! Every bolt was turned by hand. No wrench marks at all. Somebody\'s got strong, nimble fingers, neh?' },
      ],
      solved: { clip: 'cf0009_solved', who: 'jinxie', face: 'laughing',
        text: 'It was Flip! She walks on her hands, so she flipped the signs to read \'em. Now Main Street has two-way signs, right side up and upside down!' },
    },
    {
      no: '0010', name: 'The Stolen Starlight', culprit: 'doze',
      intro: { clip: 'cf0010_intro', who: 'bates', face: 'serene',
        text: 'Robotown Case File 0010: The Stolen Starlight. The planetarium\'s star projector disappeared during last night\'s meteor shower.',
        tts: 'Robotown Case File zero zero one zero. The Stolen Starlight. The planetarium\'s star projector disappeared during last night\'s meteor shower.' },
      suspects: [
        { id: 'orbit', name: 'Orbit', art: 'suspect_orbit', bio: 'The observatory\'s telescope bot. Knows every star by name.' },
        { id: 'doze', name: 'Doze', art: 'suspect_doze', bio: 'A night-light bot from the kids\' hospital. Soft glow, softer voice.' },
        { id: 'ratchet', name: 'Ratchet', art: 'suspect_ratchet', bio: 'A scrapyard trader bot. Will swap you anything for anything.' },
      ],
      clues: [
        { clip: 'cf0010_clue_hexie', who: 'hexie', face: 'serious', short: 'Ratchet worked the swap meet all night.',
          text: 'I worked the door at the swap meet last night. Ratchet was haggling at his table \'til sunrise, willikers!' },
        { clip: 'cf0010_clue_gideon', who: 'gideon', face: 'wistful', short: 'Orbit watched the meteor shower with Gideon on the roof.',
          text: 'Orbit was with me on the observatory roof, watching the meteor shower. Um, all night. It was really pretty.' },
        { clip: 'cf0010_clue_neuro', who: 'neuro', face: 'thinking', short: 'A trail of glow-in-the-dark star stickers.',
          text: 'Dude, there\'s a trail of glow-in-the-dark star stickers out the back door. The kind they give out at the hospital.' },
        { clip: 'cf0010_clue_jinxie', who: 'jinxie', face: 'hologram', short: 'The projector pinged from the kids\' hospital at midnight.',
          text: 'Jinxie found the projector\'s tracker! It pinged from the kids\' hospital at midnight, neh?' },
      ],
      solved: { clip: 'cf0010_solved', who: 'jinxie', face: 'cheering',
        text: 'Doze borrowed it to put stars over the sick kiddos\' beds. So now the planetarium does a star show at the hospital every week. Hanamaru, Doze!' },
    },
    {
      // BOSS LEVEL: Inspector Jack of the Rabbit Town Police Department brings the case.
      // Bates opens, Jack lays it out, each suspect makes a statement, then five clues (Bates finds one too).
      no: '0011', boss: true, town: 'Rabbit Town', name: 'The Midnight Moonstone', culprit: 'fortune', guest: 'jack',
      brief: { clip: 'cf0011_boss_bates', who: 'bates', face: 'explaining',
        text: 'Heads up, Pack. This one\'s a boss level. Inspector Jack of the Rabbit Town Police Department is here, and he asked for us by name.' },
      intro: { clip: 'cf0011_intro', who: 'jack',
        text: 'Rabbit Town Case File 0011. The Midnight Moonstone. At the Moon Festival gala, the lights went out for ninety seconds. When they came back on, the Moonstone was gone, and Switchback\'s calling card was sitting in the empty case.',
        tts: 'Rabbit Town Case File zero zero one one. The Midnight Moonstone. At the Moon Festival gala, the lights went out for ninety seconds. When they came back on, the Moonstone was gone, and Switchback\'s calling card was sitting in the empty case.' },
      suspects: [
        { id: 'switchback', name: 'Switchback', art: 'suspect_switchback', bio: 'Reformed ex-thief. Says he has been straight for two years. That calling card used to be his trademark.',
          say: { clip: 'cf0011_say_switchback', who: 'switchback', text: 'I\'ve been straight for two years, Inspector. Yeah, I was at the gala. But somebody wants you looking at me real hard.' } },
        { id: 'sally', name: 'Sally Chive', art: 'suspect_sally', bio: 'Plucky reporter for the Rabbit Town Daily. Never goes anywhere without her camera drone.',
          say: { clip: 'cf0011_say_sally', who: 'sally', text: 'Sally Chive, Rabbit Town Daily! My drone was streaming the gala live all night long. Check the footage, I dare you!' } },
        { id: 'fortune', name: 'Fortune', art: 'suspect_fortune', bio: 'Shady regular on the gala circuit. Sunglasses day and night, and luck that never seems to run out.',
          say: { clip: 'cf0011_say_fortune', who: 'fortune', text: 'Me? I only came for the music, darling. Luck just has a way of finding me.' } },
      ],
      clues: [
        { clip: 'cf0011_clue_hexie', who: 'hexie', face: 'surprised', short: 'The calling card is printed. Switchback drew his by hand.',
          text: 'Golly, look at this calling card! It\'s printed. Switchback always drew his by hand, every single one. Somebody copied it!' },
        { clip: 'cf0011_clue_neuro', who: 'neuro', face: 'thinking', short: 'Eyejacker: the lock was opened with the real code, not picked.',
          text: 'Dude, I eyejacked the display lock from clear across the hall. Not one scratch. Somebody punched in the real code, brah. And Switchback always picked his locks.' },
        { clip: 'cf0011_clue_gideon', who: 'gideon', face: 'pondering', short: 'Bare paw prints by the case. No boot treads.',
          text: 'Um, there are paw prints in the dust right by the case. Bare paws. No boot treads at all.' },
        { clip: 'cf0011_clue_jinxie', who: 'jinxie', face: 'hologram', short: 'Sally\'s stream: she danced through the blackout. Someone in sunglasses slipped by.',
          text: 'Jinxie hacked Sally\'s drone stream! She was on the dance floor the whole blackout. And lookie, somebody in sunglasses slippin\' past the Moonstone room, neh?' },
        { clip: 'cf0011_clue_bates', who: 'bates', face: 'pondering', short: 'Only gala patrons had the display code. Fortune is a patron.',
          text: 'I checked the museum records. Only the gala\'s patrons were given the display code. And one of those patrons is Fortune.' },
      ],
      solved: { clip: 'cf0011_solved', who: 'jinxie', face: 'cheering',
        text: 'Fortune did it! She used her patron code, slipped in during the blackout, and left a fake card to frame Switchback. No luck\'s gettin\' her out of this one, sure as sure!' },
      thanks: { clip: 'cf0011_thanks_jack', who: 'jack',
        text: 'Fine work, Gadget Pack. The Moonstone goes home tonight. And Switchback, looks like you really did go straight. The RPD owes you one.' },
    },
  ];

  // Guests who speak in a case but aren't in the Pack: their own recorded voices, no stage bust.
  // (voice = ElevenLabs library voice the lines were recorded with)
  const GUESTS = {
    jack: { name: 'Inspector Jack', title: 'Rabbit Town Police Dept.', color: '#e8b45c', art: 'guest_jack', voice: 'eR8vsPZKHCfpn1pfTMTZ' },
    switchback: { name: 'Switchback', color: '#5fd4ff', art: 'suspect_switchback', voice: 'TVXI3QldmALsuhmYb6Kc' },
    sally: { name: 'Sally Chive', color: '#c9a2ff', art: 'suspect_sally', voice: 'xJRXl2nYduTd7GdX8s7Q' },
    fortune: { name: 'Fortune', color: '#ff5a6e', art: 'suspect_fortune', voice: 'yX1d4od5qd09pvOQx88H' },
  };


  // ---------- Hexie's Door Check ----------
  // Fake notifications line up at Hexie's door: let the real ones in, bounce the spam.
  // Every message is made up (no real brands). The spam ones trip the same rules the app uses on
  // real notifications (src/spam-check.js), and the real ones don't; the tests check both.
  // `tell` is what gave it away (or why it's fine), shown after you decide.
  const DOOR = [
    // spam: phishing
    { spam: true, app: 'Mail', from: 'Robotown Bank Security', title: 'Unusual sign-in detected', text: 'Your account has been locked. Verify your identity within 24 hours: bit.ly/rb-unlock', tell: 'A scare, a deadline and a short link. Real banks don\'t do that.' },
    { spam: true, app: 'Messages', from: '+1 (555) 010-2299', title: 'ParcelZip', text: 'Your parcel could not be delivered. Pay the $1.99 customs fee to reschedule: http://203.0.113.7/pz', tell: 'Surprise fee plus a link that is just numbers.' },
    { spam: true, app: 'Mail', from: 'Prize Desk', title: 'Congratulations!!', text: 'You\'ve won a $500 gift card! Claim your prize now before it expires.', tell: 'You can\'t win a contest you never entered.' },
    { spam: true, app: 'Mail', from: 'IT Helpdesk (external)', title: 'Password expires today', text: 'Your password expires in 2 hours. Confirm your account details here to keep access.', tell: 'Outside sender pretending to be IT, rushing you.' },
    { spam: true, app: 'Messages', from: 'Unknown', title: 'Tax office', text: 'Your tax refund is pending. Send your bank account number to release it.', tell: 'Nobody legit asks for your bank number by text.' },
    { spam: true, app: 'Mail', from: 'Prince Alarik', title: 'Urgent business', text: 'I need your help with an inheritance of $9.5 million. A small wire transfer will release it.', tell: 'The oldest trick in the book. Bounce!' },
    { spam: true, app: 'Messages', from: 'Account Team', title: 'Security code', text: 'Reply with the one-time code we just sent you so we can verify your account.', tell: 'Never share a one-time code. Not with anybody.' },
    { spam: true, app: 'Mail', from: 'Cloud Locker', title: 'Final notice', text: 'Your storage account is suspended. Update your payment info immediately or lose your files.', tell: '"Final notice" and "immediately" are pressure tricks.' },
    { spam: true, app: 'Chat', from: 'giveaway_bot', title: 'Lucky winner', text: 'You have been selected! Send 0.01 bitcoin to claim your reward.', tell: 'Paying to get a prize means there is no prize.' },
    { spam: true, app: 'Mail', from: 'Streamly Billing', title: 'Action required', text: 'Payment failed. Update your billing details at tinyurl.com/streamly-fix to avoid cancellation.', tell: 'Billing scare with a shortened link.' },
    { spam: true, app: 'Messages', from: '+44 7700 900123', title: 'Delivery', text: 'Your package is on hold at the depot. Reschedule here: rb.gy/dlvr', tell: 'You weren\'t expecting a package, and the link is hidden.' },
    { spam: true, app: 'Mail', from: 'Social Network Support', title: 'Suspicious activity', text: 'Suspicious login on your profile. Confirm your identity or your account will be disabled.', tell: 'Threatens your account so you click without thinking.' },
    // spam: junk marketing
    { spam: true, app: 'Mail', from: 'MegaMart Deals', title: 'FLASH SALE', text: '70% off everything! Today only, shop now before it ends tonight!', tell: 'Shouty junk sale. Not on the guest list.' },
    { spam: true, app: 'Mail', from: 'GizmoHub', title: 'Exclusive offer just for you', text: 'Use promo code GIZMO50 for free shipping. Limited-time, don\'t miss out!', tell: 'Promo code, "limited-time", "don\'t miss out". Junk.' },
    { spam: true, app: 'Mail', from: 'Snack Club', title: 'Last chance!', text: 'Members only coupon inside. Buy now and save $20!', tell: 'A pushy ad dressed up as a members thing.' },
    { spam: true, app: 'Mail', from: 'TrendyThreads', title: 'Black Friday came early', text: 'Clearance blowout, 60% off new arrivals. Shop now!', tell: 'Clearance blowout ads go straight to the curb.' },
    { spam: true, app: 'Mail', from: 'Boost Vitamins', title: 'Special offer', text: 'Flash sale: 2 bottles for the price of 1. Order now, ends soon!', tell: '"Order now, ends soon" is a sales push.' },
    { spam: true, app: 'Mail', from: 'GameVault Store', title: 'Cyber Monday preview', text: 'Deals up to 80% off. Coupon inside, today only!', tell: 'Another sale blast. Bounce it.' },
    // real messages
    { spam: false, app: 'Teams', from: 'Priya (Design)', title: 'Mockups', text: 'Uploaded the new mockups to the shared folder. Can you look before standup?', tell: 'A teammate you know, about real work.' },
    { spam: false, app: 'Calendar', from: 'Calendar', title: 'Dentist', text: 'Dentist appointment tomorrow at 9:30 AM.', tell: 'Your own calendar reminder.' },
    { spam: false, app: 'Messages', from: 'Mom', title: 'Dinner', text: 'Are you still coming for dinner Sunday? Bring the pie!', tell: 'Family, no links, no tricks.' },
    { spam: false, app: 'Claude Code', from: 'Claude Code', title: 'Task finished', text: 'Finished refactoring the parser. All 42 tests pass.', tell: 'Your own coding job reporting in.' },
    { spam: false, app: 'Chat', from: 'Marcus', title: 'Game night', text: 'Game night moved to Friday, same time. You in?', tell: 'A friend with plans. Let him in!' },
    { spam: false, app: 'Mail', from: 'Robotown Library', title: 'Books due', text: 'Reminder: 2 books are due back on Thursday. You can renew them at the front desk.', tell: 'Plain reminder, asks for nothing.' },
    { spam: false, app: 'Teams', from: 'Sam (Manager)', title: 'Quick sync', text: 'Got 10 minutes after lunch to go over the roadmap?', tell: 'Your manager, a normal ask.' },
    { spam: false, app: 'Mail', from: 'Electric Co-op', title: 'Your statement', text: 'Your December statement is ready to view when you sign in to the usual site.', tell: 'No scare, no link, no rush. That\'s a real bill notice.' },
    { spam: false, app: 'Messages', from: 'Jo', title: 'Running late', text: 'Running 10 min late, save me a seat!', tell: 'A friend running late. Totally fine.' },
    { spam: false, app: 'GitHub', from: 'GitHub', title: 'Pull request merged', text: 'Your pull request #12 was merged into main.', tell: 'Your own project, real news.' },
    { spam: false, app: 'Calendar', from: 'Calendar', title: 'Standup', text: 'Team standup starts in 5 minutes.', tell: 'Just your schedule.' },
    { spam: false, app: 'Mail', from: 'Pizza Palace', title: 'Order on the way', text: 'Your pizza left the shop and should arrive in about 20 minutes.', tell: 'You did order a pizza. Let it in!' },
    { spam: false, app: 'Chat', from: 'Robotics Club', title: 'Meeting notes', text: 'Notes from Tuesday are posted. Next build session is Saturday at noon.', tell: 'Your club, normal update.' },
    { spam: false, app: 'Teams', from: 'Lee (QA)', title: 'Bug found', text: 'Found a crash when saving an empty file. Logged it in the tracker.', tell: 'A coworker reporting a bug. Real work.' },
    { spam: false, app: 'Messages', from: 'Grandpa', title: 'Photos', text: 'Sent you the photos from the lake trip. The big fish is real!', tell: 'Grandpa and his fish story. Welcome in.' },
    { spam: false, app: 'Mail', from: 'Robotown Vet', title: 'Checkup', text: 'Sparky is due for a checkup next month. Call us to book a time.', tell: 'Asks you to call them yourself. That\'s safe.' },
    { spam: false, app: 'Weather', from: 'Weather', title: 'Rain later', text: 'Rain expected after 4 PM. Grab an umbrella.', tell: 'Just the weather.' },
    { spam: false, app: 'Mail', from: 'Alex', title: 'Slides', text: 'Here are my slides for Thursday. Let me know what you think.', tell: 'A coworker sharing work you were expecting.' },
  ];

  // ---------- everything else the gang says ----------
  const LINES = {
    // the game room
    hubHello: [
      { clip: 'games_hello_jinxie', who: 'jinxie', face: 'cheering', text: 'Game time! Pick a game and the whole Pack\'ll hang out with y\'all!', tts: 'Game time! [giggles] Pick a game and the whole Pack\'ll hang out with y\'all!' },
      { clip: 'games_hello_neuro', who: 'neuro', face: 'wave', text: 'Bros! Game night! I\'ll handle the tunes.' },
      { clip: 'games_hello_hexie', who: 'hexie', face: 'excited', text: 'Golly, game night! I\'m workin\' the door, so nobody\'s crashin\' our fun. Willikers, let\'s play!' },
      { clip: 'games_hello_gideon', who: 'gideon', face: 'shy', text: 'Um, hi. I\'ve been practicing all week. I think... I might actually be good at this.' },
    ],
    hubPaused: { clip: 'games_paused_bates', who: 'bates', face: 'gentle', text: 'I\'ll hold your notifications while you play. They\'ll be waiting when you\'re done.' },
    hubBye: [
      { clip: 'games_bye_jinxie', who: 'jinxie', face: 'wink_thumbsup', text: 'Back to work, neh? Jinxie saved up all yer notifications!' },
      { clip: 'games_bye_gideon', who: 'gideon', face: 'wave', text: 'That was fun. Um, see you next time.' },
    ],
    // Case Files
    cfPick: { clip: 'cf_pick_bates', who: 'bates', face: 'smile', text: 'Pick a case file, detective. The Pack is ready when you are.' },
    cfAccuse: { clip: 'cf_accuse_jinxie', who: 'jinxie', face: 'determined', text: 'That\'s all the clues! Who did it? Point yer finger, detective!' },
    cfWrong: [
      { clip: 'cf_wrong_jinxie', who: 'jinxie', face: 'sheepish', text: 'Oopsie, not that one, pally wally! Check the clues again, neh?', tts: 'Oopsie, not that one, pally /ˈwæli/! Check the clues again, neh?' },
      { clip: 'cf_wrong_hexie', who: 'hexie', face: 'sheepish', text: 'Willikers, they\'ve got an alibi! Try again!' },
      { clip: 'cf_wrong_gideon', who: 'gideon', face: 'worried', text: 'Um, I don\'t think it was them. It\'s okay, try again.' },
      { clip: 'cf_wrong_neuro', who: 'neuro', face: 'sheepish', text: 'Nah, brah, my logs say no. Run it back!' },
    ],
    cfRight: [
      { clip: 'cf_right_hexie', who: 'hexie', face: 'proud', text: 'Case closed! Golly, you\'re good!' },
      { clip: 'cf_right_gideon', who: 'gideon', face: 'grin', text: 'You got it! Um, that was really cool.' },
      { clip: 'cf_right_neuro', who: 'neuro', face: 'cool', text: 'Duuude, nailed it! Logging that one forever.' },
    ],
    cfClose: { clip: 'cf_close_bates', who: 'bates', face: 'pleased', text: 'Case closed. I\'ll file the report with the Council. Lovely work, detective.' },
    cfAll: { clip: 'cf_all_bates', who: 'bates', face: 'wonder', text: 'Every case in the file is closed. Robotown sleeps easy tonight, thanks to you.' },
    // Delta Hack
    dhIntro: { clip: 'dh_intro_jinxie', who: 'jinxie', face: 'grin', text: 'Welcome to Delta Hack! Spin the circuits \'til every node lights up, neh? Jinxie believes in y\'all!', tts: 'Welcome to Delta Hack! [giggles] Spin the circuits \'til every node lights up, neh? Jinxie believes in y\'all!' },
    dhStart: [
      { clip: 'dh_start_jinxie_1', who: 'jinxie', face: 'determined', text: 'Firewall\'s up! Uno momento... okay, let\'s crack it!' },
      { clip: 'dh_start_jinxie_2', who: 'jinxie', face: 'sly', text: 'Ooh, this grid\'s a tricky one. Jinxie loves tricky!' },
      { clip: 'dh_start_jinxie_3', who: 'jinxie', face: 'grin', text: 'Next node network, pally wally! Light \'em all up!', tts: 'Next node network, pally /ˈwæli/! Light \'em all up!' },
    ],
    dhHalf: [
      { clip: 'dh_half_jinxie_1', who: 'jinxie', face: 'laughing', text: 'Halfway lit! Keep spinnin\', really truly!' },
      { clip: 'dh_half_jinxie_2', who: 'jinxie', face: 'wink_thumbsup', text: 'Sparks are flyin\'! Y\'all are on a roll, neh?' },
    ],
    dhHint: [
      { clip: 'dh_hint_jinxie_1', who: 'jinxie', face: 'thinking', text: 'Psst! Start at the edges. A piece on the edge can only face inward, neh?' },
      { clip: 'dh_hint_jinxie_2', who: 'jinxie', face: 'hologram', text: 'Psst! Dead-end nodes only have one way out. Point \'em at their neighbor!' },
      { clip: 'dh_hint_neuro', who: 'neuro', face: 'thinking', text: 'Pro tip, bro: right-click spins it the other way.' },
    ],
    dhClear: [
      { clip: 'dh_clear_jinxie_1', who: 'jinxie', face: 'cheering', text: 'Hacked it! Sure as sure, y\'all are a natural!', tts: 'Hacked it! [laughs] Sure as sure, y\'all are a natural!' },
      { clip: 'dh_clear_jinxie_2', who: 'jinxie', face: 'laughing', text: 'Every node\'s glowin\'! Thankies, partner!' },
      { clip: 'dh_clear_neuro', who: 'neuro', face: 'cool', text: 'Duuude, that was clean. Saving the replay.' },
      { clip: 'dh_clear_gideon', who: 'gideon', face: 'grin', text: 'Wow. You did it. Um, great job.' },
      { clip: 'dh_clear_hexie', who: 'hexie', face: 'excited', text: 'Golly! That firewall got bounced!' },
      { clip: 'dh_clear_bates', who: 'bates', face: 'pleased', text: 'Delta network secure. Beautifully done.' },
    ],
    dhFast: { clip: 'dh_fast_jinxie', who: 'jinxie', face: 'surprised', text: 'Whoa, speedy! Really truly? Jinxie barely blinked!' },
    dhAll: { clip: 'dh_all_jinxie', who: 'jinxie', face: 'cheering', text: 'All twelve networks hacked! Y\'all are a real Gadget Pack hacker now!', tts: 'All twelve networks hacked! [giggles] Y\'all are a real Gadget Pack hacker now!' },
    // Deep Delta: networks 13-22
    dhDeep: { clip: 'dh_deep_jinxie', who: 'jinxie', face: 'sly', text: 'Welcome to the Deep Delta, pally wally! Bigger grids, twistier wires. Jinxie\'s got goosebumps, neh?', tts: 'Welcome to the Deep Delta, pally /ˈwæli/! Bigger grids, twistier wires. [giggles] Jinxie\'s got goosebumps, neh?' },
    dhAllDeep: { clip: 'dh_alldeep_jinxie', who: 'jinxie', face: 'cheering', text: 'All twenty-two networks, even the Deep Delta! Saru mo ki kara ochiru, but not you, really truly!', tts: 'All twenty-two networks, even the Deep Delta! [laughs] Saru mo ki kara ochiru, but not you, really truly!' },
    // Neuro's Eyejacker (hints you earn by finishing networks)
    ejIntro: { clip: 'ej_intro_neuro', who: 'neuro', face: 'adjust', text: 'Dude, you earned an eyejack! Hit the Eyejacker and my eyes read the grid from way over here. One wire, snapped in place.' },
    ejUse: [
      { clip: 'ej_use_neuro_1', who: 'neuro', face: 'adjust', text: 'Eyejacker online. Zooming in... got it, brah. That one goes like this.' },
      { clip: 'ej_use_neuro_2', who: 'neuro', face: 'cool', text: 'Scanned it from across the room, bro. Locked and lit.' },
      { clip: 'ej_use_neuro_3', who: 'neuro', face: 'smug', text: 'My eyes see every wire, dude. There\'s your next piece.' },
      { clip: 'ej_use_neuro_4', who: 'neuro', face: 'thinking', text: 'Zoom, enhance, done. My eyes never miss a wire, brah.' },
      { clip: 'ej_use_neuro_5', who: 'neuro', face: 'grin', text: 'Dude, I can read that circuit from three blocks away. Fixed it!' },
    ],
    ejEmpty: { clip: 'ej_empty_neuro', who: 'neuro', face: 'sheepish', text: 'Aw, brah, I\'m out of eyejacks. Clear a network to charge my eyes back up.' },
    ejBonus: [
      { clip: 'ej_bonus_neuro_1', who: 'neuro', face: 'laughing', text: 'No eyejacks used? Duuude. That\'s two for the stash.' },
      { clip: 'ej_bonus_neuro_2', who: 'neuro', face: 'grin', text: 'Clean hack, bro! Double eyejacks, logged.' },
    ],
    // Hexie's Door Check
    doorIntro: { clip: 'door_intro_hexie', who: 'hexie', face: 'determined', text: 'Welcome to Door Check! Messages line up at my door. Let the real ones in, bounce the spam, and be quick about it, willikers!' },
    doorStart: [
      { clip: 'door_start_hexie_1', who: 'hexie', face: 'excited', text: 'Doors are open! Golly, look at that line. Here they come!' },
      { clip: 'door_start_hexie_2', who: 'hexie', face: 'serious', text: 'Another shift at the door. Nobody sketchy gets past us, got it?' },
    ],
    doorStreak5: { clip: 'door_streak_hexie_1', who: 'hexie', face: 'proud', text: 'Five in a row! Golly, you\'ve got real bouncer eyes!' },
    doorStreak10: { clip: 'door_streak_hexie_2', who: 'hexie', face: 'laughing', text: 'Ten straight! Willikers, I might have to hire you!', tts: '[laughs] Ten straight! Willikers, I might have to hire you!' },
    doorLetSpam: { clip: 'door_letspam_hexie', who: 'hexie', face: 'surprised', text: 'Hey! That one was spam, and you waved it right in! Watch for the tricks.' },
    doorBouncedReal: { clip: 'door_bouncereal_hexie', who: 'hexie', face: 'sheepish', text: 'Whoa, that one was legit! Golly, you can\'t bounce the regulars.' },
    doorSlow: { clip: 'door_slow_hexie', who: 'hexie', face: 'oh', text: 'Too slow! It slipped right past while you were thinkin\'.' },
    doorPerfect: { clip: 'door_perfect_hexie', who: 'hexie', face: 'proud', text: 'A perfect shift! Not one scrap of spam got in. Golly, I\'m proud of you!' },
    doorGood: { clip: 'door_good_hexie', who: 'hexie', face: 'wink_point', text: 'Shift\'s over! Good work at the door. Willikers, we make a great team!' },
    doorRough: { clip: 'door_rough_hexie', who: 'hexie', face: 'offer', text: 'Rough night at the door, huh? Shake it off and let\'s run another shift.' },
    doorRecord: { clip: 'door_record_hexie', who: 'hexie', face: 'excited', text: 'New house record! Golly, I\'m puttin\' that one up on the wall!' },
    // Jinxie's Tune-Up (his weekly maintenance)
    tuneIntro: { clip: 'tune_intro_jinxie', who: 'jinxie', face: 'grin', text: 'It\'s maintenance day! Once a week, y\'all plug Jinxie in and tune him up. Any farther apart and Jinxie gets a little loopy, neh?', tts: 'It\'s maintenance day! [giggles] Once a week, y\'all plug Jinxie in and tune him up. Any farther apart and Jinxie gets a little loopy, neh?' },
    tuneTip: { clip: 'tune_tip_gideon', who: 'gideon', face: 'content', text: 'Um, take your time. I was nervous my first time, too. He\'s a lot tougher than he looks.' },
    tuneStart: [
      { clip: 'tune_start_jinxie_1', who: 'jinxie', face: 'cheering', text: 'Maintenance day, best day! Jinxie saved y\'all the comfy stool.' },
      { clip: 'tune_start_jinxie_2', who: 'jinxie', face: 'wink_thumbsup', text: 'Jinxie\'s in yer hands, partner! Watch out fer the tickly bits.', tts: 'Jinxie\'s in yer hands, partner! [giggles] Watch out fer the tickly bits.' },
    ],
    // a week or more since the last one
    tuneLoopy: { clip: 'tune_loopy_jinxie', unrecorded: true, who: 'jinxie', face: 'surprised', text: 'Jinxie\'s f-f-fine! Fine! Fine! Oh poopie. Okay, maybe a little loopy. Tune-up time?' },
    tuneCranky: { clip: 'tune_cranky_bates', unrecorded: true, who: 'bates', face: 'gentle', text: 'Do forgive him. He\'s always cranky when he misses his maintenance session.' },
    tuneWires: { clip: 'tune_wires_jinxie', unrecorded: true, who: 'jinxie', face: 'determined', text: 'First up, the panel on Jinxie\'s back. Jinxie ain\'t scared! Um, just keep talkin\' to him, neh?' },
    tuneWiresDone: { clip: 'tune_wires_done_jinxie', who: 'jinxie', face: 'laughing', text: 'Eee, that tickles! All hooked up, sure as sure!', tts: '[giggles] Eee, that tickles! All hooked up, sure as sure!' },
    tuneButtons: { clip: 'tune_buttons_jinxie', who: 'jinxie', face: 'sheepish', text: 'Now the calibration buttons. Press \'em in the right order, \'kay? Jinxie don\'t wanna go silly silly!' },
    tuneButtonsDone: { clip: 'tune_buttons_done_jinxie', unrecorded: true, who: 'jinxie', face: 'smug', text: 'Calibrated! Jinxie can count all the way to a gazillion again. Wanna hear?' },
    tuneEars: { clip: 'tune_ears_jinxie', unrecorded: true, who: 'jinxie', face: 'tongue', text: 'Ear antennas! Slide \'em \'til the squiggles match, and Jinxie can hear y\'all from anywhere.' },
    tuneEarsDone: { clip: 'tune_ears_done_jinxie', who: 'jinxie', face: 'oh', text: 'Ooh, crystal clear! Somebody three blocks over is makin\' noodles!' },
    tuneCore: { clip: 'tune_core_jinxie', who: 'jinxie', face: 'calm', text: 'This is Jinxie\'s core. He don\'t show it to just anybody. Tap when the ring touches the light, nice and easy.' },
    tuneCoreDone: { clip: 'tune_core_done_jinxie', unrecorded: true, who: 'jinxie', face: 'grin', text: 'Feel that? Same beat, you and Jinxie. That\'s how y\'all know it\'s real, really truly.' },
    tuneGoggles: { clip: 'tune_goggles_jinxie', who: 'jinxie', face: 'thinking', text: 'Last one! Jinxie\'s goggles got all smudgy savin\' the day. Give \'em a good rub, neh?' },
    tuneGogglesDone: { clip: 'tune_goggles_done_jinxie', unrecorded: true, who: 'jinxie', face: 'cheering', text: 'So shiny! And there\'s Jinxie\'s favorite face in the whole wide world. Hi, best friend!' },
    tuneOops: [
      { clip: 'tune_oops_jinxie_1', who: 'jinxie', face: 'surprised', text: 'Eep! Wrong spot! S\'okay, take yer time.' },
      { clip: 'tune_oops_jinxie_2', unrecorded: true, who: 'jinxie', face: 'oh', text: 'Bzzt! Whoa. Jinxie\'s left ear just tasted purple.' },
      { clip: 'tune_oops_jinxie_3', who: 'jinxie', face: 'determined', text: 'Jinxie\'s okay! Just a teeny spark. Brave as brave, neh?' },
    ],
    // three slips in one job: silly silly!
    tuneSilly: { clip: 'tune_silly_jinxie', unrecorded: true, who: 'jinxie', face: 'laughing', text: 'Uh-oh! Silly silly! Silly silly! Jinxie\'s hair is doin\' the thing!', tts: 'Uh-oh! Silly silly! [laughs] Silly silly! Jinxie\'s hair is doin\' the thing!' },
    tuneHair: { clip: 'tune_hair_gideon', who: 'gideon', face: 'surprised', text: 'I, um... I still didn\'t know your hair could do that.' },
    tunePerfect: { clip: 'tune_perfect_jinxie', who: 'jinxie', face: 'cheering', text: 'Diagnostic check complete! Perfect! Jinxie could outrun a bullet train, and he\'d carry y\'all the whole way!' },
    tuneGood: { clip: 'tune_good_jinxie', who: 'jinxie', face: 'wink_thumbsup', text: 'Diagnostic check complete. Y\'all did fine! Good as new, and still yer same old Jinxie.' },
    tuneRough: { clip: 'tune_rough_jinxie', unrecorded: true, who: 'jinxie', face: 'grin', text: 'All done! One ear\'s still hummin\', but Jinxie likes the tune. Thankies fer stickin\' with him.' },
    tuneStreak: { clip: 'tune_streak_jinxie', who: 'jinxie', face: 'laughing', text: 'Another week, right on time! Y\'all never forget about Jinxie. He noticed, y\'know.' },
    tuneFive: { clip: 'tune_five_jinxie', who: 'jinxie', face: 'cheering', text: 'High five! Boom! Best mechanic in all of Animus!' },
    tuneScritch: { clip: 'tune_scritch_jinxie', who: 'jinxie', face: 'laughing', text: 'Ear scritches! Aw, no fair, Jinxie\'s foot is goin\' thumpa thumpa thumpa!', tts: 'Ear scritches! [giggles] Aw, no fair, Jinxie\'s foot is goin\' thumpa thumpa thumpa!' },
    tuneHug: { clip: 'tune_hug_jinxie', who: 'jinxie', face: 'calm', text: 'Hug protocol, engaged! Jinxie\'s never lettin\' go. Okay, maybe fer snacks.' },
  };

  // Every recorded line in one list (for the recording sheet and the tests).
  function allLines() {
    const out = [];
    for (const c of CASES) out.push(...[c.brief, c.intro, ...c.suspects.map((x) => x.say), ...c.clues, c.solved, c.thanks].filter(Boolean));
    for (const v of Object.values(LINES)) out.push(...(Array.isArray(v) ? v : [v]));
    return out;
  }

  const api = { CASES, GUESTS, DOOR, LINES, allLines };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GAME_DATA = api;
})(typeof window !== 'undefined' ? window : this);
