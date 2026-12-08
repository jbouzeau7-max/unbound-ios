export type PhoenixEmbed = {
	title?: string;
	description?: string;
	url?: string;
	color?: number;
	fields?: PhoenixField[];
	footer?: { text?: string };
};

export type PhoenixField = {
	name: string;
	value: string;
	inline?: boolean;
};

export type PhoenixMessage = {
	author?: { username?: string; globalName?: string | null; bot?: boolean };
	embeds?: PhoenixEmbed[];
};

const MARKER = 'Phoenix Build Update · Unbound';
const STAT_PATTERN =
	/^(Strings|Routes|Experiments|Source Paths|Models|PE Imports|Code diff)\s*:\s*(.+)$/i;
const STAT_NAMES = new Set([
	'Strings',
	'Routes',
	'Experiments',
	'Source Paths',
	'Models',
	'PE Imports',
	'Code diff',
]);

function normalise(value: string | undefined): string {
	return value?.trim().toLowerCase().replace(/[’']/g, "'") ?? '';
}

function isPhoenixEmbed(embed: PhoenixEmbed, author?: PhoenixMessage['author']): boolean {
	const title = normalise(embed.title);
	const authorName = normalise(author?.globalName ?? author?.username);

	return (
		title.includes('phoenix desktop build update') ||
		title.includes('phoenix build update') ||
		authorName === 'phoenix build'
	);
}

function sourceText(embed: PhoenixEmbed): string {
	return [embed.description, ...(embed.fields ?? []).flatMap(({ name, value }) => [name, value])]
		.filter((value): value is string => Boolean(value))
		.join('\n');
}

function parseStats(text: string): PhoenixField[] {
	const stats: PhoenixField[] = [];
	const seen = new Set<string>();

	for (const line of text.split(/\r?\n/)) {
		const match = line.replace(/^\s*[•·-]\s*/, '').match(STAT_PATTERN);
		if (!match) continue;

		const name = [...STAT_NAMES].find(
			(candidate) => normalise(candidate) === normalise(match[1]),
		);
		if (!name || seen.has(name)) continue;

		seen.add(name);
		stats.push({ name, value: match[2].trim(), inline: name !== 'Code diff' });
	}

	return stats;
}

function commitUrl(embed: PhoenixEmbed, text: string): string | undefined {
	if (embed.url?.includes('/commit/')) return embed.url;

	const match = text.match(/https?:\/\/[^\s)]+\/commit\/[a-f0-9]{7,40}/i);
	return match?.[0];
}

/**
 * @description Adds structured statistics and a commit link to Phoenix build update embeds without changing their source data.
 * @param message Discord message data containing the candidate embeds.
 * @returns A cloned message with improved Phoenix embeds, or the original message when no Phoenix card is present.
 */
export function improvePhoenixBuildUpdate(message: PhoenixMessage): PhoenixMessage {
	if (!message.embeds?.length) return message;

	let changed = false;
	const embeds = message.embeds.map((embed) => {
		if (!isPhoenixEmbed(embed, message.author) || embed.footer?.text === MARKER) return embed;

		const text = sourceText(embed);
		const stats = parseStats(text);
		const url = commitUrl(embed, text);
		const fields = [...(embed.fields ?? [])];

		for (const stat of stats) {
			if (!fields.some((field) => normalise(field.name) === normalise(stat.name)))
				fields.push(stat);
		}

		if (url && !fields.some((field) => normalise(field.name) === 'commit')) {
			fields.push({ name: 'Commit', value: `[Open commit](${url})`, inline: false });
		}

		changed = true;
		return {
			...embed,
			color: embed.color ?? 0x8b5cf6,
			fields,
			footer: { ...embed.footer, text: MARKER },
		};
	});

	return changed ? { ...message, embeds } : message;
}
