import { expect, test } from 'bun:test';

import { runUbd } from '../../helpers/ubd';

test('device logs rejects the removed adb flag before contacting a device', async () => {
	const result = await runUbd(['device', 'logs', '--serial', 'emulator-5554'], process.cwd(), {});

	expect(result.exitCode).toBe(2);
	expect(result.stderr).toContain('Android/adb is unsupported');
});

test('device install rejects an adb selection as structured invalid input before building', async () => {
	const result = await runUbd(
		['device', 'install', '--serial=emulator-5554', '--json'],
		process.cwd(),
		{},
	);

	expect(result.exitCode).toBe(2);
	expect(result.stdout).toContain('"code":"invalid-input"');
	expect(result.stdout).toContain('"field":"serial"');
	expect(result.stderr).not.toContain('Building');
});
