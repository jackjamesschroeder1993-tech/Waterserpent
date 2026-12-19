# Neon Oche

A darts scorer that runs in the phone browser. It watches the board through the
back camera, works out where each dart landed and keeps score.

Games: 501 (301/701, double or straight out), Cricket, Around the Clock,
Shanghai, Killer, Pub Crawl and Loser Drinks. "Pub rules" adds drinking
forfeits to any game.

No build step and no dependencies: plain HTML, CSS and ES modules.

## Running it

The camera only works over HTTPS (or on `localhost`), so the folder has to be
served, not opened as a file:

    python3 -m http.server 8000     # then open http://localhost:8000/

"Demo board" mode uses a simulated camera, so everything can be tried without
a dartboard. "Keypad" mode is plain manual scoring.

## How the camera scoring works

1. **Calibration.** You drag four dots onto known wire crossings on the double
   ring; "Auto-align" then fine-tunes them against the ring colours. That gives
   a homography between the picture and the board face.
2. **Detection.** Each frame is compared with the last settled frame. When the
   picture stops moving, whatever changed is the new dart.
3. **Tip.** The dart sticks out of the board, so the camera pose says which end
   of the changed blob is the tip. The tip is mapped onto the board and scored.
4. **Takeout.** When the picture matches the empty board again, the darts have
   been pulled and it's the next player's turn.

`js/vision.js` is the detector, `js/board.js` the board geometry, `js/games.js`
the rules, `js/sim.js` the simulated camera, `js/app.js` the interface.

## Tests

    node --test test/logic.test.mjs   # rules and geometry
    node test/e2e.mjs                 # drives the page in a browser (Playwright)
    node test/accuracy.mjs 60         # detector accuracy on the simulated camera

The accuracy figures are from a simulation. They have not been measured on a
real board.
