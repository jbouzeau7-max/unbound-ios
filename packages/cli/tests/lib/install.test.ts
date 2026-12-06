import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { afterEach, describe, expect, test } from 'bun:test';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import type { CommandResult, CommandRunner } from '~/lib/run-command';
import { parseShellResult, resolvePilot } from '~/lib/pilot';
import type { PluginPayload } from '~/lib/plugin-install';
import { readPluginPayload } from '~/lib/plugin-install';
import type { IOSTarget } from '~/lib/device-target';
import { installOnIOS } from '~/lib/ios-install';
import { openIOSTarget } from '~/lib/ios-target';

import { writeBuiltBytecode } from '../helpers/bytecode-digests';

type Call = { command: string; args: string[]; timeoutMs: number };

type Responder = (call: Call) => CommandResult | undefined;

const roots: string[] = [];

afterEach(() => {
	for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

function builtPlugin(): PluginPayload {
	const dir = mkdtempSync(join(tmpdir(), 'ubd-install-test-'));

	roots.push(dir);
	writeFileSync(join(dir, 'manifest.json'), '{"id":"com.example.sample"}');
	writeFileSync(join(dir, 'index.js'), 'module.exports = {};');

	return {
		id: 'com.example.sample',
		files: [
			{ name: 'manifest.json', path: join(dir, 'manifest.json') },
			{ name: 'index.js', path: join(dir, 'index.js') },
		],
	};
}

type RecordingRunner = { run: CommandRunner; calls: Call[] };

function recordingRunner(respond: Responder = () => void 0): RecordingRunner {
	const calls: Call[] = [];

	return {
		calls,
		run(command, args, timeoutMs) {
			const call = { command, args, timeoutMs };

			calls.push(call);

			return Promise.resolve(respond(call) ?? { ok: true, stdout: '' });
		},
	};
}

function ok(stdout: string): CommandResult {
	return { ok: true, stdout };
}

function shellOutput(exitCode: number, output: string): CommandResult {
	return ok(JSON.stringify({ exitCode, output }));
}

function quiet() {}

async function iosTarget(run: CommandRunner, udid?: string): Promise<IOSTarget> {
	const target = await openIOSTarget({ udid, run, pilot: 'jb-p1lot' });

	if ('error' in target) {
		throw new Error(target.error);
	}

	return target;
}

function scriptOf(call: Call | undefined): string {
	const args = call?.args ?? [];

	return args[args.indexOf('--command') + 1] ?? '';
}

describe('readPluginPayload', () => {
	test('copies the bytecode with a manifest naming its digest, so the loader runs it', () => {
		const dir = mkdtempSync(join(tmpdir(), 'ubd-install-test-'));
		const bytecode = Buffer.from('compiled');

		roots.push(dir);
		writeFileSync(join(dir, 'manifest.json'), '{"id":"com.example.sample","main":"index.js"}');
		writeFileSync(join(dir, 'index.js'), '({})');
		writeBuiltBytecode(dir, 'index.js', { 98: bytecode });

		const staging = mkdtempSync(join(tmpdir(), 'ubd-install-staging-'));

		roots.push(staging);

		const payload = readPluginPayload(
			{
				id: 'com.example.sample',
				kind: 'plugin',
				path: '',
				bundle: 'index.js',
				dir,
				output: dir,
				static: false,
			},
			staging,
		);

		if ('error' in payload) {
			throw new Error(payload.error);
		}

		expect(payload.files.map((file) => file.name)).toEqual([
			'manifest.json',
			'index.js',
			'index.98.hbc',
		]);
		expect(payload.files[0]?.path).toBe(join(staging, 'manifest.json'));
		expect(payload.files[2]?.path).toBe(join(dir, 'index.98.hbc'));
		expect(JSON.parse(readFileSync(payload.files[0]?.path ?? '', 'utf8')).bytecode).toEqual({
			98: createHash('sha512').update(bytecode).digest('hex'),
		});
	});
});

describe('installOnIOS', () => {
	const udid = '00008030-001624583AF9402E';
	const destination =
		'/var/mobile/Containers/Data/Application/ABC/Documents/Unbound/Plugins/com.example.sample';

	function iosRunner(unpack: CommandResult = shellOutput(0, `UBD_INSTALLED=${destination}\n`)) {
		return recordingRunner(({ args }) => {
			if (args[0] === 'device_list') {
				return ok(JSON.stringify({ devices: [{ id: udid, bridge: true }] }));
			}

			if (args[0] === 'shell_exec') {
				return scriptOf({ command: '', args, timeoutMs: 0 }).includes('killall')
					? shellOutput(0, '')
					: unpack;
			}
		});
	}

	test('picks the only device, transfers one archive and unpacks it into the Unbound folder', async () => {
		const { run, calls } = iosRunner();
		const result = await installOnIOS(builtPlugin(), await iosTarget(run), {
			restart: false,
			log: quiet,
		});

		expect(result).toEqual({
			ok: true,
			text: `Installed com.example.sample into ${destination}. Restart Discord to load it.`,
		});
		expect(calls.map((call) => call.args[0])).toEqual([
			'device_list',
			'file_transfer',
			'shell_exec',
		]);

		const transfer = calls[1]?.args ?? [];
		const staged = transfer[transfer.indexOf('--destination') + 1];

		expect(staged).toMatch(/^\/var\/tmp\/ubd-com\.example\.sample-.+\.tar\.gz$/);
		expect(transfer[transfer.indexOf('--direction') + 1]).toBe('host_to_device');

		const script = scriptOf(calls[2]);

		expect(script).toContain(`archive='${staged}'`);
		expect(script).toContain('com.hammerandchisel.discord');
		expect(script).toContain('$root/Plugins/com.example.sample');
	});

	test('retries a transfer that fails once', async () => {
		let transfers = 0;
		const { run } = recordingRunner(({ args }) => {
			if (args[0] === 'file_transfer') {
				transfers++;

				return transfers === 1
					? { ok: false, error: 'jb-p1lot file_transfer failed: EOF' }
					: void 0;
			}

			if (args[0] === 'shell_exec') {
				return shellOutput(0, `UBD_INSTALLED=${destination}`);
			}
		});
		const result = await installOnIOS(builtPlugin(), await iosTarget(run, udid), {
			restart: false,
			log: quiet,
		});

		expect(result.ok).toBe(true);
		expect(transfers).toBe(2);
	});

	test('reports the reason the device script gave', async () => {
		const { run } = iosRunner(shellOutput(1, 'UBD_ERROR=No Discord data container\n'));
		const result = await installOnIOS(builtPlugin(), await iosTarget(run, udid), {
			restart: false,
			log: quiet,
		});

		expect(result).toEqual({
			ok: false,
			text: `Installing com.example.sample on ${udid} failed: No Discord data container`,
			error: {
				code: 'tool-failed',
				message: `Installing com.example.sample on ${udid} failed: No Discord data container`,
			},
		});
	});

	test('wakes SpringBoard without lifting the blackout and relaunches Discord', async () => {
		const { run, calls } = iosRunner();
		const result = await installOnIOS(builtPlugin(), await iosTarget(run, udid), {
			restart: true,
			log: quiet,
		});

		expect(result.text).toEndWith('and restarted Discord.');
		expect(calls.map((call) => call.args[0])).toEqual([
			'file_transfer',
			'shell_exec',
			'ui_action',
			'shell_exec',
		]);
		expect(calls[2]?.args).toContain('unlock');
		expect(calls[2]?.args).not.toContain('screen_on');
		expect(scriptOf(calls.at(-1))).toContain('uiopen --bundleid com.hammerandchisel.discord');
	});
});

describe('parseShellResult', () => {
	test('reads the exit code and output jb-p1lot prints', () => {
		expect(parseShellResult(shellOutput(0, 'hi\n'))).toEqual({ ok: true, output: 'hi\n' });
		expect(parseShellResult(shellOutput(-1, ''))).toEqual({
			ok: false,
			error: 'The device command exited with code -1.',
		});
		expect(parseShellResult(ok('invalid_frame'))).toEqual({
			ok: false,
			error: 'jb-p1lot answered with something other than JSON: invalid_frame',
		});
		expect(parseShellResult(ok('{"exitCode":"0"}'))).toMatchObject({
			ok: false,
			error: expect.stringContaining('jb-p1lot answered with unexpected JSON'),
		});
	});
});

describe('resolvePilot', () => {
	test('falls back to the Go bin directory when jb-p1lot is not on the PATH', () => {
		const home = mkdtempSync(join(tmpdir(), 'ubd-home-'));

		roots.push(home);
		mkdirSync(join(home, 'go', 'bin'), { recursive: true });
		writeFileSync(join(home, 'go', 'bin', 'jb-p1lot'), '');

		expect(resolvePilot({ PATH: '/nonexistent' }, home)).toBe(
			join(home, 'go', 'bin', 'jb-p1lot'),
		);
		expect(resolvePilot({ PATH: '/nonexistent' }, '/nonexistent-home')).toBe('jb-p1lot');
	});
});
