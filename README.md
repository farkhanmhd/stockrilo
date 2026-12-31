# Stockrilo

Stockrilo is a point-of-sale frontend for cafés and small shops. Try the register demo on the home page or open Settings to configure a business on this device.

## Run locally

Install [Bun](https://bun.sh/) and a current Node.js LTS release. From the project root, run the following commands.

```sh
bun install --frozen-lockfile
bun run dev
```

Open the URL printed by Vite. No backend or API key is required for the demo or settings.

## Explore the app

| Route                  | What you can do                                                                     |
| ---------------------- | ----------------------------------------------------------------------------------- |
| `/`                    | Try the sample menu and receipt.                                                    |
| `/app`                 | Explore the register workspace and navigation.                                      |
| `/settings`            | Edit business information and choose a business type.                               |
| `/settings/language`   | Switch between English and Indonesian and select a currency.                        |
| `/settings/tax`        | Enable tax, edit its name and percentage, and choose inclusive or checkout pricing. |
| `/settings/appearance` | Choose Light, Dark, or System.                                                      |
| `/settings/security`   | Save an inactivity timeout or select Off.                                           |

**Auto-lock is not enforced yet.** Saving a timeout does not secure an unattended register.

Business settings are stored in IndexedDB through Dexie. Language and theme preferences use local storage. These settings stay in the current browser profile. Clearing site data removes them.

## Deploy the public pages

Set `VITE_SITE_URL` to the production origin, including the protocol and excluding paths, queries and fragments. Run `bun run build` and publish `dist/`. The build generates English HTML at `/` and Indonesian HTML at `/id/`. Both pages use the café illustration for social previews. Without an origin, local builds omit the sitemap and absolute URLs from the static metadata.

Serve the two public HTML files and static assets directly. The URL determines the language of the landing page, including on back and forward navigation. The app uses the saved language preference.

Rewrite requests for `/login`, `/forgot-password`, `/setup`, `/app`, `/settings` and their subpaths to `/app.html` without changing the browser URL. This shell carries `noindex` before React starts. Keep missing assets and unknown paths as HTTP 404 responses.

## Development

The app uses React 19, TypeScript, Vite, TanStack Router, Tailwind CSS 4, and shadcn components built on Base UI.

| Command              | Purpose                                                    |
| -------------------- | ---------------------------------------------------------- |
| `bun test`           | Run the settings and localization tests.                   |
| `bun run check:i18n` | Check the translation catalogs and their usage.            |
| `bun run check`      | Run translation and Ultracite checks.                      |
| `bun run typecheck`  | Run the TypeScript no-emit check.                          |
| `bun run build`      | Check TypeScript projects and bundle the app into `dist/`. |
| `bun run preview`    | Serve the production build locally.                        |

Edit routes under `src/routes/`. The Vite router plugin regenerates `src/routeTree.gen.ts` during development. Commit route tree changes with their routes so TypeScript can resolve them on a fresh checkout.

Shared settings controls live in `src/components/commons/settings/`. Business settings are managed in `src/modules/settings/`. Update both `src/i18n/locales/en.json` and `src/i18n/locales/id.json` when changing interface text.

### Landing regression checks

Run `bun test scripts/landing-metadata.test.tsx` for metadata coverage. For hydration and storage checks, run `bun run build`, open `http://localhost:5173` in Playwright CLI with Vite running, then run `bun scripts/landing-browser.js [session-name]`. The script serves the local build inside an isolated browser context.
