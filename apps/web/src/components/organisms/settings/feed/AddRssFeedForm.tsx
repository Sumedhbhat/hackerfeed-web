import type { RssFeedPreview } from "@hackerfeed/entity-state/rss-feeds";
import { Button } from "@hackerfeed/ui/atoms/Button";
import { Card } from "@hackerfeed/ui/atoms/Card";
import { Field, FieldError, FieldLabel } from "@hackerfeed/ui/atoms/Field";
import { Heading } from "@hackerfeed/ui/atoms/Heading";
import { Row } from "@hackerfeed/ui/atoms/Row";
import { Stack } from "@hackerfeed/ui/atoms/Stack";
import { Text } from "@hackerfeed/ui/atoms/Text";
import { TextInput } from "@hackerfeed/ui/atoms/TextField";
import { IconHeading } from "@hackerfeed/ui/molecules/IconHeading";
import { InlineNotice } from "@hackerfeed/ui/molecules/InlineNotice";
import { StoryMeta } from "@hackerfeed/ui/molecules/StoryMeta";
import { Plus } from "lucide-react";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { useAddRssFeed, useCheckRssFeed } from "#/hooks/useRssFeeds";
import { focusIsLost } from "#/lib/a11y/focus";
import {
	formatDateAge,
	getHostname,
	RSS_PROBLEM_MESSAGES,
} from "#/lib/rss/display";
import { SAMPLE_FEEDS } from "#/lib/rss/sample-feeds";

function feedAddress(value: string): string | null {
	const trimmed = value.trim();
	if (!trimmed) return null;
	const withScheme = /^[a-z][a-z\d+.-]*:/i.test(trimmed)
		? trimmed
		: `https://${trimmed}`;
	try {
		const url = new URL(withScheme);
		return url.protocol === "http:" || url.protocol === "https:"
			? url.href
			: null;
	} catch {
		return null;
	}
}

function FeedPreview({
	preview,
	adding,
	onAdd,
	onCancel,
}: {
	preview: RssFeedPreview;
	adding: boolean;
	onAdd: () => void;
	onCancel: () => void;
}) {
	return (
		<Card as="section" padding="sm" aria-labelledby="rss-preview-heading">
			<Stack gap="md">
				<Stack gap="xs">
					<Text size="xs" tone="soft">
						Connection works
					</Text>
					<Heading level={4} size="small" id="rss-preview-heading">
						{preview.title}
					</Heading>
					<StoryMeta
						domain={getHostname(preview.siteUrl ?? preview.url)}
						trailing={
							<span>
								{preview.itemCount} {preview.itemCount === 1 ? "post" : "posts"}
							</span>
						}
					/>
					{preview.description ? (
						<Text tone="soft" relaxed>
							{preview.description}
						</Text>
					) : null}
				</Stack>
				{preview.latestItems.length > 0 ? (
					<Stack gap="xs">
						{preview.latestItems.map((item) => (
							<Text key={`${item.title}-${item.url}`}>
								{item.title}
								{item.publishedAt
									? ` · ${formatDateAge(item.publishedAt)}`
									: ""}
							</Text>
						))}
					</Stack>
				) : null}
				<Row gap="sm" wrap>
					<Button busy={adding} onClick={onAdd}>
						<Plus size={15} aria-hidden="true" />
						{adding ? "Bringing it in…" : "Add feed"}
					</Button>
					<Button variant="secondary" disabled={adding} onClick={onCancel}>
						Cancel
					</Button>
				</Row>
			</Stack>
		</Card>
	);
}

/** Check a feed's address works, preview it, then add it. */
export function AddRssFeedForm() {
	const [address, setAddress] = useState("");
	const [message, setMessage] = useState<string | null>(null);
	const [added, setAdded] = useState<string | null>(null);
	const check = useCheckRssFeed();
	const add = useAddRssFeed();
	const preview = check.data?.ok ? check.data.preview : null;

	const addressRef = useRef<HTMLInputElement>(null);
	const previewOpen = preview !== null;
	useEffect(() => {
		if (!previewOpen) return;
		return () => {
			requestAnimationFrame(() => {
				if (focusIsLost()) addressRef.current?.focus();
			});
		};
	}, [previewOpen]);

	function reset() {
		check.reset();
		add.reset();
		setMessage(null);
	}

	function changeAddress(value: string) {
		setAddress(value);
		check.reset();
		setMessage(null);
	}

	function submit(event: FormEvent) {
		event.preventDefault();
		if (add.isPending) return;
		reset();
		setAdded(null);
		const url = feedAddress(address);
		if (!url) {
			setMessage("Enter a web address, like https://example.com/feed.xml.");
			return;
		}
		check.mutate(url, {
			onSuccess: (result) => {
				if (!result.ok) setMessage(RSS_PROBLEM_MESSAGES[result.problem]);
			},
		});
	}

	function addFeed(feed: RssFeedPreview) {
		add.mutate(feed.url, {
			onSuccess: (result) => {
				if (!result.ok) {
					setMessage(RSS_PROBLEM_MESSAGES[result.problem]);
					return;
				}
				reset();
				setAddress("");
				setAdded(result.feed.title);
			},
		});
	}

	return (
		<section aria-labelledby="rss-add-heading">
			<Stack gap="md">
				<Stack gap="sm">
					<IconHeading icon={Plus} level={3} id="rss-add-heading">
						Add an RSS feed
					</IconHeading>
					<Text tone="soft" relaxed>
						Paste the address of an RSS or Atom feed. HackerFeed checks the
						connection and shows what's in it before you add it.
					</Text>
				</Stack>
				<form onSubmit={submit} noValidate>
					<Stack gap="sm">
						<Field invalid={message !== null}>
							<FieldLabel>Feed address</FieldLabel>
							<Row gap="sm" align="stretch" stackOnMobile>
								<TextInput
									ref={addressRef}
									grow
									type="url"
									inputMode="url"
									autoComplete="url"
									placeholder="https://example.com/feed.xml"
									value={address}
									disabled={add.isPending}
									onChange={(event) => changeAddress(event.target.value)}
								/>
								<Button
									type="submit"
									variant="secondary"
									busy={check.isPending}
									disabled={add.isPending}
								>
									{check.isPending ? "Checking…" : "Check connection"}
								</Button>
							</Row>
							{message ? <FieldError>{message}</FieldError> : null}
						</Field>
						{SAMPLE_FEEDS.length > 0 ? (
							<Stack gap="sm" align="start">
								<Text size="xs" tone="soft">
									Try a sample feed:
								</Text>
								{SAMPLE_FEEDS.map((sample) => (
									<Button
										key={sample.url}
										variant="secondary"
										disabled={add.isPending}
										onClick={() => changeAddress(sample.url)}
									>
										{sample.name}
									</Button>
								))}
							</Stack>
						) : null}
					</Stack>
				</form>
				{preview ? (
					<FeedPreview
						preview={preview}
						adding={add.isPending}
						onAdd={() => addFeed(preview)}
						onCancel={reset}
					/>
				) : null}
				{added ? (
					<InlineNotice
						boxed
						message={`Added ${added}. Its posts are in your feed on Stories.`}
					/>
				) : null}
			</Stack>
		</section>
	);
}
