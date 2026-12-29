# Choppage guide

Everything on the panel, top to bottom, and how to get what you want out of it.

- [Quick start](#quick-start)
- [Getting it running](#getting-it-running)
- [The display](#the-display)
- [Making tunes](#making-tunes)
- [Styles](#styles)
- [Song mode](#song-mode)
- [Controls](#controls)
- [Mixer](#mixer)
- [Editing the pattern](#editing-the-pattern)
- [Break source](#break-source)
- [Using your own break](#using-your-own-break)
- [Saving an MP3](#saving-an-mp3)
- [Sharing and returning to a tune](#sharing-and-returning-to-a-tune)
- [What replaces what](#what-replaces-what)
- [Recipes](#recipes)
- [Troubleshooting](#troubleshooting)

## Quick start

1. Press **Play**.
2. Press **New Tune** until something grabs you. It keeps playing while you flick.
3. Like the bass but not the drums? Press **Re-chop**. Like the drums but not
   the notes? Press **New notes**.
4. Switch to **Full song** to hear it arranged.
5. Scroll to **Bounce** and save the MP3.

Use headphones or proper speakers. The sub sits below what phones and laptops
can play.

## Getting it running

```sh
git clone https://github.com/d3isui/choppage.git
cd choppage
python3 -m http.server 8000
```

Open <http://localhost:8000>. Any static web server works in place of the Python
one.

Opening `index.html` by double-clicking it will load, but browsers block sample
files on pages opened from disk, so you'd only hear the built-in synth sounds.

You need an internet connection for two things: the typefaces, and the MP3
encoder, which is fetched when you save. Generating and playing work without it.

## The display

![The pattern panel and pads](docs/screenshots/pattern.jpg)

The blue screen at the top shows the current tune:

| Readout | Meaning |
|---|---|
| Name and `CHP-` number | The tune's title and its seed |
| Waveform | The one-bar break, cut into sixteen slices numbered `0` to `F`. The slice being played lights up |
| BPM, KEY | Tempo, and root note with scale: `MIN` minor, `PHR` phrygian (darker), `DOR` dorian (brighter) |
| BREAK | Which kit or loop the break came from |
| BAR | Where you are in the loop or song |
| Bottom line | The bass, pad, keys and lead sounds in use. A part that's missing isn't used in this tune |

## Making tunes

| Button | What it does |
|---|---|
| **Play / Stop** | Starts and stops. The space bar does the same, unless a button or slider is focused |
| **New Tune** | Replaces everything: break, chops, notes, sounds, arrangement, tempo and pitch |
| **8-bar loop / Full song** | Chooses what plays and what gets exported. Same tune either way |
| **Re-chop** | New rearrangement of the same break. Bass and keys stay |
| **New notes** | New bassline, chords, stabs and lead. Drums and sounds stay |
| **New sounds** | New instruments and effects playing the same notes |

## Styles

Choosing a style writes a new tune straight away and sets Chop to suit.

| Style | Tempo | Chop | Character |
|---|---|---|---|
| **Jungle** | 160–170 | 70 | Busy, pitched-up breaks, sub and 808 basses, rave stabs and pianos, sirens, vinyl rewinds |
| **Darkside** | 156–166 | 60 | Phrygian and minor, hoovers, bells, tremolo strings, gongs, haunted ambience |
| **Techstep** | 170–176 | 30 | Straighter machine drums, reese, wobble and growl basses, sparse metallic hits, robot noises |
| **Liquid** | 170–176 | 30 | Rolling live drums, strings, electric pianos, vibes, harp, longer chords |

## Song mode

![The arrangement strip](docs/screenshots/arrangement.jpg)

**Full song** plays the tune through an arrangement of 72 or 120 bars, roughly
1:40 to 3:00 depending on tempo.

| Section | What happens |
|---|---|
| **Intro** | Filtered or thinned-out drums, pads and atmosphere. No bass |
| **▲ (Build)** | A snare roll that doubles up, a riser, then a short gap |
| **Drop** | Full drums and bass, using pattern A |
| **Break(down)** | Drums and bass fall away. In jungle it sometimes ends on a vinyl rewind |
| **Drop 2** | Full energy again, mostly on pattern B, so the chops and bassline change |
| **Outro** | Bass gone, then drums thin out for mixing |

- **Tap a section** to jump there while playing. If stopped, a dashed outline
  marks where Play will start.
- **Re-arrange** gives the same tune a new structure.
- The line under the strip shows progress. The song stops at the end.

## Controls

These act while the music plays.

| Fader | Range | What it does |
|---|---|---|
| **Tempo** | 140–190 BPM | Changes speed. Bass and keys keep their pitch, the break speeds up like a record |
| **Chop** | 0–100 | How heavily the break is rearranged. Low keeps the groove, high is chaos. Takes effect when you let go |
| **Pitch** | −5 to +7 semitones | Pitches the break only. Up is classic jungle, down is heavier |
| **Grit** | 0–100 | Distortion and bit-crushing on the break |
| **Filter** | LP / OFF / HP | One-knob DJ filter on the whole mix. Left removes highs, right removes lows, the middle is off |
| **Space** | 0–100 | Amount of reverb and delay |

New Tune resets Tempo and Pitch. Grit, Filter, Space and the mixer stay where
you left them.

## Mixer

Four channels, each with a level and an **ON** button that mutes it.

- **breaks**: the drums
- **bass**: bassline and sub drops
- **pads**: chords and background atmosphere
- **keys+fx**: stabs, lead line, crashes, risers and sound effects

Mutes and levels apply to exports too.

## Editing the pattern

Each tune has two eight-bar patterns, **A** and **B**. In loop mode the A/B
buttons choose which one plays. In song mode they only choose which one you're
looking at.

Pick a bar with **1–8**. **Follow** makes the view track playback, and it switches
off when you pick a bar or a step, so the grid holds still.

### Reading the grid

Each row is one bar of sixteen steps.

- **chops**: which slice plays on each step. Orange is a kick, pale is a snare,
  grey is a ghost note, dark is a hat.
- **bass**: a small piano roll. Higher means a higher pitch, bright marks the
  start of a note.
- **keys + lead**: orange is a stab, blue is a lead note.

| In the chops row | Meaning |
|---|---|
| `0`–`F` | Play this slice from here |
| `–` | Hold: the break carries on from the previous step |
| `·` | Rest: silence |
| Mirrored character | Slice plays backwards |
| Double line underneath | Roll: the slice retriggers within the step |

### Changing chops

1. Tap a step in the chops row. It gets a dashed outline.
2. Hit a pad to put that slice there. The selection moves on one step, so you
   can tap in a whole run.
3. Or use a tool on the selected step:

| Tool | What it does |
|---|---|
| **Rest** | Silences the step |
| **Hold** | Clears the step, so the previous slice carries on |
| **Roll** | Cycles through 2, 3 and 4 hits, then off |
| **Rev** | Plays the slice backwards. Press again to undo |

Roll and Rev need a step that already has a slice. Tap the selected step again
to deselect it.

With nothing selected, the pads just play their slices, so you can jam over the
top. Only the chops are editable by hand; bass and keys come from **New notes**.

> Edits aren't saved. Re-chop, moving Chop, changing the break and New Tune all
> overwrite them, so export before you move on.

## Break source

![The break source panel](docs/screenshots/break-source.jpg)

On **Auto**, every tune picks a source that suits its style. Choose one from the
menu to pin it: every new tune then uses it until you go back to Auto.

- **Drum kits** play a freshly written groove, with different drums, ghost
  notes, percussion and tape tone each time.
  - *Jazz kit*: live kit, overhead mics
  - *Lo-fi kit*: the same kit through a vintage mic
  - *Garage kit*: punchier acoustic hits
  - *Studio kit*: tight orchestral-library snares and hats, with a cajon among the kicks
  - *Machine kit*: drum machines
  - *Hybrid*: machine kick under a live snare
- **Recorded loops** are real performances: the Mika break and three Arovane
  beats. A longer loop has one of its bars picked for you.
- **Synthesized** breaks are generated without samples.

**New break** rolls again within the current source. The blue line shows what
you got, for example `GARAGE · AMEN GROOVE · ROOMY`: kit, groove, tone. The
groove names describe a rhythm style. No classic break recordings are included.

## Using your own break

1. Press **Load your own break** and choose a WAV or MP3 loop, up to 40 seconds.
   It should be 1, 2 or 4 bars long and trimmed tight to the beat.
2. Choppage guesses the length and shows the tempo it worked out. If the chops
   sound out of time, change **Loop is 1 / 2 / 4 bars**.
3. For longer loops, **chop bar** chooses which bar gets sliced.

Kicks, snares and ghosts are detected automatically. Your loop becomes the
pinned source until you choose another. The file is processed in your browser
and is never uploaded; you'll need to load it again after a page refresh.

If you release music made with somebody else's recording, clearing it is on you.

## Saving an MP3

The **Bounce** button exports whatever mode you're in, with the current faders,
mutes and edits.

| Mode | Result |
|---|---|
| 8-bar loop | 192 kbps stereo |
| Full song | 160 kbps stereo. Can take a minute or more on a phone |

Files are named after the tune, like `choppage-tower-block-dub-165bpm.mp3`.

- **Stems**: mute everything but one channel, export, and repeat. They line up
  with each other, but the four won't add up to exactly the full mix, because
  the master compressor reacts to what it hears.
- **Seamless loops**: the loop export has about two seconds of tail so the
  reverb can ring out. For a perfect loop, trim to eight bars in your editor.

## Sharing and returning to a tune

The page address ends in something like `#jungle-1a2b3c-c70`: style, seed and
Chop amount. Copy the address and open it in a new tab to get that tune back.

It stores the tune as New Tune first made it. It doesn't store re-rolls, step
edits, faders, a pinned break source or your own loop. To keep one of those,
export it.

## What replaces what

| | Break | Chops | Notes | Sounds | Arrangement | Tempo and pitch |
|---|---|---|---|---|---|---|
| **New Tune**, or a style | ● | ● | ● | ● | ● | ● |
| **Re-chop**, or the Chop fader | | ● | | | | |
| **New notes** | | | ● | | | |
| **New sounds** | | | | ● | | |
| **New break**, or changing source | ● | ● | | | | |
| **Re-arrange** | | | | | ● | |

## Recipes

- **Classic 94 jungle**: Jungle, Lo-fi kit, Pitch +3, Chop 75, Grit 35.
- **Rolling liquid**: Liquid, Jazz kit, Chop 20, Space 55.
- **Mechanical techstep**: Techstep, Machine kit, Chop 25, Grit 45, Space 20.
  Press New sounds until the display says REESE.
- **Breakcore-adjacent**: any style, Tempo 190, Chop 100, Grit 80.
- **DJ-style filter sweep**: pull Filter hard left before a drop, then snap it
  back to the middle.
- **Find a bassline quickly**: mute pads and keys+fx, then press New notes
  repeatedly.

## Troubleshooting

**No sound on an iPhone.** Flip the ring/silent switch on, then press Play again.

**I can't hear the bass.** Small speakers can't play it. Try headphones.

**It says the sample files did not load.** The page fell back to synth sounds.
Make sure you're using a web server, not opening the file directly, then reload.

**Saving failed.** The encoder is downloaded when you save, so check your
connection. If a full song fails on a phone, try the loop or a desktop browser.

**My break sounds out of time.** Change the bar count under Load your own break.
If no setting fits, the loop probably isn't trimmed to whole bars.

**Pasting a tune link did nothing.** Reload the page. The link is only read when
the page loads.
