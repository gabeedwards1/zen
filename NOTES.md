# Working on Zen

Drag a hole around, everything falls in, the hole grows. No bombs, no timer, no shopping list. A level ends when every item is gone.

All code, models, textures and sounds are made here; nothing is taken from another game.

## Play it on this Mac

    npm install
    npm run serve      # open http://localhost:8090

## Put it on an iPhone

Needs Xcode and Node 24 (`nvm use`).

    npm run sync
    npm run open       # choose the iPhone at the top of Xcode, press Run

Run `npm run sync` after any change in `src/` or `www/`.

## Where things are

- `src/physics.js` gravity, the moving hole, hole sizes, growth
- `src/items.js` each item's size and collision shape
- `src/fits.json` smallest hole each item drops through. Measured: run `node test/fits.mjs` after changing items or `RADII`
- `src/models.js` how each item looks
- `src/levels.js` themes and arrangements. Every level is built from its number, so levels never run out
- `src/view.js` camera, floors, hole, shadows
- `src/main.js` touch, sound, haptics, saving, menus

## Tests

- `npm test` plays levels 1 to 24 without a screen: no stack may fall by itself, and every item must be collectable
- `node test/through.mjs` plays level 1 to the end in Chrome and checks saving
- `node test/shots.mjs 3 6` takes pictures of levels in `test/out`
