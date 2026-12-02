# Deployment — GitHub Pages

## How it works

`.github/workflows/deploy.yml` runs on every push to `main`:

1. `npm ci`
2. `npm run typecheck`
3. `npm run lint`
4. `npm run test`
5. `npm audit --omit=dev --audit-level=high`
6. `npm run build` with `VITE_BASE=/<repository-name>/`
7. verifies `dist/index.html`, `dist/manifest.webmanifest`, `dist/sw.js`
8. uploads `dist` as a Pages artefact
9. deploys with `actions/deploy-pages`

A separate Playwright job runs in parallel (advisory — see `TESTING.md`); it has
already been green in CI and publishes an HTML report artefact.
Pull requests run the same verification without deploying
(`.github/workflows/pr-check.yml`).

## One-time repository setup

1. **Settings → Pages → Build and deployment → Source: GitHub Actions.**
   (Not "Deploy from a branch" — the workflow publishes the artefact.)
2. **Settings → Actions → General → Workflow permissions:** read/write is fine;
   the workflow only requests `pages: write` and `id-token: write`.
3. Push to `main` (or run the workflow manually from the Actions tab).
4. The deployment URL appears in the workflow summary and in
   Settings → Pages: `https://<user>.github.io/<repository>/`.

## Base path handling

`vite.config.ts` resolves the base in this order:

1. `VITE_BASE` environment variable (used by CI; must end with `/`),
2. `/<repo>/` when `GITHUB_ACTIONS=true`,
3. `/` otherwise (local dev, custom domain).

Because assets, the manifest `start_url`/`scope`, the icon URLs and the service
worker registration all derive from `import.meta.env.BASE_URL`, a project page
under a subpath works without any code changes.

### Custom domain

Set `VITE_BASE=/` in the workflow env (or delete the `VITE_BASE` line) and add a
`CNAME` file to `public/`. Everything else resolves from the base.

## Verifying a deployment

```bash
curl -sI https://<user>.github.io/<repo>/ | head -1        # 200
curl -s  https://<user>.github.io/<repo>/manifest.webmanifest | head -c 200
curl -sI https://<user>.github.io/<repo>/sw.js | head -1   # 200, JS content type
```

Browsers only register a service worker on HTTPS (or localhost), which Pages
provides.

## Local production check

```bash
npm run build
npm run preview          # http://localhost:4173
```

`preview` serves the same artefacts Pages will serve, including the service
worker, so install/offline behaviour can be tested before deploying.

## Rollback

Redeploy an earlier successful run from the Actions tab ("Re-run all jobs" on a
previous workflow run), or revert the commit on `main`. The service worker's
prompt-based update means clients pick up the change on the next launch.

## Hosting elsewhere

The build is a static SPA with hash routing, so any static host works (Netlify,
Cloudflare Pages, Vercel, S3, nginx). Set `VITE_BASE` to the subpath if there is
one. No server-side rendering or rewrite rules are required.
