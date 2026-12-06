import { resolve } from 'node:path';

import { createLogPrinter, LOG_LEVELS, parseLogLevel, type LogEvent } from '~/lib/log-lines';
import { defaultLogFolder, pullIOSLogs, symbolicatePulledLogs } from '~/lib/log-pull';
import { loadFrameRewriter } from '~/lib/log-symbolicator';
import type { CommandHandler } from '~/lib/lazy-handler';
import { openDeviceTarget } from '~/lib/device-target';
import { failure } from '~/lib/command-error';
import { tailIOS } from '~/lib/log-tail';

import type logsCommand from './logs';

const handler: CommandHandler<typeof logsCommand.schema> = async ({
	ios,
	udid,
	level,
	grep,
	since,
	follow,
	native,
	symbolicate,
	bundle,
	pull,
	out,
}) => {
	const target = await openDeviceTarget({ ios, udid });

	if ('error' in target) {
		return failure(target.code, target.error);
	}

	if (pull) {
		const folder = out ?? defaultLogFolder();
		const pulled = await pullIOSLogs(target, { out: folder });

		if (!pulled.ok || !symbolicate) {
			return pulled;
		}

		const rewriter = await loadFrameRewriter(bundle);

		if (typeof rewriter !== 'function') {
			return {
				ok: false,
				text: `${pulled.text} Symbolicating them failed: ${rewriter.error}`,
			};
		}

		const written = symbolicatePulledLogs(resolve(folder), rewriter);

		return { ok: true, text: `${pulled.text} Symbolicated copies: ${written.join(', ')}.` };
	}

	const minimum = parseLogLevel(level);

	if (!minimum) {
		return failure('invalid-input', `--level takes one of ${LOG_LEVELS.join(', ')}.`, {
			field: 'level',
		});
	}

	let pattern: RegExp | undefined;

	try {
		pattern = grep === void 0 ? void 0 : new RegExp(grep);
	} catch (error) {
		return failure(
			'invalid-input',
			`--grep is not a valid regular expression: ${String(error)}`,
			{ field: 'grep' },
		);
	}

	const rewriter = symbolicate ? await loadFrameRewriter(bundle) : void 0;

	if (rewriter && typeof rewriter !== 'function') {
		return { ok: false, text: rewriter.error };
	}

	const print = createLogPrinter({ level: minimum, grep: pattern, symbolicate: rewriter });

	function emit(event: LogEvent) {
		const line = print(event);

		if (line !== void 0) {
			process.stdout.write(`${line}\n`);
		}
	}

	return tailIOS(target, { since, follow, native, emit });
};

export default handler;
