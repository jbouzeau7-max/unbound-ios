import { describe, expect, test } from 'bun:test';

import { devicePlatform, openDeviceTarget } from '~/lib/device-target';
import type { CommandResult, CommandRunner } from '~/lib/run-command';

type Call = { command: string; args: string[] };

function recordingRunner(respond: (call: Call) => CommandResult | undefined = () => void 0) {
	const calls: Call[] = [];
	const run: CommandRunner = (command, args) => {
		const call = { command, args };

		calls.push(call);

		return Promise.resolve(respond(call) ?? { ok: true, stdout: '' });
	};

	return { run, calls };
}

describe('devicePlatform', () => {
	test('defaults to iOS and rejects Android or an explicit opt-out', () => {
		expect(devicePlatform({})).toBe('ios');
		expect(devicePlatform({ udid: 'phone' })).toBe('ios');
		expect(devicePlatform({ ios: false })).toHaveProperty('code', 'invalid-input');
		expect(devicePlatform({ serial: 'emulator-5554' })).toHaveProperty('code', 'invalid-input');
		expect(devicePlatform({ serial: 'emulator-5554', ios: true })).toEqual({
			error: 'This fork supports iOS devices only. Use --udid to select an iPhone; Android/adb is unsupported.',
			code: 'invalid-input',
		});
	});
});

describe('openDeviceTarget on iOS', () => {
	test('asks for a UDID when several devices are connected', async () => {
		const { run } = recordingRunner(() => ({
			ok: true,
			stdout: JSON.stringify({
				devices: [
					{ id: 'one', bridge: true },
					{ id: 'two', bridge: true },
				],
			}),
		}));

		expect(await openDeviceTarget({ ios: true, run, pilot: 'jb-p1lot' })).toEqual({
			error: 'Several iOS devices are connected (one, two); pass --udid to pick one.',
			code: 'no-device',
		});
	});

	test('wakes SpringBoard before relaunching Discord', async () => {
		const { run, calls } = recordingRunner(() => ({
			ok: true,
			stdout: JSON.stringify({ exitCode: 0, output: '' }),
		}));
		const target = await openDeviceTarget({ udid: 'phone', run, pilot: 'jb-p1lot' });

		if ('error' in target) {
			throw new Error(target.error);
		}

		expect((await target.restartDiscord()).ok).toBe(true);
		expect(calls.map((call) => call.args[0])).toEqual(['ui_action', 'shell_exec']);
		expect(calls[1]?.args).toContain(
			'killall -9 Discord 2>/dev/null; sleep 1; /var/jb/usr/bin/uiopen --bundleid com.hammerandchisel.discord',
		);
	});
});

test('rejects adb selection before running a host command', async () => {
	const { run, calls } = recordingRunner();

	expect(await openDeviceTarget({ serial: 'emulator-5554', run })).toHaveProperty(
		'code',
		'invalid-input',
	);
	expect(calls).toEqual([]);
});
test('discovers an iPhone by default without calling adb', async () => {
	const { run, calls } = recordingRunner(() => ({
		ok: true,
		stdout: JSON.stringify({ devices: [{ id: 'phone', bridge: true }] }),
	}));

	expect(await openDeviceTarget({ run, pilot: 'jb-p1lot' })).toHaveProperty('platform', 'ios');
	expect(calls.length).toBeGreaterThan(0);
	expect(calls.every((call) => call.command === 'jb-p1lot')).toBe(true);
});
