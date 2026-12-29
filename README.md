# Choppage

A jungle and drum & bass generator that runs in the browser. Press a button and
it builds a breakbeat from real drum samples, chops it up, writes a bassline to
go under it, and plays it as an eight-bar loop or a fully arranged song. It
looks like a sampler that spent the year 2000 in a damp basement.

![Choppage on desktop, playing the first drop of a jungle tune](docs/screenshots/desktop.jpg)

## What it does

- **Four styles**: jungle, darkside, techstep and liquid, each with its own
  tempos, grooves, basses, chords and effects.
- **Loops or whole songs**: eight bars to mess with, or an arrangement with
  intro, build, drop, breakdown, second drop and outro.
- **320 public domain samples**: drum kits, drum machines, percussion, basses,
  keys, strings, brass, atmospheres and effects.
- **Re-roll one part at a time**: new chops, new notes, new sounds, new break or
  new arrangement, keeping the rest.
- **Hands on**: edit the chops step by step from sixteen pads, or load your own
  break and have it sliced the same way.
- **MP3 export** of the loop or the full song.

<img src="docs/screenshots/phone.jpg" alt="Choppage on a phone, playing a darkside song" width="300">

## Run it

There is nothing to build or install. It does need a local web server, because
browsers block the sample files when a page is opened straight from disk.

```sh
git clone https://github.com/d3isui/choppage.git
cd choppage
python3 -m http.server 8000
```

Then open <http://localhost:8000> and press **Play**. Use headphones: phone and
laptop speakers can't reproduce the sub.

**[guide.md](guide.md) covers every control**, plus editing, using your own
breaks, exporting and troubleshooting.

## How it works

Plain HTML, CSS and JavaScript on the Web Audio API, with no framework.

| Path | What it is |
|---|---|
| `index.html` | The page and its styling |
| `app.js` | Break builder, chopper, note and song generators, audio engine, interface |
| `lib.js` | Index of the sample library |
| `s/` | The samples, packed into 37 MP3 banks (4.8 MB) and loaded as needed |

A tune starts from a random seed. The seed picks a drum kit, a groove and a tape
tone, renders them to a one-bar break, cuts that into sixteen slices, and
rearranges the slices the way you would on a hardware sampler. The same seed
always gives the same tune.

## Known limits

- Drums use one recording per hit and sit rigidly on the grid.
- Melodies are a guided random walk, so a lead line will sometimes noodle.
- Step edits aren't saved; export anything you want to keep.

## Credits and licence

The samples come from Virtuosity Drums, the Versilian Community Sample Library,
VSCO 2 Community Edition and the Sonic Pi sample pack, all released under
[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).
[CREDITS.md](CREDITS.md) traces every one to its source file and author.

The code is under the [GNU General Public License v3.0](LICENSE): use it, change it
and share it, but if you distribute a modified version, share its source under
the same licence. The samples stay CC0, and music you make with Choppage is yours.
