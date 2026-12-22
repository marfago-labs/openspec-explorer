const test = require("node:test"), assert = require("node:assert/strict");
const S = require("../../app/js/sources.js");

test("parseHead: a branch, a nested branch name, a detached commit, and nonsense", () => {
  assert.deepEqual(S.parseHead("ref: refs/heads/main\n"), { branch: "main" });
  assert.deepEqual(S.parseHead("ref: refs/heads/spec/feature-x"), { branch: "spec/feature-x" });
  assert.deepEqual(S.parseHead("0123456789abcdef0123456789abcdef01234567\n"), { detached: "0123456" });
  assert.equal(S.parseHead(""), null);
  assert.equal(S.parseHead(undefined), null);
  assert.equal(S.parseHead("garbage"), null);
});

test("parseGitdirFile: reads the path a worktree's .git file points to", () => {
  assert.equal(S.parseGitdirFile("gitdir: F:/work/repo/.git/worktrees/wt\n"), "F:/work/repo/.git/worktrees/wt");
  assert.equal(S.parseGitdirFile("gitdir:   /home/u/repo/.git/worktrees/x  "), "/home/u/repo/.git/worktrees/x");
  assert.equal(S.parseGitdirFile("not a gitdir file"), null);
  assert.equal(S.parseGitdirFile(""), null);
});

test("segmentsWithin: the part of an absolute path below the folder the user picked", () => {
  assert.deepEqual(S.segmentsWithin("F:/work/ws/repo/.git/worktrees/wt", "ws"), ["repo", ".git", "worktrees", "wt"]);
  assert.deepEqual(S.segmentsWithin("F:\\work\\WS\\repo\\.git", "ws"), ["repo", ".git"]);   // Windows slashes, any case
  assert.deepEqual(S.segmentsWithin("/a/ws/b/ws/c", "ws"), ["c"]);                          // the last match wins
  assert.equal(S.segmentsWithin("Z:/somewhere/else/.git", "ws"), null);                     // outside what was picked
  assert.equal(S.segmentsWithin("", "ws"), null);
});

test("originHeadBranch: the remote's default branch", () => {
  assert.equal(S.originHeadBranch("ref: refs/remotes/origin/main\n"), "main");
  assert.equal(S.originHeadBranch("ref: refs/remotes/upstream/release/1.x"), "release/1.x");
  assert.equal(S.originHeadBranch("nonsense"), "");
  assert.equal(S.originHeadBranch(""), "");
});

const src = (key, extra = {}) => ({ key, folder: key, ...extra });

test("labelOf: the user's label, then the branch, then a detached commit, then the folder", () => {
  assert.equal(S.labelOf(src("a", { branch: "spec/x" }), { a: { label: "Mine" } }), "Mine");
  assert.equal(S.labelOf(src("a", { branch: "spec/x" }), {}), "spec/x");
  assert.equal(S.labelOf(src("a", { detached: "abc1234" }), {}), "detached abc1234");
  assert.equal(S.labelOf(src("a"), {}), "a");
  assert.equal(S.labelOf(src("a", { branch: "b" }), { a: { label: "   " } }), "b");   // a blank label is no label
  assert.equal(S.labelOf({ key: ".", folder: "" }, undefined), "openspec");
});
test("labelAll: no two sources share a label", () => {
  assert.deepEqual(S.labelAll([src("a", { branch: "main" }), src("b", { branch: "main" }), src("c", { branch: "main" })], {}), ["main", "main (2)", "main (3)"]);
});

