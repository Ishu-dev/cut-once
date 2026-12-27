![A green wardrobe opens, closes, then comes apart and lands as marked boards on plywood sheets](media/demo.gif)

# Cut Once

Set the size of a wardrobe, look inside it, then drag one slider and watch it come apart onto the plywood sheets it is cut from. Out comes a cut list, a shopping list and a DXF drawing for the carpenter.

**[Design a wardrobe](https://ishu-dev.github.io/cut-once/)** (works on a phone, nothing to install)

![Every board on its sheet, marked with the letter from the cut list](media/cut.png)

## What you get

- **Cut list** with a letter for each kind of board, in the size the saw should cut. Taped edges are already allowed for.
- **Sheet layouts** for 8 × 4 ft plywood that use only straight, edge-to-edge cuts, because a panel saw cannot turn a corner.
- **DXF** in millimetres, with the front view, dimensions and every sheet on named layers.
- **Shopping list:** edge tape, hinges, handles, drawer slides and rails.
- **A link** that reopens the same wardrobe.

It also warns you when something will not work: a side longer than a sheet, a shelf likely to sag, a rail too low for long clothes, or a depth too small for a hanger.

## How it is built

Each bay is its own box with its own plinth, so the wardrobe goes through a door in pieces. The carcass, shelves and doors are 18 mm, backs and drawer bases 6 mm, drawer boxes 12 mm.

| File | Job |
|---|---|
| [`docs/wardrobe.js`](docs/wardrobe.js) | Turns the size into boards, hardware and warnings |
| [`docs/nest.js`](docs/nest.js) | Fits boards on sheets, trying several hundred arrangements |
| [`docs/dxf.js`](docs/dxf.js) | Writes the drawing |
| [`docs/app.js`](docs/app.js) | The page and the 3D view, using three.js |

## Checks

```sh
npm test                  # the model, the sheets and the DXF
node tests/browser.mjs    # the page in Chrome, needs playwright-core
```

The tests build 260 random wardrobes. For the 85 that can be built from standard sheets, every board must land on a sheet exactly once with room for the blade, and the boards must fill the size asked for. On the sample wardrobe and 80 of the random ones, no two boards may share the same space.

On 30 random wardrobes the layouts needed 456 sheets. The [rectpack](https://github.com/secnot/rectpack) library, using the same straight-cut rule, needed 457. Neither is guaranteed to find the fewest possible. The DXF was opened with [ezdxf](https://ezdxf.mozman.at), which found no errors.

## Limits

- No wardrobe has been built from this yet. Have a carpenter check the list before cutting.
- Hinged doors or none. Sliding doors need different sizes and are not covered.
- The sag warning is an estimate. It assumes 60 kg per square metre of shelf and a cautious stiffness for plywood.
- Hinge counts go by door height only, so heavy doors may need more.

The subject came from a [reel by naman.ai.aec](https://www.instagram.com/reel/DgxRalzA1P7/) about automating interior drawings. The method, code and design here are my own.

MIT licence. [three.js](https://threejs.org) is MIT. Fonts: Stardos Stencil and Barlow, from Google Fonts.
