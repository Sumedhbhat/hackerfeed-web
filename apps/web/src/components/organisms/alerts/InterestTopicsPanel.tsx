import {
	type InterestTopic,
	type TopicSuggestion,
	topicSaveLabel,
} from "@hackerfeed/entity-state/interest-alerts";
import { Button } from "@hackerfeed/ui/atoms/Button";
import { Card } from "@hackerfeed/ui/atoms/Card";
import { Field, FieldLabel } from "@hackerfeed/ui/atoms/Field";
import { Row } from "@hackerfeed/ui/atoms/Row";
import { Stack } from "@hackerfeed/ui/atoms/Stack";
import { Text } from "@hackerfeed/ui/atoms/Text";
import { TextInput } from "@hackerfeed/ui/atoms/TextField";
import { IconHeading } from "@hackerfeed/ui/molecules/IconHeading";
import { EyeOff, Lightbulb, Tags } from "lucide-react";
import { useState } from "react";
import { useInterestAlertActions } from "#/hooks/useInterestAlerts";

function topicName(topic: { label: string; kind: "term" | "site" }) {
	return topic.kind === "site" ? `Site: ${topic.label}` : topic.label;
}

function FollowForm() {
	const { saveTopic } = useInterestAlertActions();
	const [label, setLabel] = useState("");

	return (
		<form
			onSubmit={(event) => {
				event.preventDefault();
				if (!label.trim()) return;
				const submitted = label;
				saveTopic.mutate(
					{ label: submitted, status: "followed" },
					{
						onSuccess: () =>
							setLabel((current) => (current === submitted ? "" : current)),
					},
				);
			}}
		>
			<Field>
				<FieldLabel>Follow a topic</FieldLabel>
				<Row gap="sm" align="stretch">
					<Stack grow>
						<TextInput
							value={label}
							onValueChange={setLabel}
							placeholder="rust, machine learning, lwn.net"
							maxLength={60}
						/>
					</Stack>
					<Button type="submit" busy={saveTopic.isPending}>
						Follow
					</Button>
				</Row>
			</Field>
		</form>
	);
}

function FollowedTopics({ topics }: { topics: InterestTopic[] }) {
	const { removeTopic } = useInterestAlertActions();
	if (topics.length === 0) {
		return (
			<Text tone="soft" relaxed>
				You don’t follow any topics yet, so no alerts will be sent. Follow one
				above or pick a suggestion below.
			</Text>
		);
	}
	return (
		<Stack as="ul" gap="sm" aria-label="Followed topics">
			{topics.map((topic) => (
				<Card as="li" key={topic.id}>
					<Row justify="between" gap="sm" wrap>
						<Stack gap="none" grow>
							<Text weight="semibold" breakAnywhere>
								{topicName(topic)}
							</Text>
							<Text size="xs" tone="soft">
								{topic.alertsSent === 0
									? "No alerts yet"
									: `${topic.alertsSent} ${topic.alertsSent === 1 ? "alert" : "alerts"} · ${topic.alertsOpened} opened from the alert`}
							</Text>
						</Stack>
						<Button
							variant="ghost"
							onClick={() => removeTopic.mutate(topic.id)}
							aria-label={`Unfollow ${topicName(topic)}`}
						>
							Unfollow
						</Button>
					</Row>
				</Card>
			))}
		</Stack>
	);
}

function Suggestions({ suggestions }: { suggestions: TopicSuggestion[] }) {
	const { saveTopic } = useInterestAlertActions();
	if (suggestions.length === 0) {
		return (
			<Text tone="soft" relaxed>
				Nothing to suggest yet. Suggestions appear once HackerFeed has seen a
				few days of Hacker News and you’ve read a few stories on a topic.
			</Text>
		);
	}
	const save = (suggestion: TopicSuggestion, status: "followed" | "muted") =>
		saveTopic.mutate({ label: topicSaveLabel(suggestion), status });
	return (
		<Stack as="ul" gap="sm" aria-label="Suggested topics">
			{suggestions.map((suggestion) => (
				<Card as="li" key={`${suggestion.kind}:${suggestion.label}`}>
					<Row justify="between" gap="sm" wrap>
						<Stack gap="none" grow>
							<Text weight="semibold" breakAnywhere>
								{topicName(suggestion)}
							</Text>
							<Text size="xs" tone="soft">
								You opened {suggestion.read} of {suggestion.seen} popular
								stories · {suggestion.lift.toFixed(1)}× your usual
							</Text>
						</Stack>
						<Row gap="xs">
							<Button
								variant="soft"
								onClick={() => save(suggestion, "followed")}
								aria-label={`Follow ${topicName(suggestion)}`}
							>
								Follow
							</Button>
							<Button
								variant="ghost"
								onClick={() => save(suggestion, "muted")}
								aria-label={`Don’t suggest ${topicName(suggestion)}`}
							>
								Hide
							</Button>
						</Row>
					</Row>
				</Card>
			))}
		</Stack>
	);
}

function HiddenTopics({ topics }: { topics: InterestTopic[] }) {
	const { removeTopic } = useInterestAlertActions();
	return (
		<Row wrap gap="sm">
			{topics.map((topic) => (
				<Button
					key={topic.id}
					variant="chip"
					onClick={() => removeTopic.mutate(topic.id)}
					aria-label={`Suggest ${topicName(topic)} again`}
				>
					{topicName(topic)}
				</Button>
			))}
		</Row>
	);
}

export function InterestTopicsPanel({
	topics,
	suggestions,
}: {
	topics: InterestTopic[];
	suggestions: TopicSuggestion[];
}) {
	const followed = topics.filter((topic) => topic.status === "followed");
	const hidden = topics.filter((topic) => topic.status === "muted");

	return (
		<Stack gap="lg">
			<Stack gap="md">
				<IconHeading icon={Tags}>Topics you follow</IconHeading>
				<FollowForm />
				<FollowedTopics topics={followed} />
			</Stack>
			<Stack gap="md">
				<IconHeading icon={Lightbulb}>Suggested from your reading</IconHeading>
				<Text size="xs" tone="soft" relaxed>
					Topics you open more often than other popular Hacker News stories,
					over the last 90 days. They’re only suggestions: nothing alerts until
					you follow it.
				</Text>
				<Suggestions suggestions={suggestions} />
			</Stack>
			{hidden.length > 0 ? (
				<Stack gap="sm">
					<IconHeading icon={EyeOff} level={3}>
						Hidden suggestions
					</IconHeading>
					<HiddenTopics topics={hidden} />
				</Stack>
			) : null}
		</Stack>
	);
}
