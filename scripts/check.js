/**
 * check — runs every quality gate at the same time and exits non-zero if any
 * of them fails. CI runs the same npm scripts, so a pass here predicts a pass
 * there. Every gate runs to the end even when another fails, and output is
 * printed per gate, only for those that failed.
 *
 * Usage: npm run check, or npm run check -- lint test:run for a subset.
 */
import { spawn } from 'node:child_process';

const GATES = ['lint', 'test:run', 'build', 'typecheck:worker', 'test:worker'];

const requested = process.argv.slice(2);
const unknown = requested.filter((gate) => !GATES.includes(gate));
if (unknown.length > 0) {
  console.error(`Unknown gate: ${unknown.join(', ')}. Choose from: ${GATES.join(', ')}`);
  process.exit(2);
}

const runGate = (gate) =>
  new Promise((resolve) => {
    const startedAt = Date.now();
    const chunks = [];
    const child = spawn('npm', ['run', '--silent', gate], {
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    const finish = (passed, reason) => {
      const seconds = ((Date.now() - startedAt) / 1000).toFixed(1);
      console.log(`${passed ? 'PASS' : 'FAIL'}  ${gate}  ${seconds}s${reason ? `  (${reason})` : ''}`);
      resolve({ gate, passed, output: Buffer.concat(chunks).toString() });
    };

    child.stdout.on('data', (chunk) => chunks.push(chunk));
    child.stderr.on('data', (chunk) => chunks.push(chunk));
    child.on('error', (error) => finish(false, error.message));
    // A gate killed by a signal closes with code null, which must not count as a pass
    child.on('close', (code, signal) => finish(code === 0, signal ?? (code ? `exit ${code}` : '')));
  });

const results = await Promise.all((requested.length > 0 ? requested : GATES).map(runGate));
const failures = results.filter(({ passed }) => !passed);

failures.forEach(({ gate, output }) => {
  console.log(`\n--- ${gate} ---\n${output.trimEnd()}`);
});

process.exitCode = failures.length > 0 ? 1 : 0;
