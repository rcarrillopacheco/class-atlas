# Browser views

## Keep a feature together

Each feature folder has a `view.html` template, a `styles.css` stylesheet, and a `view.js` factory. Keep controls, event handlers, and mutable state with the view that owns the interaction.

| Feature | Responsibilities |
| --- | --- |
| [Equipment](../src/equipment/) | Class filters, the From and To milestone range, search, sorting, grouping, and equipment rows. |
| [Crafting](../src/crafting/) | Recipe dropdowns, material and station lookups, and links back to the weapons that use them. The explorer in [explorer.js](../src/crafting/explorer.js) follows registered recipes and possible sources by ID, indexes yields on first use and keeps its own history. Equipment uses the same dropdown renderer. |
| [Loadout](../src/loadout/) | The progression phase and milestone limits, equipped items, accessory slots and suggestions, and modifier selection. Change calculations in [stats.js](../src/loadout/stats.js), result cards or comparison tables in [results.js](../src/loadout/results.js), and the searchable chooser and rows of buttons in [picker.js](../src/loadout/picker.js). |

Shell markup and navigation buttons live in [index.html](../src/index.html). Use the [shared stylesheet](../src/styles.css) for theme tokens, common controls, and page layout. Reuse the [DOM helpers](../src/shared/dom.js) for common elements and the [browser catalog helpers](../src/shared/catalog.js) for class options, weapon ownership, and progression lookups.

## Connect views through the app

The [app entry point](../src/app.js) constructs the views and passes callbacks between them. Equipment rows call `equipItem` for weapons, armor, and accessories. Loadout owns the selection and updates the dock and results. A change to the Equip button’s placement belongs in Equipment. A change to what happens to the selected loadout milestone belongs in Loadout.

Each Loadout chooser and row of buttons drives a hidden select that holds the value, the options and their milestone groups. The view's change handlers listen to the select, and the tests set the select directly or click the visible control. Fill a new select from the view script rather than the template, because the test harness does not read template options.

Follow that pattern when adding another interaction. Expose the action from the owning factory and pass it to the caller through the app. This keeps filters, selected items, focus, and return navigation under the control of the code that manages them.

## Package and check an edit

The [packager](../scripts/build/page.cjs) reads the view templates and styles from its `views` list. Browser scripts share a private scope in the order given by `appScripts`. When splitting a browser script, add the new file to that list before the code that needs it. A new top-level view also needs a template marker and navigation button in the shell, plus registration and wiring in the app. Each template marker appears exactly once.

Run `npm test` to rebuild and exercise the [feature tests](../tests/). Their [test harness](../tests/support/atlas.cjs) runs the bundled app with a small DOM implementation. For a UI change, open the built HTML and exercise the affected control and any transition it triggers. For layout changes, check both themes and viewport sizes around the affected breakpoint.
