# Five ways to visit the village

One village, one song, five ways to be there. The choice is at the top of the picture (keys 1 to 5).

| | who moves the camera | keys |
|---|---|---|
| Christmas Light Show | the music (`cinematic`), or the visitor (C), or one view held (Options) | as always |
| Explore the Village | the visitor's feet and eyes | W A S D or arrows, mouse, Shift faster, E to use, G for the next label, Esc frees the pointer; touch: left thumb walks, right looks; gamepad sticks, A to use |
| Relax and Enjoy | nobody, or a very slow drift | arrows change the view |
| Christmas Adventure | as in Explore | as in Explore, and G for a clue |
| Visit the Houses | as in Explore | as in Explore, E goes in and out, G to the next door or out |

In all five: H hides everything, F full screen, Space pause, N next song, M mute, Q quality, I the information window (js/ui/info.js, its text in index.html).

## How it is built

- `js/experience/manager.js` holds the modes. A mode is `{ enter, exit, update(dt), look, keys, hidden }`. Changing happens behind 0.4 s of darkness, so no camera flies through a wall. It never touches music, lights or weather: those run in `main.js` whatever is on.
- `js/experience/setup.js` puts the parts together. `showMode.js` is the old camera behaviour, moved out of `main.js`. `prefs.js` keeps the visitor's choices (`lobster-town-visit` in localStorage).
- `js/walk/scan.js` reads the finished village once and makes a table: every 20 cm the height of the floor, or "one cannot stand here". Nobody has to keep a list of walls: move a house and the map follows. It is made a few milliseconds per picture after Start.
- `js/walk/ground.js` answers questions about the table, `player.js` walks on it (0.3 m wide, eye 1.62 m, 1.75 m/s, faster 3.4), `input.js` turns keys, mouse, touch and gamepad into the same wishes, `places.js` has the borders and the names.
- `js/relax/spots.js` is the list of views. `js/sound/ambient.js` makes waves, wind, a bell buoy and steps. `js/interact/registry.js` holds things with a prompt (benches, ornaments, front doors, snowballs). `js/ui/` and `modes.css` are the menu and the few signs.
- `musicShow.calm(true)` rests the light choreography while the song goes on; `calm(false)` picks it up where the song is.

## To change something

- a new view for relaxing: one line in `js/relax/spots.js`
- a new view for the show: a shot in `js/camera.js`, its lens in `LENS`, its words in `VIEWS` (`js/ui/menu.js`), and a pool in `js/cameraPlan.js` if the music may choose it
- walking speed and eye height: `js/walk/player.js`; borders: `closed()` in `js/walk/places.js`
- something people should walk through, not into: `SKIP` in `js/walk/scan.js`; something low that nobody should climb: `WALL` there
- a new path: its line in `PATHS` (`js/snowDrifts.js`) lowers the drifts, but a snow bank or fence on it must be opened too (`js/mainStreet.js`, `js/westLane.js`); then add the way to `test/onFoot.test.js`, which walks every route
- stairs, landings and railings: `js/harbor/timber.js`. A step may be 0.36 m high; the map knows one floor per place, so nobody walks under a landing

## What was measured

1440 x 900 at double resolution, a Mac, another program busy on the graphics chip, before and after within the same minutes.

- the light show: 46.3 and 47.4 pictures a second before, 46.2 and 47.8 after: no difference
- one picture on High: show 35 ms, street 22, promenade 31, wharf 33, lighthouse point 33, views to relax 32 to 36
- 36 changes of mode: the same listeners, page elements, geometries and textures as after 6
- the walking map: 0.4 s of work in all; a step costs less than 0.001 ms
- 1.19 million simulated steps: nobody in the harbour, in a wall or stuck

## Known limits

- Houses open only in Visit the Houses. The walk ends at the sea wall, the rocks and the open snow.
- Pause stops the waves too: both hang on one sound clock, which keeps the lights in time. Music volume 0 leaves the waves alone.
- On foot, people are only pushed around, never pushed away: someone walking may come through you.
- The map is made once. Something that moves later (a new cart, say) needs its own circle, like the people have.

