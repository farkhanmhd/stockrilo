# Users browser checks

Run `bun run dev --host 127.0.0.1 --port 5187 --strictPort` in one terminal.
With Playwright CLI and Chrome installed, run these commands in another terminal.

```sh
playwright-cli -s=users7 open http://127.0.0.1:5187
bun scripts/users-browser.js
playwright-cli -s=users7 close
```

For cached Playwright Chromium, pass `--config=/path/to/config.json` to
`open` with `{"browser":{"browserName":"chromium","launchOptions":{"channel":"chromium"}}}`.

This standalone check runs separately from `bun test`. Two tabs in a disposable
context compete to initialize one Owner. After reload, the test loads the
fixture, switches offline, reopens IndexedDB and checks that a duplicate
username write and repeated setup leave the records unchanged. The benchmark
migrates a separate Dexie v1 Settings database and checks valid and invalid
passwords, PINs and recovery codes. The context closes and the benchmark
database is deleted in finally blocks. Reload uses Vite, so this does not
test offline app startup.

## Desktop sample

Apple M1 MacBook Air (MacBookAir10,1), headless Chromium 157.0.8103.15,
one offline run. Times cover successful client operations. Frame counts and
the longest interval between animation callbacks, including the start and end
of each operation, indicate main-thread responsiveness during the sample.

| Operation            | Duration (ms) | Frames | Maximum gap (ms) |
| -------------------- | ------------: | -----: | ---------------: |
| Create Owner         |           171 |     11 |               17 |
| Verify password      |            55 |      3 |               17 |
| Verify PIN           |            55 |      4 |               17 |
| Verify recovery code |            55 |      4 |               17 |
