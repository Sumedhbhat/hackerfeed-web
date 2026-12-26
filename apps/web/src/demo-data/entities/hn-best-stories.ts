import {
	aJevThat,
	everyMacComes,
	libghostty10,
	needForSpeed,
	teslaToWind,
	usFaaSays,
} from "./hn-shared-stories";
import { createFrom, type HnThread } from "./hn-thread";

export const bestStories = (): HnThread[] => [
	createFrom({
		title: "Claude Code sends your email address to websites",
		url: "https://github.com/anthropics/claude-code/issues/107757",
	}),
	teslaToWind,
	libghostty10,
	createFrom({
		title: "Search for everyone",
		url: "https://kagi.com/changelog#11820",
	}),
	createFrom({
		title: "MS Paint Remote Code Execution Vulnerability",
		url: "https://www.cve.org/CVERecord?id=CVE-2026-83844",
	}),
	createFrom({
		title: "Blender's UI and Runtime: Much Faster Than GPUI",
		url: "https://github.com/ppmpreetham/BUI",
	}),
	createFrom({
		title: "Goodbye from Salon",
		url: "https://www.salon.com/2026/11/05/goodbye-from-salon/",
	}),
	createFrom({
		title:
			"Dutch 'idealist' bank ASN blocks non-Google Android, including GrapheneOS",
		url: "https://github.com/PrivSec-dev/banking-apps-compat-report/issues/105",
	}),
	createFrom({
		title: "Britain to make salary disclosure in job ads mandatory",
		url: "https://www.reuters.com/business/world-at-work/britain-make-salary-disclosure-job-ads-mandatory-2026-11-05/",
	}),
	createFrom({
		title: "Motorola Signature 27 with GrapheneOS support",
		url: "https://motorolanews.com/motorola-signature-27-2/",
	}),
	aJevThat,
	createFrom({
		title:
			"Cuban: Facebook knowingly runs AI deepfake scam ads; docs say $16B fraud revenue",
		url: "https://finance.yahoo.com/technology/ai/articles/mark-cuban-says-facebook-knowingly-213000020.html",
	}),
	createFrom({
		title: "Window Sweaters",
		url: "https://github.com/saragordic/window-sweaters",
	}),
	needForSpeed,
	createFrom({
		title: "The Hackintosh Reborn",
		url: "https://www.naut.ca/blog/2026/11/05/the-hackintosh-reborn-with-ai/",
	}),
	usFaaSays,
	createFrom({
		title: "Deus Ex",
		url: "https://www.filfre.net/2026/11/deus-ex/",
	}),
	everyMacComes,
	createFrom({
		title: "Gemini Omni 1.2 Flash",
		url: "https://blog.google/innovation-and-ai/technology/developers-tools/introducing-gemini-omni-1-2-flash/",
	}),
	createFrom({
		title: "AI is dramatically accelerating AI research",
		url: "https://www.planned-obsolescence.org/p/ai-is-dramatically-accelerating-ai",
	}),
];
