import type { HuggingFaceDailyPaper } from "@hackerfeed/entity-state/papers/huggingface";
import { dailyPapersFirst } from "./daily-papers-first";
import { dailyPapersSecond } from "./daily-papers-second";

export const dailyPapers: HuggingFaceDailyPaper[] = [
	...dailyPapersFirst,
	...dailyPapersSecond,
].map((entry, index) => ({ ...entry, rank: index + 1 }));
