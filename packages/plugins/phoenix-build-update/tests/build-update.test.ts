import { describe, expect, test } from 'bun:test';

import { improvePhoenixBuildUpdate } from '~/lib/build-update';

describe('Phoenix Build Update', () => {
	test('adds structured statistics and a commit link', () => {
		const result = improvePhoenixBuildUpdate({
			author: { username: 'Phoenix Build', bot: true },
			embeds: [
				{
					title: 'Phoenix Desktop Build Update',
					description: [
						'0.1.0-dev.20261208132530.gdfc6d5 | native 2813',
						'release/phoenix_desktop',
						'',
						'Strings: 20,806 (+12 / -3)',
						'Routes: 859 (+3 / -11)',
						'Code diff: 141 files changed (58 logic-only)',
						'https://github.com/example/phoenix/commit/adfc6d5',
					].join('\n'),
				},
			],
		});

		const embed = result.embeds?.[0];
		expect(embed?.color).toBe(0x8b5cf6);
		expect(embed?.footer?.text).toBe('Phoenix Build Update · Unbound');
		expect(embed?.fields).toEqual([
			{ name: 'Strings', value: '20,806 (+12 / -3)', inline: true },
			{ name: 'Routes', value: '859 (+3 / -11)', inline: true },
			{ name: 'Code diff', value: '141 files changed (58 logic-only)', inline: false },
			{
				name: 'Commit',
				value: '[Open commit](https://github.com/example/phoenix/commit/adfc6d5)',
				inline: false,
			},
		]);
	});

	test('does not touch unrelated messages', () => {
		const message = { author: { username: 'Someone' }, embeds: [{ title: 'A normal embed' }] };
		expect(improvePhoenixBuildUpdate(message)).toBe(message);
	});

	test('is idempotent', () => {
		const message = {
			author: { username: 'Phoenix Build' },
			embeds: [
				{ title: 'Phoenix Desktop Build Update', description: 'Models: 10 (+1 / -1)' },
			],
		};
		const once = improvePhoenixBuildUpdate(message);
		expect(improvePhoenixBuildUpdate(once)).toBe(once);
	});
});
