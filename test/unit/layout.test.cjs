// The layout at each screen width: the menu on the left is a slide-in up to one width and can be a rail of icons above
// it. logic.js holds that width; style.css and app.js must use the same one, or the button and the page would disagree.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const L = require("../../app/js/logic.js");

const app = path.join(__dirname, "..", "..", "app");
const read = (f) => fs.readFileSync(path.join(app, f), "utf8").replace(/\r\n/g, "\n");
const css = read("style.css"), js = read("js/app.js"), html = read("index.html");

// the bodies of every @media block whose condition is exactly `cond`, braces matched
function mediaBlocks(text, cond) {
  const out = [], head = `@media ${cond} {`;
  for (let i = text.indexOf(head); i >= 0; i = text.indexOf(head, i + 1)) {
    let depth = 0, j = i + head.length - 1;
    for (; j < text.length; j++) { if (text[j] === "{") depth++; else if (text[j] === "}" && --depth === 0) break; }
    out.push(text.slice(i + head.length, j));
  }
  return out;
}
const outsideMedia = (text) => text.replace(/@media[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, "");

test("the narrow-screen width is 900px, as a media query and a test on a width", () => {
  assert.equal(L.NARROW_MAX, 900);
  assert.equal(L.NARROW_QUERY, "(max-width: 900px)");
  for (const w of [320, 390, 768, 899, 900, "900"]) assert.equal(L.isNarrow(w), true, String(w));
  for (const w of [901, 1024, 1280, 1920]) assert.equal(L.isNarrow(w), false, String(w));
});

test("style.css makes the menu a slide-in at exactly the narrow width", () => {
  const narrow = mediaBlocks(css, L.NARROW_QUERY).join("\n");
  assert.match(narrow, /#tree \{[^}]*position: absolute/, "the menu leaves the page flow");
  assert.match(narrow, /body\.navopen #tree \{[^}]*transform: none/, "and slides in when opened");
  assert.match(narrow, /body\.navopen #scrim \{[^}]*display: block/, "with a scrim behind it");
});

test("style.css keeps the rail to wider screens only, starting one pixel above the narrow width", () => {
  const wide = mediaBlocks(css, `(min-width: ${L.NARROW_MAX + 1}px)`).join("\n");
  assert.match(wide, /body\.navrail #tree \{[^}]*width: \d+px/, "the rail is in the wide-screen block");
  assert.ok(!/navrail/.test(outsideMedia(css)), "no rail rule applies at every width");
  assert.ok(!mediaBlocks(css, L.NARROW_QUERY).some((b) => /navrail/.test(b)), "the narrow block never styles the rail");
  const w = Number(/body\.navrail #tree \{[^}]*width: (\d+)px/.exec(wide)[1]);
  assert.ok(w >= 48 && w <= 80, `the rail is ${w}px wide: room for an icon and its badge, no more`);
});

test("style.css shows the menu button at every width", () => {
  assert.match(outsideMedia(css), /#menu \{[^}]*display: inline-flex/);
  assert.ok(!/#menu[^{]*\{[^}]*display: none/.test(css), "nothing hides it");
});

test("style.css hides the list beside a spec on screens narrower than a spec page needs", () => {
  assert.match(mediaBlocks(css, "(max-width: 1100px)").join("\n"), /\.toc \{[^}]*display: none/);
});

test("app.js asks the browser with the shared narrow width, never one of its own", () => {
  assert.match(js, /matchMedia\(L\.NARROW_QUERY\)/);
  assert.ok(!/matchMedia\(["'`]\(max-width/.test(js), "no hard-coded media query");
});

test("index.html has the menu button for assistive technology, and the help lists [", () => {
  assert.match(html, /<button id="menu"[^>]*aria-expanded="false"/);
  assert.match(html, /<kbd>\[<\/kbd> collapse the menu on the left to icons and counts, or expand it/);
});

test("style.css shows a card's tools at the narrow width, where they wrap onto a line of their own", () => {
  assert.match(outsideMedia(css), /\.req \.tools \{[^}]*opacity: 0/, "hidden until hover on a wide screen");
  assert.ok(mediaBlocks(css, L.NARROW_QUERY).some((b) => /\.req \.tools \{[^}]*opacity: 1/.test(b)), "always shown on a narrow one");
});

test("the Dashboard's added, modified and removed bars use the badges' colours, by name", () => {
  const dash = read("js/dashboard.js");
  assert.match(dash, /\["ADDED", "k-added"\], \["MODIFIED", "k-modified"\], \["REMOVED", "k-removed"\]/);
  const badge = (k) => new RegExp(`\\.kind\\.${k} \\{[^}]*color: var\\((--[a-z-]+)\\)`).exec(css)[1];
  const bar = (k) => new RegExp(`\\.k-${k} \\{[^}]*background: var\\((--[a-z-]+)\\)`).exec(css)[1];
  for (const k of ["added", "modified", "removed"]) assert.equal(bar(k), badge(k), k);
  assert.ok(!/\.k[123] \{/.test(css), "the old series colours are gone");
});

test("a card's tools show on hover or keyboard focus, not after a click inside the card", () => {
  assert.match(css, /\.req:hover \.tools, \.req:has\(:focus-visible\) \.tools \{[^}]*opacity: 1/);
  assert.ok(!/\.req:focus-within \.tools/.test(css), "a click on the chip or a button would pin them");
});

test("charts count in the accent blue in both themes, so there is one blue for links and amounts", () => {
  const roots = [/:root \{([^}]*)\}/.exec(css)[1], /:root\[data-theme="dark"\] \{([^}]*)\}/.exec(css)[1]];
  for (const r of roots) assert.match(r, /--series-1: var\(--accent\);/);
  assert.ok(!/--series-2/.test(css), "the orange series colour is gone: added, modified and removed have their own");
  for (const k of ["hbar", "cbar", "gbar"]) assert.match(css, new RegExp(`\\.${k} \\{[^}]*background: var\\(--series-1\\)`), k);
});

test("requirements with no scenario are amber in the Scenarios chart, as no test is, and only when there are some", () => {
  assert.match(css, /\.cbar\.zero \{[^}]*background: var\(--mod-ink\)/);
  assert.match(css, /\.tdot\.none \{[^}]*background: var\(--mod-ink\)/, "the same amber as no test");
  assert.match(read("js/dashboard.js"), /class="cbar \$\{i === 0 && n \? "zero" : ""\}"/, "zero only when the count is above 0");
  assert.ok(!/\.cbar\.zero \{[^}]*--crit/.test(css), "not red: red is removed");
});

test("the tests split on the Dashboard uses the dots' colours: green tested, amber untested, grey no ID", () => {
  const bg = (sel) => (new RegExp(`${sel.replace(/\./g, "\\.")} \\{[^}]*background: var\\((--[a-z0-9-]+)\\)`).exec(css) || [])[1];
  assert.equal(bg(".t-ok"), bg(".tdot.ok"));
  assert.equal(bg(".t-none"), bg(".tdot.none"));
  assert.equal(bg(".t-noid"), "--ink-2");
  assert.match(css, /\.seg\.t-ok, \.seg\.t-none, \.seg\.t-noid \{[^}]*color: var\(--k-ink\)/, "numbers on the parts are readable");
});

test("the focus star is styled once, in amber, and stays on the line of the name it follows", () => {
  assert.match(css, /\.fstar \{[^}]*color: var\(--mod-ink\)/);
  assert.match(js, /`&nbsp;<span class="fstar" role="img" aria-label="\$\{L\.FOCUS_TIP\}" title="\$\{L\.FOCUS_TIP\}">\$\{L\.FOCUS_STAR\}<\/span>`/);
});

test("the Dashboard charts stack into one column on a narrow window instead of overflowing it", () => {
  assert.match(css, /\.dgrid \{ grid-template-columns: repeat\(auto-fit, minmax\(min\(380px, 100%\), 1fr\)\); \}/);
  assert.match(css, /\.cards \{ grid-template-columns: repeat\(auto-fill, minmax\(min\(300px, 100%\), 1fr\)\); \}/);
});

test("SC-23 the scan settings sit on the Code tab, each box labelled, full width and wrapping its rule", () => {
  const code = html.slice(html.indexOf('data-settab-panel="code"'), html.indexOf('data-settab-panel="changes"'));
  for (const id of ["set-scantests", "set-scanskip", "set-testrule"]) assert.ok(code.includes(`id="${id}"`), `${id} is on the Code tab`);
  assert.match(code, /<label for="set-scantests">Also count as tests/);
  assert.match(code, /<label for="set-scanskip">Skip when scanning/);
  assert.match(css, /#settings textarea, #settings input:not\(\[type=checkbox\]\):not\(\[type=radio\]\) \{[^}]*width: 100%; box-sizing: border-box;/);
  assert.match(css, /#settings \.scanbuiltin p \{[^}]*overflow-wrap: anywhere;/, "the long rule wraps on a phone");
  assert.match(js, /\$\("set-scantests"\)\.addEventListener\("input", showTestRule\)/, "the rule shown follows the typing");
});
test("SC-23 the out-of-date notice takes a line of its own in the scan bar", () => {
  assert.match(js, /<span class="scanstop scanold" role="status">/);
  assert.match(css, /\.scanstop \{ flex: 1 1 100%;/);
});

test("the logo beside the name is the app's own icon, the one in the tab and the manifest", () => {
  assert.match(html, /<span class="brand"><img class="logo" src="icons\/icon\.svg" alt="" width="22" height="22"><span class="bname">OpenSpec Explorer<\/span><\/span>/);
  assert.match(html, /<link rel="icon" href="icons\/icon\.svg"/);
  assert.doesNotMatch(css, /\.logo \{[^}]*gradient/, "no separate drawing that can drift from the icon");
});

test("after Later, the New version button sits in the top bar at every width, keeping only its icon on a phone", () => {
  assert.match(html, /<button id="updatechip" hidden [^>]*aria-label="A new version is available"><i data-ic="refresh"><\/i><span class="lbl">New version<\/span><\/button>/);
  assert.match(css, /#updatechip\[hidden\] \{ display: none; \}/);
  const narrow = mediaBlocks(css, "(max-width: 640px)").join("\n");
  assert.match(narrow, /#updatechip \.lbl \{ display: none; \}|#updatechip \.lbl[^{]*\{ display: none; \}|, #updatechip \.lbl \{ display: none; \}/);
  for (const block of mediaBlocks(css, "(max-width: 900px)")) assert.doesNotMatch(block, /#updatechip \{[^}]*display: none/, "never hidden where the help button is");
  assert.match(html, /<p class="help appver appupdate" id="appupdate" hidden>/);
  assert.match(html, /id="appcheck" class="mini">Check for a new version<\/button>/);
});

test("the menu button is a plain icon: no border or fill until pointed at, a ring for the keyboard, never squeezed", () => {
  assert.match(css, /#menu \{[^}]*flex: none;[^}]*width: 36px;/, "the top bar never squeezes it");
  assert.match(css, /#menu \{[^}]*background: transparent; border-color: transparent;/);
  assert.match(css, /#menu:hover \{ background: var\(--hover\); border-color: transparent;/);
  assert.match(css, /#menu:focus-visible \{ outline: 2px solid var\(--accent\);/);
  assert.match(css, /#menu \.ic \{ width: 18px; height: 18px; \}/);
  assert.match(css, /body\.navrail #tree \.ic \{ width: 18px; height: 18px; \}/, "the same size as the rail's icons");
});
test("the menu button's margin undoes the top bar's padding at each width, so it sits over the menu's icons", () => {
  // the menu's icons sit 26px from the left at full width: padding + margin + half the 36px button = 26
  const at900 = mediaBlocks(css, "(max-width: 900px)").join("\n"), at640 = mediaBlocks(css, "(max-width: 640px)").join("\n");
  const rail = mediaBlocks(css, "(min-width: 901px)").join("\n");
  assert.match(css, /\nheader \{[^}]*padding: 8px 16px;/);
  assert.match(css, /\n#menu \{[^}]*margin-left: -8px;/, "wide: 16 - 8 + 18 = 26");
  assert.match(at900, /header \{ padding: 8px 12px;/);
  assert.match(at900, /#menu \{ display: inline-flex; margin-left: -4px; \}/, "up to 900px: 12 - 4 + 18 = 26");
  assert.match(at640, /header \{[^}]*padding: 8px;/);
  assert.match(at640, /#menu \{ margin-left: 0; \}/, "up to 640px: 8 + 0 + 18 = 26");
  assert.match(rail, /body\.navrail #tree \{ width: 62px;/);
  assert.match(rail, /body\.navrail #menu \{ margin-left: -3\.5px; \}/, "the rail: 16 - 3.5 + 18 = 30.5, the middle of its 62px less its border");
  assert.match(at900, /body\.navopen #menu \{ background: var\(--hover\);/, "pressed while the menu is slid in");
});

test("in a short window only the settings body gives way: the heading, tab bar and footer keep their height", () => {
  assert.match(css, /#settings \.settabs \{ flex: none;/, "the tab bar scrolls sideways, so without this it shrinks to nothing");
  assert.match(css, /#settings \.sethead \{[^}]*flex: none;/);
  assert.match(css, /#settings \.setfoot \{ flex: none;/, "Save stays in view");
  assert.match(mediaBlocks(css, "(max-height: 640px)").join("\n"), /#settings \.setbody \{ min-height: 0; \}/);
});

test("every scroll bar is quiet: thin, in the theme's colours, drawn only while in use, one rule for all", () => {
  assert.match(css, /^\* \{ scrollbar-width: thin; scrollbar-color: transparent transparent; \}$/m);
  assert.match(css, /^\*:hover, \*:focus-within \{ scrollbar-color: var\(--axis\) transparent; \}$/m);
  const rules = css.split("\n").filter((l) => /scrollbar-(width|color)/.test(l));
  assert.equal(rules.length, 2, "no area styles its own scroll bar:\n" + rules.join("\n"));
  assert.match(css, /\.toc \{ scrollbar-gutter: stable; overscroll-behavior: contain;/);
});

test("SC-24 Scan code sits in the top bar, after Reload: an icon on a narrow screen, faded when off, a dot when out of date", () => {
  assert.match(html, /<button id="reload"[^]*?<\/button>\s*<button id="scan" data-scan hidden aria-label="Scan code"><i data-ic="scan"><\/i><span class="lbl">Scan code<\/span><i class="scandot" hidden><\/i><\/button>/);
  assert.match(mediaBlocks(css, "(max-width: 1100px)").join("\n"), /#scan \.lbl \{ display: none; \}/, "an icon wherever the top bar is full");
  assert.match(css, /#scan\.off \{ opacity: \.55;/);
  assert.match(css, /#scan \.scandot \{[^}]*background: var\(--mod-ink\)/);
  assert.equal((js.match(/data-scan/g) || []).length, 1, "the page draws no Scan code of its own; only the click handler names it");
});

test("a full top bar squeezes the status, the source list and the focus, never a button into two lines", () => {
  assert.match(mediaBlocks(css, "(min-width: 641px)").join("\n"), /header > button \{ white-space: nowrap; flex: none; \}/);
  assert.match(css, /#srcsel \{ min-width: 0; flex: 0 1 auto; text-overflow: ellipsis; \}/);
});

test("AD-HINT the ADR folder has a note that is read out when it changes, and the Dashboard link adds the pattern", () => {
  assert.match(html, /<input id="set-adr"[^>]*>\s*<p id="set-adrnote" class="help adrnote" role="status" hidden><\/p>/);
  assert.match(css, /\.adrnote \{ color: var\(--mod-ink\);/);
  assert.match(js, /\$\("set-adr"\)\.addEventListener\("input", renderAdrNote\)/, "the note follows the folder as it is typed");
  assert.match(js, /closest\("\[data-adron\]"\)\) \{ addAdrPattern\(\); return; \}/);
});

test("PL-01 PL-02 PL-03 a Pipeline button is a real button that names what it opens, and is checked before the card's link", () => {
  assert.match(js, /<button type="button" class="mini ptog \$\{cls\}" data-ptog aria-expanded="false" aria-controls="\$\{id\}"/);
  const click = js.slice(js.indexOf('document.addEventListener("click"'));
  assert.ok(click.indexOf("[data-ptog]") > -1 && click.indexOf("[data-ptog]") < click.indexOf('t.closest("[data-go]")'), "a press opens a part of the card, never the change");
  assert.match(css, /\.ptog \{ display: inline-flex; align-items: center;/);
});

test("the full top bar uses short labels where it is tight, so wider fonts still fit", () => {
  assert.match(css, /@media \(min-width: 641px\) and \(max-width: 1440px\) \{ #open \.lbl \{ display: none; \} #open \.lbl-s \{ display: inline; \} \}/);
  assert.match(css, /@media \(min-width: 641px\) and \(max-width: 1100px\) \{ #reload \.lbl, #searchbtn kbd \{ display: none; \} \}/);
  assert.match(css, /@media \(min-width: 901px\) and \(max-width: 1440px\) \{ #searchbtn \{ min-width: 160px; \} \}/, "up to 900px the search shrinks as it likes");
  assert.match(html, /<button id="reload"[^>]*aria-label="Reload"/, "as an icon, Reload keeps its name for screen readers");
});
