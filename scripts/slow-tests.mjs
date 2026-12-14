/**
 * Fails when a unit test is slow: a test over a second belongs under `integration`
 * (`{ tags: ['integration'] }`), see docs/features/testing.md. Reads vitest's json report.
 * usage: node scripts/slow-tests.mjs <report.json> [limit in ms]
 */
import { readFileSync } from 'node:fs';

const [file, limit = '2500'] = process.argv.slice(2);
if (!file) throw new Error('usage: node scripts/slow-tests.mjs <report.json> [limit in ms]');
const report = JSON.parse(readFileSync(file, 'utf8'));

const slow = report.testResults.flatMap((suite) =>
	suite.assertionResults
		.filter((test) => test.status === 'passed' && (test.duration ?? 0) > Number(limit))
		.map(
			(test) =>
				`${Math.round(test.duration)} ms  ${suite.name.split('/src/')[1]}  ${test.title}`
		)
);
if (slow.length) {
	console.error(
		`${slow.length} unit test(s) over ${limit} ms: tag them { tags: ['integration'] } or make them smaller\n${slow.join('\n')}`
	);
	process.exit(1);
}
console.log(`no unit test over ${limit} ms`);