## Christmas Adventure: the twelve ornaments

Last night's wind took twelve ornaments off the trap tree on the wharf. Key 4 starts the hunt: walk as in Explore, take an ornament with E (or tap the words), G or the button gives a clue; asked a second time it also says how far and which way. A soft tinkle is heard within 11 m. What is found hangs on the trap tree, in every way to visit, and is kept in the browser. The twelfth starts the celebration (46 s, E ends it early); it can be seen again at the tree. "Hide the ornaments again" is under Options.

- `js/adventure/ornaments.js`: names, clues, hiding places, and the places on the tree. A new place must be reachable: `test/ornamentHunt.test.js` walks to all twelve.
- `js/adventure/ornamentShapes.js`: the figures. `hunt.js`: finding and saving. `finale.js`: the celebration. `chimes.js`: its bells and the tune. `mode.js` puts it on top of the walk.
- `js/adventure/kit.js` keeps the books (quests in steps, inventory, areas, flags) and is ready for a next adventure. People to talk to: `interactions.add({ kind: 'person', ... })` with the places in `js/people/placements.js`.

## Two things to do while exploring

Both are in Explore the Village, both can be left alone. Each keeps its own book in the browser (`lobster-town-delivery`, `lobster-town-snowballs`), so neither touches the other or the ornament hunt.

**Christmas Delivery.** At the stand in front of the bait shop E takes five parcels for five of the eight numbered front doors. Some labels have the number, some only describe the house; G or the button shows the next label, and one read for the second time also says how far and which way. E at a front door knocks: at the right one the parcel stays on the step. The stand gives five other parcels at any time, never the same five doors twice running; "Put the parcels back" under Options ends the round.

**Snowball Challenge.** On the promenade near the truck are two heaps: one minute, or practice without a clock. Click, E, a tap on the right half, the Throw button or A on a gamepad throws where one looks. Six cans on the sea wall, three bells between the lamp posts. Hits, accuracy and the best minute are counted; G starts over; walking away ends it.

- `js/activities/homes.js`: what a label can say about each door, and the dealing. The doors themselves are `DOORS` in `js/story/village.js`. `parcels.js`: the five parcels. `delivery.js`: the round.
- `js/activities/snowballs.js`: flight, weight, what is hit. A ball stops at anything the walking map found solid (`ground.solid`), so a new house needs no list. `targets.js`: cans and bells. `snowGame.js`: clock and counting.
- `js/activities/mode.js` puts both on top of the walk; `js/story/pastimes.js` has the stand, the heaps and the crate; `js/ui/taskSign.js` the sign; `sounds.js` the noises.
- `test/pastimes.test.js` carries ten parcels on foot, knocks at the wrong doors too, and throws a minute of snowballs.

## Visit the Houses: ten doors

Key 5. The eight numbered houses, the church and the lighthouse can be entered; what is inside is far larger than the house, and none is like another. Doors seen are kept in the browser (`houses` in the preferences).

- `js/wonders/doors.js`: the ten doors, their names and the room behind each. `visit.js` goes in and out, `mode.js` is the way of visiting, `gallery.js` the walk round the lighthouse lantern, `js/ui/doorSign.js` the ten little windows.
- Every room is a file with `build(renderer)` and returns `{ scene, start, exit, ground, update(now), dispose }`; `now` has the clock, the song (`music.js`: loudness, drums, the eight notes) and where one stands. A room is a scene of its own: the village and its five lamps are not touched and not drawn meanwhile. The three visited last stay in memory.
- To build with: `stage.js` (scene, lamps, reflections), `stuff.js` (wood, stone, snow... made by the graphics chip, no pictures), `sparks.js` (all small lights and flakes), `fir.js` (trees and garlands), `sky.js`, `ground.js` (floors, walls, the winding stair), `smooth.js` (animals in one skin).
- `test/houses.test.js` walks to and through all ten and climbs the lighthouse.
