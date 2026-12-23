// Where this copy was built from. null here: a copy run from local files, which may hold changes made after a release.
// The hosted copy and the npm package get this line from tools/stamp-build.mjs when they are built (never committed),
// for example { tag: "v0.2.0", ahead: 3, commit: "abc1234", date: "2026-12-23" }: 3 commits after v0.2.0, not a release.
const APP_BUILD = null;
