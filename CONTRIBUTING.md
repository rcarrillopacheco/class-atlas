# Contributing to Class Atlas

## Run the atlas locally

From the repository root, use Node.js 20 or newer and run `npm test`. This builds the atlas and runs the regression suite. With Node alone, run `node scripts/build.cjs` followed by `node --test`. Open `dist/Class Atlas.html` directly in a browser. Run `npm run build` after an edit to preview it. The project requires no package installation.

## Add or correct equipment

1. Start with a neighboring entry in `data/equipment/<class>/weapons.json` or `data/equipment/<class>/armor.json`. Check the item's acquisition method against its official wiki page, including any Calamity changes. Set its stage to the earliest milestone where it can be obtained and explain the drop, purchase, or crafting requirement in the note.
2. Copy the stage spelling from `data/phases.json`. Order in this file determines progression across the app. For a milestone rename, update every catalog reference in the same change.
3. For a full item record, include its origin, wiki link, and local sprite path following the existing entries. Use lowercase, hyphenated sprite filenames and preserve wiki credits. Shared armor records live in `data/equipment/armor.json`. Each class’s armor file lists the sets it uses by exact name and origin, with a class-specific acquisition note.
4. Every weapon and armor entry needs loadout stats, or the build stops. Run `npm run fetch-stats` and review the changes to the generated stat files, or add the entry to `data/stats-overrides.json`.
5. For a new class, add its ID, display label, damage type, and weapon kinds to `data/classes.json`. Add its weapon and armor files under `data/equipment/<class>/`. The build, wiki importers, class selectors, and filter checks read the registry. A class with no weapon subtypes uses an empty `kinds` object.

For a manual recipe or material fix, use `data/recipe-overrides.json` so the change survives the next wiki refresh. For a weapon stat, armor effect, or accessory fix, use `data/stats-overrides.json`.

## Work on a view

Each of `src/equipment/`, `src/crafting/`, and `src/loadout/` contains the HTML, CSS, and JavaScript for that view. Edit `src/app.js` for navigation between views. Put a shared control or catalog lookup in `src/shared/` when multiple views use it.

The packager in `scripts/build/page.cjs` inserts the view templates and styles into `src/index.html` and wraps the browser scripts in a single private scope. Each view keeps its controls and state in its own factory. When you add a browser script, include it in the packager’s script list. Catalog validation and override handling live in the corresponding loader in `scripts/build/`.

## Submit a change

Every feature merged or pushed to `main` must be complete and verified end to end. Keep work in progress on a feature branch or in a draft pull request. Before marking a pull request ready, check which existing views, controls, and data the feature affects. Include the supporting data, assets, and integrations in the same change, and verify that they work together in the built app.

For example, when adding items to the equipment filters, include recipes for any craftable additions covered by the crafting feature. Verify that those items appear under the intended filters, show their recipes, and can be found through their ingredients and stations in the crafting guide where applicable. New weapons and armor also need their loadout stats, and should be checked in the Loadout view.

Run `npm test` for app and catalog changes. For a progression edit, find the item in the built app with its class and phase selected and confirm it appears under the intended milestone. For a layout change, check the affected view in both themes.

Keep a pull request focused on one change. Describe what changed and how you checked it. Link the relevant wiki page for data corrections and include a screenshot when it helps reviewers see a UI change. Include source files and required sprites in the diff. The build produces the shareable HTML locally.
