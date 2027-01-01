# Categories browser checks

Use the running development app at `http://localhost:5173`. Open a dedicated
Playwright CLI session and run the checks separately from `bun test`.

```sh
playwright-cli -s=categories open --browser=chromium http://localhost:5173
bun scripts/categories-browser.js
playwright-cli -s=categories close
```

The script creates isolated temporary contexts and closes them even on failure.
It checks desktop and mobile navigation, offline edits after loading, controls,
keyboard focus, duplicate handling, confirmation and cancellation, repeated
submissions, back navigation and persistence after reload.

Compare the PNGs under `/tmp/categories-{empty,list,dialog,last}-{en,id}-{light,dark}-{375,600,601,768,1280}.png`
against a previous run at the same height of 800px. Preserve prior screenshots
before rerunning because another run replaces files with matching names.
Inspect the empty state, keyboard focus, long names, translated actions, dialog
and final visible row above the mobile dock. Failures also save a screenshot
under `/tmp/categories-failed-*.png`.
