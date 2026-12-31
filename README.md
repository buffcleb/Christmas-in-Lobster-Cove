![A New England lobster village at night: a lighthouse, wooden houses and a white church along a sea wall, lobster boats on the water and a full moon behind the hills](docs/lobster-cove.jpg)

# Christmas in Lobster Cove

**A lobster village on Christmas Eve that plays its carols in light, in your browser.**

Six carols light the houses, boats, wharf and lighthouse. Sit back and watch the show, or go for a walk: there are
parcels to deliver, ornaments to find and ten doors to open.

**[See it live](https://lobstercovechristmas.buffcleb.com)**

There are no 3D models or image files in it. The village, the people, the snow and the sea are all made from code when the
page opens.

## Run it on your computer

You need [Node.js](https://nodejs.org) 20 or later and [Git](https://git-scm.com).

```bash
git clone https://github.com/buffcleb/Christmas-in-Lobster-Cove.git
```

```bash
cd Christmas-in-Lobster-Cove
```

```bash
npm install
```

```bash
npm start
```

Open <http://localhost:8123>. If that port is taken, use another with `PORT=8200 npm start` (in PowerShell:
`$env:PORT=8200; npm start`).

It wants a computer with a decent graphics card. If it runs slowly, press <kbd>Q</kbd> for a lower picture quality.

## Five ways to visit

| Key | | What you do |
| --- | --- | --- |
| <kbd>1</kbd> | **Christmas Light Show** | Watch. The camera follows the music, and a click sets off fireworks |
| <kbd>2</kbd> | **Explore the Village** | Walk around, deliver five parcels, throw snowballs |
| <kbd>3</kbd> | **Relax and Enjoy** | Quiet views and the sound of the waves |
| <kbd>4</kbd> | **Christmas Adventure** | Find the twelve ornaments the wind blew off the lobster trap tree |
| <kbd>5</kbd> | **Visit the Houses** | Go through ten doors, and climb the lighthouse |

Walk with <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> or the arrows and look around with the mouse. <kbd>E</kbd> uses
things and opens doors. <kbd>I</kbd> shows all the keys. Touch and gamepad controls are built in, but have not been tried
on real devices yet.

![Six rooms: a church with stained glass, a giant golden tree, a glass dome under the sea, a library under the stars, a ship above the clouds and a gingerbread valley](docs/behind-the-doors.jpg)

![The village and the wharf seen from the top of the lighthouse](docs/from-the-lighthouse.jpg)

## How the music becomes light

| In the village | In the music |
| --- | --- |
| Houses | The tune, one house for each step of the scale |
| Lighthouse and trap tree | Loudness, filling from the bottom up |
| Sea wall | The beat, one post at a time |
| Wharf | The drums |
| Boats | The low notes |
| Colors | A new part of the song |

Each song was split into its instruments and measured beforehand. The results are the small files in `assets/analysis/` and
`assets/scores/`, and the village reads them in time with the music.

## Use your own songs

You need Python 3 and about 2 GB of space for the tool that splits songs.

1. Put your files in `assets/music/`. They play in alphabetical order, and the last one gets the big finale.
2. Set up the tools, once:

   ```bash
   npm run setup-audio
   ```

3. Split and measure the songs:

   ```bash
   npm run separate
   ```

4. Write out their melodies:

   ```bash
   npm run score
   ```

## Put it on Cloudflare

You need a free [Cloudflare](https://dash.cloudflare.com/sign-up) account. Sign in once:

```bash
npx wrangler@4 login
```

Try it in Cloudflare's own runtime on your computer first, if you like. It prints an address to open:

```bash
npm run preview
```

Then put it online. **It goes live straight away, for anyone with the link:**

```bash
npm run deploy
```

The address appears at the end. Run the same command again to publish changes.

- **The name in the address:** change `name` in [`wrangler.jsonc`](wrangler.jsonc) before the first deploy.
- **Your own domain:** in the Cloudflare dashboard, open the Worker, then Settings, then Domains & Routes.
- **Sharing the link:** put your own address in `ADDRESS` at the top of [`build.mjs`](build.mjs). The pictures shown with a
  shared link are in `share/`.
- **Song links:** songs load only inside the show, so other sites can't spend your allowance. It is a fence, not copy
  protection.
- **Taking it down:** `npx wrangler@4 delete`.

## What's in here

| Path | What it is |
| --- | --- |
| `index.html`, `*.css`, `js/` | The show, in plain JavaScript modules with [Three.js](https://threejs.org) |
| `js/wonders/` | What is behind the ten doors |
| `assets/` | The songs, and what was measured in them |
| `build.mjs`, `worker.js`, `wrangler.jsonc` | Putting it on Cloudflare |
| `tools/` | The Python scripts that measure songs |
| `test/` | Tests that play the show in a real browser |
| [`WAYS_TO_VISIT.md`](WAYS_TO_VISIT.md) | How the five ways are built, and how to change them |

To run the tests, install their browser once with `npx playwright install chromium`, then use `npm run check`.

## Songs and license

The code is under the [MIT License](LICENSE). The six recordings are by the United States Air Force Band of Mid-America and
are listed as public domain on Wikimedia Commons. [Sources and details](assets/music/CREDITS.md).
