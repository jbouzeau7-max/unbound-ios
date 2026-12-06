import { expect, test } from 'bun:test';

import {
	dropBaseline,
	dropReason,
	parseJetsamKills,
	relaunchCommands,
	type CommandRunner,
} from '~/device-drops';

const jetsam = `{"bug_type":"298"}
${JSON.stringify({
	processes: [
		{ name: 'SpringBoard', rpages: 86400, reason: 'highwater' },
		{ name: 'Discord', rpages: 20012 },
	],
})}`;

function shell(output: string) {
	return { ok: true, stdout: JSON.stringify({ output }) };
}

test('names the processes a jetsam report killed', () => {
	expect(parseJetsamKills(jetsam)).toEqual(['SpringBoard (highwater, 1350 MB)']);
	expect(parseJetsamKills('not a report')).toEqual([]);
});

test('explains an iOS drop by the jetsam report that appeared since the baseline', async () => {
	let files = 'Discord-2026-10-28.ips\n';
	const run: CommandRunner = async (command) => {
		const line = command.at(-1)!;

		return line.startsWith('cat ') ? shell(jetsam) : shell(files);
	};
	const target = { kind: 'ios', udid: 'abc' } as const;
	const baseline = await dropBaseline(target, run);

	expect(await dropReason(target, baseline, run)).toBeUndefined();

	files += 'JetsamEvent-2026-10-29-221629.ips\n';

	expect(await dropReason(target, baseline, run)).toBe(
		'jetsam killed SpringBoard (highwater, 1350 MB)',
	);
});

test('relaunches Discord on iOS', () => {
	expect(relaunchCommands({ kind: 'ios', udid: 'abc' }).map((command) => command[1])).toEqual([
		'ui_action',
		'shell_exec',
	]);
});
