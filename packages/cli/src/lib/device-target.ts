import type { CommandErrorCode } from '@unbound-app/debugger-protocol/registry';

import type { CommandResult, CommandRunner } from '~/lib/run-command';
import type { PilotTarget, ShellResult } from '~/lib/pilot';
import { openIOSTarget } from '~/lib/ios-target';

/**
 * One iPhone Discord runs on, reached over jb-p1lot. Opened once from the CLI flags;
 * every device feature goes through it instead of building its own pilot calls.
 */

export type DevicePlatform = 'ios';

/** Why no device could be opened: `invalid-input` for contradicting flags, else `no-device`. */
export type DeviceTargetError = { error: string; code: CommandErrorCode };

/** The flags device commands take to pick a device. */
export type DeviceFlags = { serial?: string; ios?: boolean; udid?: string };

export type DeviceTargetOptions = DeviceFlags & {
	run?: CommandRunner;
	/** The jb-p1lot binary; found on the PATH when left out. */
	pilot?: string;
};

type TargetBase = {
	/** The device's UDID. */
	id: string;
	/** A folder on the device files can be staged in before they are moved into Discord's data. */
	staging: string;
	/** A script that stops Discord, for root scripts that must change its data while it is closed. */
	stopDiscordScript: string;
	/**
	 * @description Runs a script on the device as root.
	 * @param script The script.
	 * @param timeoutMs How long to wait; a per-platform default when left out.
	 */
	shell(script: string, timeoutMs?: number): Promise<ShellResult>;
	/** @description Copies a file from this computer to the device. */
	push(local: string, remote: string, timeoutMs?: number): Promise<CommandResult>;
	/** @description Copies a file from the device to this computer. */
	pull(remote: string, local: string, timeoutMs?: number): Promise<CommandResult>;
	restartDiscord(): Promise<ShellResult>;
};

export type IOSTarget = TargetBase & {
	platform: 'ios';
	udid: string;
	/** The device, jb-p1lot binary and runner, for features only the iPhone has. */
	pilot: PilotTarget;
};

export type DeviceTarget = IOSTarget;

/**
 * @description Reads which platform the device flags pick.
 * @param flags The command's device flags.
 * @returns The platform, or why the flags contradict each other.
 */
export function devicePlatform(flags: DeviceFlags): DevicePlatform | DeviceTargetError {
	if (flags.serial !== void 0 || flags.ios === false) {
		return {
			error: 'This fork supports iOS devices only. Use --udid to select an iPhone; Android/adb is unsupported.',
			code: 'invalid-input',
		};
	}

	return 'ios';
}

/**
 * @description Opens the iPhone the flags pick, or the one iPhone whose jb-p1lot bridge runs when no UDID is given.
 * @param options The device flags, and the runner and binaries to use.
 * @returns The device, or why it cannot be reached.
 */
export async function openDeviceTarget(
	options: DeviceTargetOptions,
): Promise<DeviceTarget | DeviceTargetError> {
	const platform = devicePlatform(options);

	if (typeof platform !== 'string') {
		return platform;
	}

	const target = await openIOSTarget(options);

	return 'error' in target ? { error: target.error, code: 'no-device' } : target;
}

export default { devicePlatform, openDeviceTarget };
