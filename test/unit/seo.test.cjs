// What search engines and link previews read. Every copy has a title, a description and preview text;
// the hosted copy gets its address, a picture, app data, robots.txt and sitemap.xml at deploy (tools/add-seo.mjs).
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..", "..");
const read = (f) => fs.readFileSync(path.join(root, f), "utf8");
const tool = () => import("../../tools/add-seo.mjs");
const html = read("app/index.html");
const SITE = "https://example.org/";   // made up

const meta = (page, key) => {
  const m = page.match(new RegExp(`<meta (?:name|property)="${key.replace(/[.:]/g, "\\$&")}" content="([^"]*)">`));
  return m && m[1];
};
const count = (page, s) => page.split(s).length - 1;
const ldJson = (page) => {
  const m = page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  return m && JSON.parse(m[1]);
};
const policy = (page) => page.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)">/)[1];

test("every copy says what the app is in its title, description and preview text", () => {
  const title = html.match(/<title>([^<]+)<\/title>/)[1];
  assert.match(title, /^OpenSpec Explorer: /);
  assert.ok(title.length <= 60, `the title is ${title.length} characters: search results cut it`);
  const d = meta(html, "description");
  assert.ok(d, "no description");
  assert.ok(d.length >= 70 && d.length <= 160, `the description is ${d.length} characters`);
  assert.match(d, /OpenSpec/);
  assert.equal(meta(html, "og:title"), title);
  assert.equal(meta(html, "og:description"), d);
  assert.equal(meta(html, "og:type"), "website");
  assert.equal(meta(html, "og:site_name"), "OpenSpec Explorer");
  assert.equal(meta(html, "twitter:card"), "summary_large_image");
  for (const k of ["description", "og:title", "og:description", "og:type", "og:site_name", "twitter:card"]) {
    assert.equal(count(html, `="${k}"`), 1, `${k} appears more than once`);
  }
});

test("the start screen has one heading and a sentence a search engine can read without running the app", () => {
  const intro = html.match(/<div id="intro" class="intro"><h1>([^<]+)<\/h1><p>([^<]+)<\/p><\/div>/);
  assert.ok(intro, "no intro on the start screen");
  assert.match(intro[1], /OpenSpec/);
  assert.ok(intro[2].length > 80);
  assert.equal(count(html, "<h1"), 1, "the page has one top heading");
  assert.ok(html.indexOf('id="intro"') < html.indexOf('id="demostart"'), "the intro comes before the demo");
});

test("the committed app names no address and has no app data: only the hosted copy does", () => {
  assert.ok(!/rel="canonical"|og:url|og:image|application\/ld\+json/.test(html));
  for (const f of ["robots.txt", "sitemap.xml", "og.png"]) {
    assert.ok(!fs.existsSync(path.join(root, "app", f)) || read(".gitignore").includes(`app/${f}`), `app/${f} would be committed`);
    assert.ok(JSON.parse(read("package.json")).files.includes(`!app/${f}`), `app/${f} would be in the npm package`);
  }
});

