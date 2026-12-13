import {
	DEFAULT_DIGEST_TIME,
	digestTimeSchema,
	type NotificationMode,
	type NotificationSettingsInput,
	notificationModeSchema,
} from "@hackerfeed/entity-state/notifications";
import { Button } from "@hackerfeed/ui/atoms/Button";
import { Field, FieldError, FieldLabel } from "@hackerfeed/ui/atoms/Field";
import { PanelSection } from "@hackerfeed/ui/atoms/PanelSection";
import { Skeleton, SkeletonGroup } from "@hackerfeed/ui/atoms/Skeleton";
import { Stack } from "@hackerfeed/ui/atoms/Stack";
import { Text } from "@hackerfeed/ui/atoms/Text";
import { TextInput } from "@hackerfeed/ui/atoms/TextField";
import {
	ToggleButton,
	ToggleGroup,
	ToggleGroupItem,
} from "@hackerfeed/ui/atoms/Toggle";
import { IconHeading } from "@hackerfeed/ui/molecules/IconHeading";
import { InlineNotice } from "@hackerfeed/ui/molecules/InlineNotice";
import { Bell, BellRing } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
	useNotificationSettings,
	usePushNotifications,
} from "#/hooks/useNotifications";
import { formatInZone, zoneLabel } from "#/lib/notifications/time";

const MODE_NAMES: Record<NotificationMode, string> = {
	off: "Off",
	instant: "New papers",
	digest: "Daily digest",
};

const MODE_HELP: Record<NotificationMode, string> = {
	off: "HackerFeed won't notify you.",
	instant:
		"One notification each time a new edition of research papers arrives, about once a day.",
	digest:
		"One notification a day at the time you choose, covering every paper since the last one.",
};

const TIME_SAVE_DELAY_MS = 600;

function DevicePush() {
	const { state, busy, setEnabled, recheck } = usePushNotifications();
	if (state === "unsupported" || state === "checking") return null;
	if (state === "error")
		return (
			<InlineNotice
				message="Couldn't check notifications on this device."
				action={
					<Button variant="secondary" onClick={recheck}>
						Try again
					</Button>
				}
			/>
		);
	if (state === "blocked")
		return (
			<Text tone="soft" size="xs" relaxed>
				This browser blocks notifications from HackerFeed. Allow them in its
				site settings to get them on this device too.
			</Text>
		);
	return (
		<ToggleButton
			variant="secondary"
			pressed={state === "on"}
			disabled={busy}
			onPressedChange={setEnabled}
		>
			<BellRing size={15} aria-hidden="true" />
			Also notify this device
		</ToggleButton>
	);
}

/** Settings section for paper notifications: none, one per new edition, or a daily digest at a local time. */
export function NotificationSettings() {
	const { settings, isError, refetch, timeZone, deviceTimeZone, save } =
		useNotificationSettings();
	const [draftTime, setDraftTime] = useState<string | null>(null);
	const savedTime = settings?.digestTime ?? DEFAULT_DIGEST_TIME;
	const time = draftTime ?? savedTime;
	const timeValid = digestTimeSchema.safeParse(time).success;

	function change(changes: Partial<NotificationSettingsInput>) {
		if (!settings) return;
		save({
			mode: settings.mode,
			digestTime: savedTime,
			timeZone,
			...changes,
		});
	}

	// Saves follow the reader's edits only. A failed save puts the saved time
	// back in the field, so a rollback can't start another save.
	const latest = useRef({ settings, timeZone, save });
	latest.current = { settings, timeZone, save };
	useEffect(() => {
		const { settings: saved } = latest.current;
		if (!saved || draftTime === null || draftTime === saved.digestTime) return;
		if (!digestTimeSchema.safeParse(draftTime).success) return;
		const timer = setTimeout(() => {
			const {
				settings: current,
				timeZone: zone,
				save: commit,
			} = latest.current;
			if (!current) return;
			commit(
				{ mode: current.mode, digestTime: draftTime, timeZone: zone },
				{ onError: () => setDraftTime(null) },
			);
		}, TIME_SAVE_DELAY_MS);
		return () => clearTimeout(timer);
	}, [draftTime]);

	const mode = settings?.mode ?? "off";
	const zoneMismatch =
		settings?.timeZone &&
		settings.timeZone !== deviceTimeZone &&
		mode !== "off";

	return (
		<PanelSection id="notifications" aria-labelledby="notifications-heading">
			<Stack gap="md" align="start">
				<Stack gap="sm">
					<IconHeading icon={Bell} id="notifications-heading">
						Paper notifications
					</IconHeading>
					<Text tone="soft" relaxed>
						Hear about new research papers as they arrive, or once a day at a
						time that suits you.
					</Text>
				</Stack>
				{isError ? (
					<InlineNotice
						message="Couldn't load your notification settings."
						action={
							<Button variant="secondary" onClick={() => refetch()}>
								Try again
							</Button>
						}
					/>
				) : !settings ? (
					<SkeletonGroup>
						<Skeleton width="18rem" height="control" />
					</SkeletonGroup>
				) : (
					<>
						<ToggleGroup
							value={mode}
							onValueChange={(next) => change({ mode: next })}
							layout="segmented"
							aria-labelledby="notifications-heading"
						>
							{notificationModeSchema.options.map((option) => (
								<ToggleGroupItem key={option} variant="segment" value={option}>
									{MODE_NAMES[option]}
								</ToggleGroupItem>
							))}
						</ToggleGroup>
						<Text tone="soft" size="xs" relaxed>
							{MODE_HELP[mode]}
						</Text>
						{mode === "digest" ? (
							<Field invalid={!timeValid}>
								<FieldLabel>Digest time</FieldLabel>
								<div>
									<TextInput
										type="time"
										required
										step={60}
										value={time}
										aria-describedby="digest-time-zone"
										onChange={(event) => setDraftTime(event.target.value)}
									/>
								</div>
								{timeValid ? null : (
									<FieldError>Pick a time, like 08:00.</FieldError>
								)}
								<Text as="div" id="digest-time-zone" tone="soft" size="xs">
									In {zoneLabel(timeZone)}.
									{settings.nextDigestAt
										? ` Next digest: ${formatInZone(settings.nextDigestAt, timeZone)}.`
										: null}
								</Text>
							</Field>
						) : null}
						{zoneMismatch ? (
							<InlineNotice
								boxed
								message={`Notification times use ${zoneLabel(settings.timeZone ?? timeZone)}, but this device is set to ${zoneLabel(deviceTimeZone)}.`}
								action={
									<Button
										variant="secondary"
										onClick={() => change({ timeZone: deviceTimeZone })}
									>
										Use {deviceTimeZone.replaceAll("_", " ")}
									</Button>
								}
							/>
						) : null}
						{mode !== "off" ? <DevicePush /> : null}
					</>
				)}
			</Stack>
		</PanelSection>
	);
}
