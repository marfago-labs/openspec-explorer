# Running and hosting OpenSpec Explorer

## What the viewer is

- The whole viewer is the `app/` folder: static HTML, CSS and JavaScript. It has no build step, no runtime dependencies and no backend.
- It needs a secure context (`http://localhost` or `https://`), because the folder picker is only available there. It runs in Chrome and Edge on the desktop.
- It makes no network requests of its own. The folder you pick is read and written inside the browser, and settings stay in the browser's local storage.
- The hosted copy at <https://marcofago.com/openspec-explorer/> adds one thing at deploy time: Cloudflare Web Analytics, which counts page loads. It sets no cookies, and it sends the page address without the part after `#` or `?`, so the names of specs and changes are not sent. The npm package and a copy you host yourself do not include it.
- It contains no project data, so hosting it exposes no specs. `examples/openspec` is a made-up sample and is not part of `app/`.

## Ways to run it

| | How you get it | What you need | Updates | Offline |
| --- | --- | --- | --- | --- |
| **npm** | `npx openspec-explorer` | Node 22 or later | `npx openspec-explorer@latest` runs the newest version | With a global install (`npm i -g openspec-explorer`) |
| **A hosted copy** | Open its address | Nothing installed | On the next reload | Once installed as an app |
| **Installed app** | From a hosted copy or a local server, use the browser's install icon | Chrome or Edge | With the address it was installed from | Yes |
| **From a clone** | `npm start`, `python tools/serve.py`, or `tools/serve.cmd` on Windows | Git, and Node or Python | `git pull` | Yes |

## Hosting your own copy

Any static web server or static hosting service can serve `app/` as it is, for example on an internal host behind your organisation's sign-in.

- Serve it over HTTPS. No server-side code or rewrite rules are needed, and it works from a sub-path such as `/openspec-explorer/`.
- `index.html` sets a strict content security policy in a `<meta>` tag: only the site's own scripts, no inline scripts, no requests to other hosts. Some protections, such as `frame-ancestors`, can only be sent as an HTTP header; set them on your server if you need them.
- The service worker (`sw.js`) fetches from the network first and uses its cache only when offline, so a new version shows on the next reload.
- Settings and installed apps belong to the exact address (scheme, host and port). Keep the address stable once people use it.
