export type StoryText = {
	title: string | null;
	url: string | null;
};

const stopwords = new Set(
	`a about above after again against all also am an and any are as at be because been before being
	below between both but by can could did do does doing down during each few for from further had has
	have having he her here hers herself him himself his how i if in into is it its itself just let me
	more most my myself new no nor not now of off on once only or other our ours out over own same she
	should so some such than that the their theirs them themselves then there these they this those
	through to too under until up very via vs was we were what when where which while who whom why will
	with without would you your yours yourself yourselves get got gets make makes made use using used
	one two first way ways like how why what now still yet my our new old us really thing things lot
	year years day days time week weeks today here`.split(/\s+/),
);

const kinds: [RegExp, string][] = [
	[/^show hn\b/i, "kind:show"],
	[/^ask hn\b/i, "kind:ask"],
	[/^tell hn\b/i, "kind:tell"],
	[/^launch hn\b/i, "kind:launch"],
];

export function storySite(url: string | null): string | null {
	if (!url) return null;
	try {
		return new URL(url).hostname.replace(/^www\./, "").toLowerCase() || null;
	} catch {
		return null;
	}
}

export function titleTerms(title: string): string[] {
	let rest = title;
	for (const [pattern] of kinds) rest = rest.replace(pattern, "");
	return rest
		.toLowerCase()
		.normalize("NFKD")
		.replace(/[̀-ͯ]/g, "")
		.split(/[^a-z0-9+#]+/)
		.map((term) => term.replace(/^[+#]+/, ""))
		.filter(
			(term) => term.length > 1 && !/^\d+$/.test(term) && !stopwords.has(term),
		);
}

/** A story's features: title terms, adjacent term pairs, its site and its kind. */
export function storyFeatures(story: StoryText): string[] {
	const features = new Set<string>();
	const title = story.title ?? "";
	const terms = titleTerms(title);
	for (const term of terms) features.add(term);
	for (let index = 1; index < terms.length; index++) {
		features.add(`${terms[index - 1]} ${terms[index]}`);
	}
	const site = storySite(story.url);
	if (site) features.add(`site:${site}`);
	for (const [pattern, kind] of kinds) {
		if (pattern.test(title)) features.add(kind);
	}
	return [...features];
}
