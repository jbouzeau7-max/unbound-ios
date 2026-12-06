import { copyFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

export type ScreenshotTarget = { kind: 'ios'; udid: string };

export type ScreenSize = { width: number; height: number };

export type ScrollOutcome = { swipes: number; moved?: boolean };

export type CommandResult = { ok: boolean; stdout: string; stderr: string };

/** Runs a host command, through `jb-p1lot`, against the device. */
export type CommandRunner = (command: string[]) => Promise<CommandResult>;

/** What scrolling needs: the commands it runs and the screenshots it compares. */
export type ScrollHost = {
	target: ScreenshotTarget;
	run: CommandRunner;
	screenshot(file: string): Promise<boolean>;
};

type TargetFlags = { ios?: boolean; udid?: string; serial?: string };

const IOS_POINTS = { width: 375, height: 667 };

export const SCROLL_SWIPES = 12;

export async function run(command: string[]): Promise<CommandResult> {
	const process = Bun.spawn(command, { stdout: 'pipe', stderr: 'pipe' });
	const [stdout, stderr, code] = await Promise.all([
		new Response(process.stdout).text(),
		new Response(process.stderr).text(),
		process.exited,
	]);

	return { ok: code === 0, stdout, stderr };
}

export function parseScreenSize(output: string): ScreenSize | undefined {
	const sizes = [...output.matchAll(/(\d+)x(\d+)/g)];
	const size = sizes.at(-1);

	return size ? { width: Number(size[1]), height: Number(size[2]) } : undefined;
}

export function swipeCommands(
	target: ScreenshotTarget,
	_size: ScreenSize,
	swipes: number,
): string[][] {
	const screen = IOS_POINTS;
	const x = Math.round(screen.width / 2);
	const top = Math.round(screen.height * 0.3);
	const bottom = Math.round(screen.height * 0.75);

	return Array.from({ length: swipes }, (_, index) => {
		const [from, to] = index < swipes / 2 ? [top, bottom] : [bottom, top];

		const points = JSON.stringify([
			{ x, y: from },
			{ x, y: to },
		]);

		return [
			'jb-p1lot',
			'ui_action',
			'--device',
			target.udid,
			'--action',
			'swipe',
			'--points',
			points,
		];
	});
}

export async function screenSize(
	_target: ScreenshotTarget,
	_run: CommandRunner,
): Promise<ScreenSize> {
	return IOS_POINTS;
}

async function sameScreen(before: string, after: string): Promise<boolean | undefined> {
	if (!existsSync(before) || !existsSync(after)) return undefined;

	const [a, b] = await Promise.all([Bun.file(before).bytes(), Bun.file(after).bytes()]);

	return a.length === b.length && a.every((byte, index) => byte === b[index]);
}

export async function swipeAll(run: CommandRunner, commands: string[][]): Promise<number> {
	let performed = 0;

	for (const command of commands) {
		if ((await run(command)).ok) performed += 1;
	}

	return performed;
}

export const NEWEST_SWIPES = 4;

export async function scrollToNewest({ target, run }: ScrollHost): Promise<number> {
	const commands = swipeCommands(target, await screenSize(target, run), NEWEST_SWIPES * 2);

	return swipeAll(run, commands.slice(NEWEST_SWIPES));
}

export async function scrollStress(host: ScrollHost, out: string): Promise<ScrollOutcome> {
	const { target, run } = host;
	const commands = swipeCommands(target, await screenSize(target, run), SCROLL_SWIPES);
	const half = commands.length / 2;
	const before = join(out, 'scroll-before.png');
	const after = join(out, 'scroll-after.png');
	const capturedBefore = await host.screenshot(before);
	const older = await swipeAll(run, commands.slice(0, half));
	const capturedAfter = await host.screenshot(after);
	const newer = await swipeAll(run, commands.slice(half));
	const same = capturedBefore && capturedAfter ? await sameScreen(before, after) : undefined;

	return { swipes: older + newer, moved: same === undefined ? undefined : !same };
}

export async function screenshot(target: ScreenshotTarget, file: string): Promise<boolean> {
	const { ok, stdout } = await run(['jb-p1lot', 'screen_capture', '--device', target.udid]);
	const captured = stdout.trim().split('\n')[0];

	if (!ok || !captured) return false;

	copyFileSync(captured, file);

	return true;
}

export function screenshotTarget(values: TargetFlags): ScreenshotTarget {
	if (values.serial !== undefined || values.ios === false) {
		throw new Error('Android/adb is unsupported in this iOS-only fork.');
	}

	if (!values.udid?.trim()) throw new Error('Pass --udid to select an iPhone (iOS only).');

	return { kind: 'ios', udid: values.udid };
}
