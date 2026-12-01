#!/usr/bin/env node
// Command-line check for tour files (ADR 0009); the code lives in the built cli bundle.
const { main } = require('../dist/cli/index.js');

main(process.argv.slice(2)).then((code) => {
  process.exitCode = code;
});
