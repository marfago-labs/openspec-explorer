# Releasing OpenSpec Explorer

This guide is for maintainers. A release ships the same `app/` folder two ways:

- **npm package** `openspec-explorer`: the `openspec-explorer` command serves the viewer on localhost and opens it (`bin/openspec-explorer.mjs`).
- **Hosted copy**: `app/` on GitHub Pages, at <https://marcofago.com/openspec-explorer/>.

## How a release works

npm versions are *staged*, not published directly. The release workflow uploads the version to npm's staging area, and it goes live only when a maintainer approves it with two-factor authentication. No npm token is stored in the repository: the workflow authenticates with npm trusted publishing (OIDC).

A version tag (`v*`) starts two workflows:

- `release.yml` checks that the tag matches `package.json`, runs `npm test`, shows the package contents, stages the version on npm, and creates a GitHub release whose text is that version's section of `CHANGELOG.md`. It stops before the tests when the changelog has no notes for the tag. npm adds provenance when the repository is public.
- `pages.yml` runs `npm test`, then publishes `app/` to GitHub Pages. It also runs by hand from the Actions tab, from any commit.

Both stamp `app/js/build.js` (`tools/stamp-build.mjs`, from `git describe`) before they publish, so the page knows where it was built from. Only a build made exactly at the tag of its own version, with nothing uncommitted, shows as a release ("0.2.0"). A hosted copy published by hand between releases shows as "0.2.0+3 (abc1234)" with a "not a release" mark, and a copy run from local files as "0.2.0 (local files)". The committed `build.js` stays unstamped; a unit test checks that.

## Making a release

1. Write what the release changes under `## Unreleased` in `CHANGELOG.md`, grouped as *Added*, *Changed* and *Fixed*, and commit it.
2. Check that `npm test` passes and that `npm pack --dry-run` lists only `app/`, `bin/`, `package.json`, `README.md`, `CHANGELOG.md` and `LICENSE`. `test/unit/package.test.cjs` checks the package contents too.
3. Bump the version, and push the commit and its tag:

   ```sh
   npm version patch        # or minor / major
   git push --follow-tags
   ```

   `npm version` updates `package.json` and `app/js/version.js`, renames `## Unreleased` in `CHANGELOG.md` to `## X.Y.Z - <today>` under a new empty Unreleased section, commits, and tags `vX.Y.Z`. When the Unreleased section is empty it stops before changing anything.
4. When the Release workflow has passed, approve the staged version, either on npmjs.com (the package's **Staged Packages** tab) or from a terminal signed in as a maintainer:

   ```sh
   npm stage list openspec-explorer
   npm stage approve <stage-id> --otp <code>   # or: npm stage reject <stage-id>
   ```

   Until it is approved, the version is not on npm.

Staging needs npm 11.15 or later. The workflow updates npm if the runner's copy is older.

## Repository settings the workflows rely on

- **npm trusted publisher** (npmjs.com, package › Settings › Trusted publisher › GitHub Actions): owner `marfago-labs`, repository `openspec-explorer`, workflow `release.yml`, environment `npm`. Leave **Allow npm publish** and **Allow npm dist-tag** unticked, so the workflow can only stage. Set publishing access to "Require two-factor authentication and disallow tokens".
- **GitHub Pages** (repository Settings › Pages): Source *GitHub Actions*. The `github-pages` environment (Settings › Environments) must allow deployments from the branch `main` and from tags `v*`; by default it allows `main` only, and a deploy from a tag is refused.
- **Visit counting on the hosted copy** (repository Settings › Secrets and variables › Actions › Variables): `CF_WEB_ANALYTICS_TOKEN` holds the site token from Cloudflare Web Analytics (the site set to *Enable with JS Snippet installation*). `pages.yml` then runs `tools/add-analytics.mjs`. Without the variable, as in a fork, the hosted copy counts nothing.
- **If the repository is ever deleted and created again**, delete the npm trusted publisher and add it again with the same values. npm ties it to the original repository, and staging fails with `E401` until it is re-added.
- **Optional approval in GitHub** (repository Settings › Environments › `npm` › Required reviewers): each release workflow then waits for a reviewer before it runs.

## How users get updates

- `npx openspec-explorer@latest` runs the newest version; plain `npx openspec-explorer` may reuse a cached one. A global install (`npm i -g openspec-explorer`) updates with `npm update -g openspec-explorer`.
- The hosted copy and installed apps update on the next reload, because the service worker fetches from the network first. Its cache, named after the version, is used only offline.
- The help dialog (`?`) and the start screen show the version and whether it is a release, so users can report what they run.

## Changing the icons

Edit `app/icons/icon.svg`, and `icon-maskable.svg`, which must keep its marks inside the middle 80%. Then run `npm run icons` to render the PNGs with the installed Edge (set `BROWSER=chrome` to use Chrome), and commit the PNGs.