test("the tab gets its title back after printing", () => {
  const js = read("app/js/app.js");
  assert.match(js, /const PAGE_TITLE = document\.title;/);
  assert.match(js, /addEventListener\("afterprint", [^\n]*document\.title = PAGE_TITLE;/);
});

test("siteUrl takes a plain https address and ends it with one slash", async () => {
  const { siteUrl } = await tool();
  assert.equal(siteUrl("https://example.org"), SITE);
  assert.equal(siteUrl("https://example.org/"), SITE);
  assert.equal(siteUrl("https://example.org//"), SITE);
  assert.equal(siteUrl("https://someone.github.io/repo"), "https://someone.github.io/repo/");
  assert.equal(siteUrl("https://EXAMPLE.org/Repo/"), "https://example.org/Repo/");
  for (const bad of [undefined, "", "example.org", "http://example.org/", "javascript:alert(1)", "ftp://example.org/",
    "https://u:p@example.org/", "https://example.org/?q=1", "https://example.org/#x", "https://example.org/a'b", "https://example.org/a&b",
    "data:text/html,<b>x</b>", "file:///C:/x"]) {
    assert.throws(() => siteUrl(bad), /address/, String(bad));
  }
  // quotes, angle brackets and spaces come back %-encoded, so they can never end an attribute
  for (const odd of ['https://example.org/a"b', "https://example.org/<x>", "https://example.org/a b"]) {
    const u = siteUrl(odd);
    assert.ok(!/["'<>\s]/.test(u), u);
  }
});

test("addSeo adds the address, the picture and the app data once, after the preview text", async () => {
  const { addSeo, PICTURE, PICTURE_SIZE, REPO } = await tool();
  const out = addSeo(html, "https://example.org", "1.2.3");
  assert.equal(count(out, `<link rel="canonical" href="${SITE}">`), 1);
  assert.equal(meta(out, "og:url"), SITE);
  assert.equal(meta(out, "og:image"), SITE + PICTURE);
  assert.equal(meta(out, "og:image:width"), String(PICTURE_SIZE[0]));
  assert.equal(meta(out, "og:image:height"), String(PICTURE_SIZE[1]));
  assert.ok(meta(out, "og:image:alt").length > 10);
  assert.ok(out.indexOf('name="twitter:card"') < out.indexOf('rel="canonical"'));
  assert.ok(out.indexOf("Content-Security-Policy") < out.indexOf("application/ld+json"), "the policy comes first");
  assert.ok(out.includes('</script>\n</head>'), "the app data ends <head>");
  const data = ldJson(out);
  assert.equal(data["@type"], "WebApplication");
  assert.equal(data.url, SITE);
  assert.equal(data.description, meta(html, "description"));
  assert.equal(data.softwareVersion, "1.2.3");
  assert.equal(data.isAccessibleForFree, true);
  assert.equal(data.offers.price, "0");
  assert.equal(data.codeRepository, REPO);
  assert.equal(data.image, SITE + PICTURE);
  const back = out.replace(/\n<link rel="canonical"[\s\S]*?og:image:alt"[^>]*>/, "").replace(/<script type="application\/ld\+json">[^\n]*\n/, "");
  assert.equal(back, html, "nothing else changes");
});

test("addSeo leaves the security policy alone: the app data is never run, so no script is allowed", async () => {
  const { addSeo } = await tool();
  const out = addSeo(html, SITE, "1.2.3");
  assert.equal(policy(out), policy(html));
  assert.equal(count(out, "<script"), count(html, "<script") + 1);
  assert.match(out, /<script type="application\/ld\+json">/);
});

test("addSeo refuses a bad address or version, and a page that already has them", async () => {
  const { addSeo } = await tool();
  assert.throws(() => addSeo(html, "http://example.org/", "1.2.3"), /address/);
  assert.throws(() => addSeo(html, "", "1.2.3"), /address/);
  for (const v of [undefined, "", "latest", "v1.2.3"]) assert.throws(() => addSeo(html, SITE, v), /version/, String(v));
  assert.throws(() => addSeo(addSeo(html, SITE, "1.2.3"), SITE, "1.2.3"), /already/);
  assert.throws(() => addSeo(html.replace(/<meta name="twitter:card"[^>]*>/, ""), SITE, "1.2.3"), /twitter:card/);
  assert.throws(() => addSeo(html.replace(/<meta name="description"[^>]*>/, ""), SITE, "1.2.3"), /description/);
});

test("text in the app data cannot end its script element or break out of it", async () => {
  const { addSeo } = await tool();
  const hostile = html.replace(/(<meta name="description" content=")[^"]+/, "$1a </script><script>alert(1)</script> &lt;/script&gt; b");
  const out = addSeo(hostile, SITE, "1.2.3");
  const block = out.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1];
  assert.ok(!block.includes("<"), "a < inside the data");
  assert.equal(count(out, "<script"), count(hostile, "<script") + 1);
  assert.match(JSON.parse(block).description, /<\/script>/, "the text is kept, written safely");
});

test("robots.txt lets every crawler in and names the sitemap; the sitemap lists the one page", async () => {
  const { robots, sitemap } = await tool();
  assert.equal(robots("https://example.org"), `User-agent: *\nAllow: /\n\nSitemap: ${SITE}sitemap.xml\n`);
  const xml = sitemap("https://someone.github.io/repo");
  assert.match(xml, /^<\?xml version="1\.0" encoding="UTF-8"\?>\n<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/);
  assert.equal(count(xml, "<loc>"), 1);
  assert.match(xml, /<loc>https:\/\/someone\.github\.io\/repo\/<\/loc>/);
  assert.throws(() => robots("http://example.org"), /address/);
  assert.throws(() => sitemap("example.org"), /address/);
  assert.ok(!sitemap("https://example.org/<x>").includes("<x>"));
});

test("the preview picture exists at the size the tags say", async () => {
  const { PICTURE_FROM, PICTURE_SIZE } = await tool();
  const b = fs.readFileSync(path.join(root, PICTURE_FROM));
  assert.equal(b.toString("latin1", 1, 4), "PNG");
  assert.deepEqual([b.readUInt32BE(16), b.readUInt32BE(20)], PICTURE_SIZE);
  assert.ok(b.length < 300 * 1024, "a preview picture over 300 KB may not be shown");
});

test("the hosted-copy workflow adds them with the site's own address, after the demo and before the upload", () => {
  const wf = read(".github/workflows/pages.yml").replace(/\r\n/g, "\n");
  assert.match(wf, /- uses: actions\/configure-pages@v\d+\n\s+id: pages\n/);
  assert.match(wf, /run: node tools\/add-seo\.mjs "\$\{\{ steps\.pages\.outputs\.base_url \}\}"/);
  const at = (s) => { const i = wf.indexOf(s); assert.ok(i > 0, s); return i; };
  assert.ok(at("tools/add-demo.mjs") < at("tools/add-seo.mjs"));
  assert.ok(at("id: pages") < at("tools/add-seo.mjs"));
  assert.ok(at("tools/add-seo.mjs") < at("upload-pages-artifact"));
});
