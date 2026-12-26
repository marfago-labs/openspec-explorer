"use strict";
// The demo's tour: one step for each view of the viewer, in the order a new user meets them.
// Each step opens a page (go) and points at what mark selects, mostly the page's menu entry, when it is on screen.
// The text speaks about the demo project in demo/; tools/add-demo.mjs packs that folder.
(function (root) {
  const STEPS = [
    { go: "/", mark: '#tree a[data-go="/"]', title: "Welcome to the demo",
      text: "This is Shortlink, a made-up link shortener. Its folder holds two checkouts of one repository: main, and a worktree of the branch add-analytics. Each has specs, changes, code, tests and ADRs. The tour opens each view in turn: use Next, or the arrow keys." },
    { go: "/dashboard", mark: '#tree a[data-go="/dashboard"]', title: "Dashboard",
      text: "The project at a glance: how many requirements the specs hold, how far each change is, which requirements a test mentions, and which ADRs the specs cite. ADR 0003 is cited but not written yet." },
    { go: "/pipeline", mark: '#tree a[data-go="/pipeline"]', title: "Pipeline",
      text: "Every active change, at its stage. add-qr-codes has no tasks yet, add-analytics is being built, and expiring-links has not changed for 11 days." },
    { go: "/c/expiring-links", mark: '#tree a[data-go="/c/expiring-links"]', title: "A change",
      text: "Its proposal, design and tasks, and what it does to the specs: it adds LNK-06 and changes LNK-03. Tick a task to save it; in the demo the edit stays in this tab." },
    { go: "/f/specs%2Flinks%2Fspec.md", mark: '#tree a[data-go="/f/specs%2Flinks%2Fspec.md"]', title: "A spec",
      text: "The requirements as they stand. The chip beside each one says how many tests mention its ID, and the side list shows where you are." },
    { go: "/reqs", mark: '#tree a[data-go="/reqs"]', title: "All requirements",
      text: "Every requirement of the specs and the changes in one list you can search. The Test files column comes from the code scan: the tests in test/, and in checks/, which the demo's scan settings count as tests too." },
    { go: "/focus", mark: '#tree a[data-go="/focus"]', title: "Focus",
      text: "Pick the change you are working on. This page then shows only what it needs, and the star scopes the menu and the other views to it." },
    { go: "/timeline", mark: '#tree a[data-go="/timeline"]', title: "Timeline",
      text: "When each change started and when it was archived, from the dates in its folder." },
    { go: "/compare", mark: '#tree a[data-go="/compare"]', title: "Compare",
      text: "Two changes side by side. add-analytics, expiring-links and add-qr-codes all change LNK-03, so they have to agree which one is archived first." },
    { go: "/matrix", mark: '#tree a[data-go="/matrix"]', title: "Matrix",
      text: "Requirements, or specs, crossed with the changes: which change touches which requirement, and which requirements no change touches." },
    { go: "/branches", mark: '#tree a[data-go="/branches"]', title: "Branches",
      text: "Each checkout compared with the base, main. The add-analytics worktree has more tasks done and a new requirement, AN-04, and it does not have add-qr-codes, which is only on main. Switch checkouts with the list at the top." },
    { go: "/adr?n=ADR%200001", mark: "", title: "ADRs",
      text: "Architecture decision records are read from docs/adr/ of the repository. A reference such as ADR 0001 in a spec opens its file; Settings says where the folder is." },
    { go: "/", mark: "#open", title: "Your turn",
      text: "Open your own openspec folder, or the folder of a repository, with Open folder at the top. Your files stay on your computer. Take the tour again from the Demo bar above the page." },
  ];

  // Where the tour box goes. On a narrow screen it is a sheet at the foot of the screen (the CSS places it).
  // Otherwise it sits beside what it points at (below it when that is in the top bar), kept inside the window
  // and under the top bar, or in the bottom right corner when there is nothing to point at.
  // target and box: { left, top, width, height }; view: { width, height, top }, top being where the page starts.
  const GAP = 12, EDGE = 16;
  function place(target, box, view, narrow) {
    if (narrow) return { sheet: true };
    const minTop = (view.top || 0) + 8, maxLeft = view.width - box.width - EDGE, maxTop = view.height - box.height - EDGE;
    if (!target || !target.width) return { left: maxLeft, top: maxTop };
    if (target.top + target.height <= (view.top || 0)) {   // in the top bar: under it
      return { left: Math.max(EDGE, Math.min(target.left, maxLeft)), top: target.top + target.height + GAP, arrow: "up" };
    }
    const left = Math.min(target.left + target.width + GAP, maxLeft);
    const top = Math.max(minTop, Math.min(target.top + target.height / 2 - box.height / 2, maxTop));
    return { left, top, arrow: left === target.left + target.width + GAP ? "left" : "" };
  }

  const api = { STEPS, place };
  if (typeof module !== "undefined") module.exports = api; else root.SpecTour = api;
})(typeof window !== "undefined" ? window : globalThis);
