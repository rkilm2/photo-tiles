# Photo tile puzzle

A picture puzzle that runs in a phone's browser. Drag the shuffled tiles to rebuild the photo. Tap New puzzle for a random picture that suits how you hold the phone. Tiles that belong together merge when they touch.

- `index.html`: the screen, styling and touch controls
- `game.js`: the rules (`node --test` runs the checks in `game.test.js`)
- `pictures.js`: finds pictures on Wikimedia Commons. Edit the word lists at the top to change the subjects.
- `sw.js`, `manifest.webmanifest`, `icons/`: Home Screen icon and offline play

Your own photos stay on your device. Fetched pictures come from Wikimedia Commons, with the photographer credited in the game. The Fredoka font is used under the license in `font-license.txt`.
