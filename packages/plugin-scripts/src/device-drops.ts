import { safeParse, Type, type Static } from '@unbound-app/contracts/schema';

export type DropTarget = { kind: 'ios'; udid: string };

export type DropBaseline = { crashFiles: Set<string> };

export type CommandRunner = (command: string[]) => Promise<{ ok: boolean; stdout: string }>;

const CRASH_DIRECTORY = '/var/mobile/Library/Logs/CrashReporter';
const IOS_BUNDLE = 'com.hammerandchisel.discord';
const PAGE_BYTES = 16_384;

const jetsamReportSchema = Type.Object({
	processes: Type.Optional(
		Type.Array(
			Type.Object({
				name: Type.Optional(Type.String()),
				reason: Type.Optional(Type.String()),
				rpages: Type.Optional(Type.Number()),
			}),
		),
	),
});

const shellReplySchema = Type.Object({ output: Type.Optional(Type.String()) });

type JetsamProcess = NonNullable<Static<typeof jetsamReportSchema>['processes']>[number];

/**
 * @description Names every process a jetsam report killed, with the reason and its memory.
 * @param report The `.ips` report: a JSON header line followed by the JSON body.
 * @returns One `name (reason, MB)` entry per killed process.
 */
export function parseJetsamKills(report: string): string[] {
	const body = report.slice(report.indexOf('\n') + 1);
	let processes: JetsamProcess[] = [];

	try {
		const parsed = safeParse(jetsamReportSchema, JSON.parse(body));

		processes = parsed.success ? (parsed.data.processes ?? []) : [];
	} catch {
		return [];
	}

	return processes
		.filter((process) => process.reason)
		.map((process) => {
			const megabytes = Math.round(((process.rpages ?? 0) * PAGE_BYTES) / 1_048_576);

			return `${process.name ?? 'unknown'} (${process.reason}, ${megabytes} MB)`;
		});
}

function iosShell(target: Extract<DropTarget, { kind: 'ios' }>, command: string): string[] {
	return ['jb-p1lot', 'shell_exec', '--device', target.udid, '--command', command];
}

function shellOutput(stdout: string): string {
	try {
		const parsed = safeParse(shellReplySchema, JSON.parse(stdout));

		return parsed.success ? (parsed.data.output ?? '') : '';
	} catch {
		return stdout;
	}
}

async function crashFiles(target: DropTarget, run: CommandRunner): Promise<Set<string>> {
	const { stdout } = await run(iosShell(target, `ls ${CRASH_DIRECTORY}`));

	return new Set(shellOutput(stdout).split('\n').filter(Boolean));
}

/**
 * @description Records the crash reports and app exits present before a run, so a later drop can be told apart.
 * @param target The device.
 * @param run Runs a host command.
 * @returns The baseline to pass to {@link dropReason}.
 */
export async function dropBaseline(target: DropTarget, run: CommandRunner): Promise<DropBaseline> {
	return {
		crashFiles: await crashFiles(target, run),
	};
}

/**
 * @description Explains why a device stopped answering: a jetsam kill, a Discord crash or an app exit since the baseline.
 * @param target The device.
 * @param baseline What was there before the run.
 * @param run Runs a host command.
 * @returns A short reason, or `undefined` when nothing new explains the drop.
 */
export async function dropReason(
	target: DropTarget,
	baseline: DropBaseline,
	run: CommandRunner,
): Promise<string | undefined> {
	const added = [...(await crashFiles(target, run))].filter(
		(file) => !baseline.crashFiles.has(file),
	);
	const reasons: string[] = [];

	for (const file of added.sort()) {
		if (file.startsWith('JetsamEvent-')) {
			const { stdout } = await run(iosShell(target, `cat ${CRASH_DIRECTORY}/${file}`));
			const kills = parseJetsamKills(shellOutput(stdout));

			reasons.push(kills.length ? `jetsam killed ${kills.join(', ')}` : 'a jetsam event');
		} else if (file.startsWith('Discord')) {
			reasons.push(`Discord crashed (${file})`);
		}
	}

	return reasons.length ? reasons.join('; ') : undefined;
}

/**
 * @description The commands that bring Discord back to the front after a drop.
 * @param target The device.
 * @returns The commands to run in order.
 */
export function relaunchCommands(target: DropTarget): string[][] {
	return [
		[
			'jb-p1lot',
			'ui_action',
			'--device',
			target.udid,
			'--action',
			'button',
			'--button',
			'home',
		],
		iosShell(target, `/var/jb/usr/bin/uiopen --bundleid ${IOS_BUNDLE}`),
	];
}
