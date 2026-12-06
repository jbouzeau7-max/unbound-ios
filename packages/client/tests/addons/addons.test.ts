import { afterAll, beforeEach, describe, expect, test } from 'bun:test';
import type { AddonVersion } from '@unbound-app/contracts/addons';
import type { AddonManifest } from '@unbound-app/types';
import sha256 from '@unbound-app/utils/sha256';

import { CRASH_HOLDS_KEY, type CrashHolds } from '~/addons/crash-holds';
import { toRelease } from '~/addons/versions';

import {
	FakeAddons,
	installUnboundNative,
	makeManifest,
	resetDevice,
	states,
	writes,
} from '../helpers/addons';

const ID = 'listed.example';
let servedManifest: AddonManifest | undefined;

const server = Bun.serve({
	port: 0,
	fetch(request) {
		const [, version, file] = new URL(request.url).pathname.split('/');

		if (file === 'manifest.json') {
			return Response.json(servedManifest ?? makeManifest(ID, version));
		}

		return new Response(`bundle-${version}`);
	},
});

function listedVersion(version: string): AddonVersion {
	const base = `${server.url.origin}/${version}`;

	return {
		version,
		manifest: {
			id: ID,
			name: ID,
			description: 'test',
			authors: [{ name: 'Mario', id: '1' }],
			main: 'index.js',
			version,
			type: 'plugin',
		},
		changelog: null,
		changes: null,
		source: null,
		bundleSize: 1,
		sha256: sha256(`bundle-${version}`),
		publishedAt: '2024-01-01T00:00:00.000Z',
		manifestUrl: `${base}/manifest.json`,
		bundleUrl: `${base}/index.js`,
	};
}

/** A manager whose install requirements the test decides, recording each version they were asked for. */
class GatedAddons extends FakeAddons {
	requirementsMet = true;
	asked: string[] = [];

	protected override async installRequirements(version: AddonVersion): Promise<boolean> {
		this.asked.push(version.version);

		return this.requirementsMet;
	}

	/** Records crash holds as if a crash had disabled these addons. */
	holdCrashed(holds: CrashHolds) {
		this.settings.set(CRASH_HOLDS_KEY, holds);
	}
}

let manager: GatedAddons;

beforeEach(() => {
	resetDevice();
	installUnboundNative([]);
	servedManifest = undefined;

	manager = new GatedAddons();
});

afterAll(() => {
	server.stop(true);
});

describe('Addons.install', () => {
	test('reinstalling stops the old instance and disposes its context before starting the replacement', async () => {
		const first = listedVersion('1.0.0');
		const second = listedVersion('2.0.0');

		await manager.installListed({ id: ID }, first);
		const addon = manager.getAddon(ID);
		const context = manager.contexts[0];

		manager.log.length = 0;
		const installed = await manager.install(second.manifestUrl, second.sha256);

		expect(installed).toBe(addon);
		expect(installed?.version).toBe('2.0.0');
		expect(manager.log).toEqual(['stop:bundle-1.0.0', 'start:bundle-2.0.0']);
		expect(context.disposed).toBe(true);
		expect(manager.contexts).toHaveLength(2);
	});

	test('reinstalling a disabled addon replaces its bundle without starting it', async () => {
		await manager.installListed({ id: ID }, listedVersion('1.0.0'));
		manager.disable(ID);
		manager.log.length = 0;
		const second = listedVersion('2.0.0');

		const installed = await manager.install(second.manifestUrl, second.sha256);

		expect(installed?.version).toBe('2.0.0');
		expect(installed?.started).toBe(false);
		expect(manager.isEnabled(ID)).toBe(false);
		expect(manager.log).toEqual([]);
	});
});

describe('Addons.update', () => {
	test('rejects a manifest version different from the release before changing the installed addon', async () => {
		await manager.installListed({ id: ID }, listedVersion('1.0.0'), { hold: true });
		const source = manager.getSources()[ID];
		const errors: Error[] = [];
		const updated: string[] = [];

		manager.on('update-error', (_addon, error) => void errors.push(error));
		manager.on('updated', (addon) => void updated.push(addon.id));
		manager.log.length = 0;
		writes.length = 0;
		servedManifest = makeManifest(ID, '3.0.0');

		expect(await manager.update(ID, toRelease(ID, listedVersion('2.0.0')))).toBe(false);
		expect(manager.getAddon(ID)?.version).toBe('1.0.0');
		expect(manager.getAddon(ID)?.started).toBe(true);
		expect(manager.getHeldVersion(ID)).toBe('1.0.0');
		expect(manager.getSources()[ID]).toBe(source);
		expect(manager.log).toEqual([]);
		expect(writes).toEqual([]);
		expect(updated).toEqual([]);
		expect(errors).toHaveLength(1);
		expect(errors[0].message).toContain('3.0.0');
		expect(errors[0].message).toContain('2.0.0');
	});

	test('rejects a release for another addon even when its manifest names this addon', async () => {
		await manager.installListed({ id: ID }, listedVersion('1.0.0'));
		writes.length = 0;

		expect(await manager.update(ID, toRelease('other.example', listedVersion('2.0.0')))).toBe(
			false,
		);
		expect(manager.getAddon(ID)?.version).toBe('1.0.0');
		expect(writes).toEqual([]);
		expect(manager.errors.get(ID)?.message).toContain('other.example');
	});
});

describe('Addons.installListed', () => {
	test('a first install turns the addon on', async () => {
		expect(await manager.installListed({ id: ID }, listedVersion('1.0.0'))).toBe(true);

		expect(manager.getAddon(ID)?.version).toBe('1.0.0');
		expect(manager.isEnabled(ID)).toBe(true);
		expect(manager.getAddon(ID)?.started).toBe(true);
	});

	test('an update keeps the addon off when the user turned it off', async () => {
		await manager.installListed({ id: ID }, listedVersion('1.0.0'));
		manager.disable(ID);

		expect(await manager.installListed({ id: ID }, listedVersion('2.0.0'))).toBe(true);

		expect(manager.getAddon(ID)?.version).toBe('2.0.0');
		expect(manager.isEnabled(ID)).toBe(false);
	});

	test('an update turns back on an addon a crash disabled at its previous version', async () => {
		await manager.installListed({ id: ID }, listedVersion('1.0.0'));
		manager.disable(ID);
		manager.holdCrashed({ [ID]: '1.0.0' });

		expect(await manager.installListed({ id: ID }, listedVersion('2.0.0'))).toBe(true);

		expect(manager.isEnabled(ID)).toBe(true);
		expect(manager.getAddon(ID)?.started).toBe(true);
	});

	test('holds the version when asked, and a later install without a hold releases it', async () => {
		await manager.installListed({ id: ID }, listedVersion('1.0.0'), { hold: true });

		expect(manager.getHeldVersion(ID)).toBe('1.0.0');

		await manager.installListed({ id: ID }, listedVersion('2.0.0'));

		expect(manager.getHeldVersion(ID)).toBeUndefined();
	});

	test('installs nothing when its requirements are not met', async () => {
		manager.requirementsMet = false;

		expect(await manager.installListed({ id: ID }, listedVersion('1.0.0'))).toBe(false);

		expect(manager.asked).toEqual(['1.0.0']);
		expect(manager.getAddon(ID)).toBeUndefined();
		expect(states[ID]).toBeUndefined();
	});
});