test("pickBase: the user's choice wins", () => {
  const ss = [src("a", { branch: "main" }), src("b", { branch: "dev" })];
  assert.equal(S.pickBase(ss, { saved: "b", originHead: "main" }), "b");
});
test("pickBase: a saved choice that no longer exists is ignored", () => {
  assert.equal(S.pickBase([src("a", { branch: "main" })], { saved: "gone" }), "a");
});
test("pickBase: git's default branch comes before name guessing", () => {
  const ss = [src("a", { branch: "main" }), src("b", { branch: "release" })];
  assert.equal(S.pickBase(ss, { originHead: "release" }), "b");
});
test("pickBase: without git, a source named main, master, trunk or develop", () => {
  assert.equal(S.pickBase([src("x"), src("master")], {}), "master");
  assert.equal(S.pickBase([src("develop"), src("trunk")], {}), "trunk");   // the order of COMMON_BASES, not of the list
  assert.equal(S.pickBase([src("p", { branch: "main" }), src("q")], {}), "p");
});
test("pickBase: otherwise the first source, and an empty list gives nothing", () => {
  assert.equal(S.pickBase([src("x"), src("y")], {}), "x");
  assert.equal(S.pickBase([], {}), "");
});

test("looksLikeOpenspec: the folder itself holds specs or changes", () => {
  assert.equal(S.looksLikeOpenspec(["specs", "config.yaml"]), true);
  assert.equal(S.looksLikeOpenspec(["changes"]), true);
  assert.equal(S.looksLikeOpenspec(["src", "docs"]), false);
});

test("nothing in the rules mentions a project: they work for any names", () => {
  const ss = [src("one", { branch: "feature/anything-at-all" }), src("two", { branch: "whatever" })];
  assert.deepEqual(S.labelAll(ss, {}), ["feature/anything-at-all", "whatever"]);
  assert.equal(S.pickBase(ss, {}), "one");
});

test("isHidden and visible: hidden sources are left out, everything else stays in order", () => {
  const ss = [src("a"), src("b"), src("c")];
  const ov = { b: { hidden: true }, c: { label: "Renamed" } };
  assert.equal(S.isHidden("b", ov), true);
  assert.equal(S.isHidden("c", ov), false);      // a label alone does not hide
  assert.equal(S.isHidden("a", ov), false);
  assert.equal(S.isHidden("a", undefined), false);
  assert.deepEqual(S.visible(ss, ov).map((s) => s.key), ["a", "c"]);
  assert.deepEqual(S.visible(ss, {}).map((s) => s.key), ["a", "b", "c"]);
});
test("a hidden source can never be the base", () => {
  const ss = [src("main"), src("other")];
  const shown = S.visible(ss, { main: { hidden: true } });
  assert.equal(S.pickBase(shown, { saved: "main" }), "other");   // the saved choice is gone from the list
});

test("packed-refs: local and remote branch names, comments and peeled lines ignored", () => {
  const t = "# pack-refs with: peeled fully-peeled sorted\nabc1234def5678 refs/heads/main\nabc1234def5678 refs/heads/spec/x\nabc1234def5678 refs/remotes/origin/dependabot/y\n^abc1234def5678\nabc1234def5678 refs/tags/v1\n";
  assert.deepEqual(S.parsePackedRefs(t), { local: ["main", "spec/x"], remote: ["dependabot/y"] });
  assert.deepEqual(S.parsePackedRefs(""), { local: [], remote: [] });
  assert.deepEqual(S.parsePackedRefs(undefined), { local: [], remote: [] });
});

test("unseen branches: shown ones are left out, the rest is sorted into three groups", () => {
  const r = S.unseenBranches({ local: ["main", "chore/a", "docs/z", "spec/shown"], remote: ["main", "chore/a", "remote-only", "HEAD", "spec/shown"], checkedOut: ["main", "docs/z", "spec/shown"], held: ["main", "spec/shown"] });
  assert.deepEqual(r, { checkedOut: ["docs/z"], localOnly: ["chore/a"], remoteOnly: ["remote-only"] });
});

test("unseen branches: nothing to report when every branch is shown, and no data gives empty groups", () => {
  assert.deepEqual(S.unseenBranches({ local: ["main"], remote: ["main"], checkedOut: ["main"], held: ["main"] }), { checkedOut: [], localOnly: [], remoteOnly: [] });
  assert.deepEqual(S.unseenBranches({}), { checkedOut: [], localOnly: [], remoteOnly: [] });
});

test("unseen branches: a name is listed once even when git repeats it", () => {
  assert.deepEqual(S.unseenBranches({ local: ["a", "a"], remote: [], checkedOut: [], held: [] }).localOnly, ["a"]);
});
