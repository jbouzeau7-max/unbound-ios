import {
	onMessageRow,
	type MessageRow,
	type RowMessage,
} from '@unbound-plugins/shared/metro/message-rows';

import { improvePhoenixBuildUpdate, type PhoenixMessage } from '~/lib/build-update';

type PhoenixRow = MessageRow & { message?: PhoenixMessage };

type PhoenixRowMessage = RowMessage & PhoenixMessage;

/**
 * @description Improves Phoenix build cards just before Discord renders their message rows.
 */
export function patchPhoenixBuildUpdates(): void {
	onMessageRow<PhoenixRowMessage, PhoenixRow>({
		feature: 'Phoenix Build Update messages',
		after({ row }) {
			if (!row?.message) return;

			const improved = improvePhoenixBuildUpdate(row.message);
			if (improved !== row.message) row.message = improved;
		},
	});
}
