# Phase Lab v0.5

Open `index.html` in a browser to run the signal generator. Keep the folder together. No package installation or build command is needed. Playback starts muted.

## Try the modulation demo

1. In the opening saturation row, change the rate of b to 2 Hz. The small graph should show four cycles across two seconds.
2. Move Depth to zero. The green trace should become flat. Increase Depth to see the swing grow.
3. Press Freeze to inspect the waves together. Freeze affects the display. Use Mute to stop playback.

## Find the code

Open this entire folder in VS Code. Save changes and reload the browser to see them. Reloading resets the current experiment.

| File | What to look for |
| --- | --- |
| index.html | Panels, buttons and script loading order |
| style.css | Layout, graph dimensions and colors |
| js/effects.js | Presets, generator waves and shared helpers |
| js/expressions.js | How typed math becomes a function |
| js/modulation.js | Sliders, LFO timing, miniature graphs and the effect chain |
| js/audio.js | Sample generation, output checks, scheduling and muting |
| js/controls.js | Creating and editing rows, sliders and presets |
| js/graph.js | Main plot, zoom, pan, freeze and animation |
| js/main.js | Initial formula and startup settings |

The scripts share one browser scope and load in the order listed in index.html. Keep main.js last.

## Your first change

In `js/main.js`, change `rate:0.5` to `rate:1`. Save and reload. The opening LFO preview should now show two cycles. To make this your first development commit, run these commands from this folder once the initial version is committed.

```sh
git status
git diff
git add js/main.js
git commit -m "Start the demo LFO at 1 Hz"
git log --oneline -3
```

The first two commands show what changed. The next two select and record the change. The last command shows recent commits.

## Using a fresh source ZIP

If you downloaded the ZIP, extract it and open the folder containing this README. To start a local history in that copy, open VS Code's integrated terminal in the folder and run these commands once, before editing.

```sh
git init -b main
git add .gitignore README.md index.html style.css js
git status
git commit -m "Start Phase Lab from v0.5"
git tag v0.5.0
```

If you opened the already initialized project, use `git status` and `git log --oneline` to inspect its history. Use one working copy for future edits.
