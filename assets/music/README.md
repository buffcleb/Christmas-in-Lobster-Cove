# Drop your MP3s here

Put your Christmas tracks (mp3 / wav / flac) in this folder, then run:

    npm run setup-audio   # once — creates .venv-audio/ and installs demucs (~2 GB)
    npm run separate      # separates stems + writes assets/analysis/*.json

The app automatically picks up everything in `assets/analysis/manifest.json`
and plays those tracks instead of the built-in synth arrangements.
Last track in the playlist (alphabetical order) gets the grand finale:
Santa crossing the moon + fireworks volley.

Tip: name files so they sort into show order, e.g.
  01-carol-of-the-bells.mp3
  02-jingle-bells.mp3
  03-finale.mp3