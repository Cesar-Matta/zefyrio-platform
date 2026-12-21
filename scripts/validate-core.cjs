// Two complete rounds required by the project's handoff.
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const commands = [
  [require.resolve('typescript/bin/tsc'), '--noEmit'],
  [path.join(path.dirname(require.resolve('eslint/package.json')), 'bin/eslint.js'), 'src', '--quiet'],
  ['scripts/i18n-audit.mjs'],
  ['scripts/regression-core.cjs'],
  ['scripts/regression-mission.cjs'],
  ['scripts/regression-qa.cjs'],
  ['scripts/regression-operations.cjs'],
  ['scripts/regression-admin.cjs'],
  [require.resolve('next/dist/bin/next'), 'build', '--webpack'],
];
for (let round = 1; round <= 2; round++) {
  for (const args of commands) {
    console.log(`ROUND ${round} START ${args.join(' ')}`);
    const result = spawnSync(process.execPath, args, { stdio: 'inherit' });
    if (result.error || result.status !== 0) {
      if (result.error) console.error(result.error);
      process.exit(result.status || 1);
    }
    console.log(`ROUND ${round} PASS ${args[0]}`);
  }
}
