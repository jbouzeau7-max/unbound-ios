import { patcher } from '@unbound-app/api';

import { patchPhoenixBuildUpdates } from '~/patches';

export function start() {
	patchPhoenixBuildUpdates();
}

export function stop() {
	patcher.unpatchAll();
}
