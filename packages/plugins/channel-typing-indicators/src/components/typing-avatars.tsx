import { Pressable, View, type GestureResponderEvent } from 'react-native';
import { Discord } from '@unbound-app/api/metro/components';
import type { FluxUser } from '@unbound-app/api/flux';
import type { RefObject } from 'react';

import {
	ActionSheets,
	Icons,
	UserProfileActionSheet,
	UserSummaryItem,
	UserSummaryItemByName,
} from '~/lib/modules';
import useStyles from '~/components/typing-avatars.style';
import { MAX_AVATARS } from '~/lib/constants';

type TypingAvatarsProps = {
	users: (FluxUser | null)[];
	accessibilityLabels: string[];
	guildId: string | undefined;
	channelId: string;
	containerRef: RefObject<View | null>;
	onShowTooltip: () => void;
};

function openProfile(userId: string, channelId: string) {
	if (!UserProfileActionSheet?.default) return;

	ActionSheets.openLazy(
		Promise.resolve({ default: UserProfileActionSheet.default }),
		`UserProfile${userId}`,
		{ userId, channelId, sourceAnalyticsLocations: ['avatar'], openedAt: Date.now() },
	);
}

function TypingAvatars({
	users,
	accessibilityLabels,
	guildId,
	channelId,
	containerRef,
	onShowTooltip,
}: TypingAvatarsProps) {
	const styles = useStyles();
	const Summary = UserSummaryItem?.default ?? UserSummaryItemByName?.default;
	const visible = users.slice(0, MAX_AVATARS);
	const overflow = users.length - visible.length;

	if (!Summary) return null;

	// Presses stop here so the channel row underneath does not navigate.
	function showTooltip(event: GestureResponderEvent) {
		event.stopPropagation();
		onShowTooltip();
	}

	return (
		<View ref={containerRef} style={styles.container}>
			{visible.map((user, index) => (
				<View
					key={user?.id ?? `unknown-${index}`}
					style={{ marginLeft: index ? -6 : 0, zIndex: visible.length - index }}
				>
					{user ? (
						<Pressable
							accessibilityRole='button'
							accessibilityLabel={accessibilityLabels[index]}
							accessibilityHint='Double tap to open the profile. Long press to see everyone typing.'
							onPress={(event) => {
								event.stopPropagation();
								openProfile(user.id, channelId);
							}}
							onLongPress={showTooltip}
						>
							<Summary
								users={[user]}
								guildId={guildId}
								renderIcon={false}
								max={1}
								size={16}
								showDefaultAvatarsForNullUsers
								showUserPopout
							/>
						</Pressable>
					) : (
						<Pressable
							accessibilityRole='button'
							accessibilityLabel={accessibilityLabels[index]}
							accessibilityHint='Double tap to see everyone typing.'
							onPress={showTooltip}
							onLongPress={showTooltip}
						>
							<View style={styles.unknownAvatar}>
								{Icons?.UserIcon ? (
									<Icons.UserIcon
										color={styles.unknownIcon.color}
										style={{ transform: [{ scale: 0.5 }] }}
									/>
								) : null}
							</View>
						</Pressable>
					)}
				</View>
			))}
			{overflow > 0 ? (
				<Pressable
					accessibilityRole='button'
					accessibilityLabel={`More people typing: ${overflow}`}
					accessibilityHint='Double tap to see everyone typing.'
					onPress={showTooltip}
					onLongPress={showTooltip}
					style={styles.overflow}
				>
					<View style={styles.overflowBadge}>
						<Discord.Text variant='footnote/semibold' style={styles.overflowText}>
							{`+${overflow}`}
						</Discord.Text>
					</View>
				</Pressable>
			) : null}
		</View>
	);
}

export default TypingAvatars;
