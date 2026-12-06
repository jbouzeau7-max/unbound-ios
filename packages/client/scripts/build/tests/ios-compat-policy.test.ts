import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { MINIMUM_DISCORD_VERSIONS } from '../constants';

test('builds from an iOS-only compatibility policy', () => {
	const policy = JSON.parse(
		readFileSync(join(import.meta.dir, '../../../../loader/compat-policy.json'), 'utf8'),
	);

	expect(Object.keys(policy.minimumDiscordVersion)).toEqual(['ios']);
	expect(MINIMUM_DISCORD_VERSIONS.ios).toBe(policy.minimumDiscordVersion.ios);
	// The dormant replacement is retained for shared source compatibility, not Android support.
	expect(MINIMUM_DISCORD_VERSIONS.android).toBe(policy.minimumDiscordVersion.ios);
});
