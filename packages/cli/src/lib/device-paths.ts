/** Discord's bundle id on iOS. */
export const DISCORD_BUNDLE_ID = 'com.hammerandchisel.discord';

/** The folder holding every app's data container on iOS. */
export const IOS_CONTAINERS_DIRECTORY = '/var/mobile/Containers/Data/Application';

/** The jailbreak's `tar`, which iOS does not ship. */
export const IOS_TAR = '/var/jb/usr/bin/tar';

/** The jailbreak's `uiopen`, which launches an app by its bundle id. */
export const IOS_UIOPEN = '/var/jb/usr/bin/uiopen';

export const IOS_GZIP = '/var/jb/usr/bin/gzip';

/** The jailbreak's `split`, which cuts a file into parts small enough for one jb-p1lot frame. */
export const IOS_SPLIT = '/var/jb/usr/bin/split';

/** The folder files are staged in on iOS, since writes straight into an app container fail. */
export const IOS_STAGING_DIRECTORY = '/var/tmp';

export default {
	DISCORD_BUNDLE_ID,
	IOS_CONTAINERS_DIRECTORY,
	IOS_TAR,
	IOS_UIOPEN,
	IOS_GZIP,
	IOS_SPLIT,
	IOS_STAGING_DIRECTORY,
};
