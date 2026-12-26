import { type StoryText, storyFeatures } from "./features";
import { featureTopic, type TopicKind } from "./topics";

export type CandidateStory = StoryText & { hnStoryId: number };

export type Suggestion = {
	label: string;
	kind: TopicKind;
	seen: number;
	read: number;
	lift: number;
};

/**
 * Shrinks each topic's read rate toward the reader's overall rate as if it
 * had this many more stories read at that rate, so a topic seen twice and
 * read twice doesn't outrank one read 8 times in 20.
 */
export const PRIOR_STORIES = 20;
export const MIN_READS = 4;
export const MIN_SEEN = 10;
export const MIN_LIFT = 1.5;
export const MAX_SUGGESTIONS = 12;

/**
 * Topics the reader opens more often than the stories they could have opened.
 * `candidates` are the popular stories of the period; `readIds` the ones the
 * reader opened. Offline, on the owner's history, topics found this way
 * alerted more precisely than points alone (see docs/interest-alerts.md).
 */
export function suggestTopics(
	candidates: CandidateStory[],
	readIds: ReadonlySet<number>,
	excluded: ReadonlySet<string>,
): Suggestion[] {
	const reads = candidates.filter((story) => readIds.has(story.hnStoryId));
	if (candidates.length === 0 || reads.length === 0) return [];
	const baseRate = reads.length / candidates.length;

	const counts = new Map<string, { seen: number; read: number }>();
	for (const story of candidates) {
		const read = readIds.has(story.hnStoryId) ? 1 : 0;
		for (const feature of storyFeatures(story)) {
			const count = counts.get(feature) ?? { seen: 0, read: 0 };
			count.seen++;
			count.read += read;
			counts.set(feature, count);
		}
	}

	const suggestions: Suggestion[] = [];
	for (const [feature, { seen, read }] of counts) {
		if (read < MIN_READS || seen < MIN_SEEN) continue;
		const topic = featureTopic(feature);
		if (!topic || excluded.has(topicKey(topic.kind, topic.normalized)))
			continue;
		const rate = (read + PRIOR_STORIES * baseRate) / (seen + PRIOR_STORIES);
		const lift = rate / baseRate;
		if (lift < MIN_LIFT) continue;
		suggestions.push({
			label: topic.normalized,
			kind: topic.kind,
			seen,
			read,
			lift,
		});
	}

	return dropRedundantPhrases(suggestions)
		.sort((left, right) => right.lift - left.lift || right.read - left.read)
		.slice(0, MAX_SUGGESTIONS);
}

export function topicKey(kind: TopicKind, normalized: string): string {
	return `${kind}:${normalized}`;
}

/** "rust" already covers "rust compiler" when it explains as many reads. */
function dropRedundantPhrases(suggestions: Suggestion[]): Suggestion[] {
	const words = suggestions.filter(
		(suggestion) =>
			suggestion.kind === "term" && !suggestion.label.includes(" "),
	);
	return suggestions.filter(
		(suggestion) =>
			suggestion.kind !== "term" ||
			!suggestion.label.includes(" ") ||
			!words.some(
				(word) =>
					suggestion.label.split(" ").includes(word.label) &&
					word.read >= suggestion.read,
			),
	);
}
