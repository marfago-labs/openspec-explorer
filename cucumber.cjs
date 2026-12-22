// Browser-level scenarios (BDD). Run with: npm run test:bdd
module.exports = {
  default: {
    require: ["test/bdd/support/*.cjs", "test/bdd/steps/*.cjs"],
    format: ["progress-bar", "summary"],
    publishQuiet: true,
  },
};
