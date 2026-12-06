import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { parseMatrixConfig } from '~/matrix-config';
import { screenshotTarget } from '~/device-io';
import { REPO_ROOT } from '~/paths';

const phone = { name: 'iPhone', port: 9090, udid: 'phone' };

test('the default device matrix contains iPhones only', () => {
	const example = readFileSync(resolve(REPO_ROOT, '.device-matrix.example.json'), 'utf8');
	const config = parseMatrixConfig(example);

	expect(config.devices.length).toBeGreaterThan(0);
	for (const device of config.devices) {
		expect(device.udid?.trim()).toBeTruthy();
		expect(device.serial).toBeUndefined();
	}
});

test('rejects adb devices including contradictory iPhone selections', () => {
	for (const device of [
		{ name: 'Android', port: 9091, serial: 'emulator-5554' },
		{ ...phone, serial: 'emulator-5554' },
		{ ...phone, serial: '' },
	]) {
		expect(() => parseMatrixConfig(JSON.stringify({ devices: [device] }))).toThrow(
			'Android/adb is unsupported',
		);
	}
});

test('requires an explicit non-empty iPhone UDID', () => {
	for (const udid of [undefined, '', '   ']) {
		expect(() => parseMatrixConfig(JSON.stringify({ devices: [{ ...phone, udid }] }))).toThrow(
			'non-empty udid',
		);
		expect(() => screenshotTarget({ udid })).toThrow('Pass --udid');
	}
});

test('validates direct device selection before opening a debugger bridge', () => {
	expect(screenshotTarget({ udid: 'phone' })).toEqual({ kind: 'ios', udid: 'phone' });
	expect(() => screenshotTarget({ serial: 'emulator-5554' })).toThrow(
		'Android/adb is unsupported',
	);
	expect(() => screenshotTarget({ udid: 'phone', serial: 'emulator-5554' })).toThrow(
		'Android/adb is unsupported',
	);
	expect(() => screenshotTarget({ udid: 'phone', ios: false })).toThrow(
		'Android/adb is unsupported',
	);
});
