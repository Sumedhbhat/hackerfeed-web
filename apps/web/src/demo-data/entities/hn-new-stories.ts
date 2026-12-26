import { googleDescribedIts } from "./hn-shared-stories";
import { createFrom, type HnThread } from "./hn-thread";

export const newStories = (): HnThread[] => [
	createFrom({
		title: "Etch Lab",
		url: "https://kharelpk.github.io/etch-lab/",
	}),
	createFrom({
		title: "Reusing Exploits to Hijack Tower of Fantasy Accounts",
		url: "https://hunio.org/security/tof-account-takeover/",
	}),
	createFrom({
		title: "0rwx – A simple model of AI usage, inspired by Unix permissions",
		url: "https://0rwx.com/",
	}),
	createFrom({
		title:
			"BYD Yangwang U9 Xtreme electric car – 503 km/h Top speed World Record [video]",
		url: "https://www.youtube.com/watch?v=F0ZbbVUAx3c",
	}),
	createFrom({
		title:
			"I built Winbux, a shared 4-digit code puzzle with a gift card prize",
		url: "https://winbux.xyz/?lang=en",
	}),
	createFrom({
		title: "Datastructures-JS – The JavaScript data structures project",
		url: "https://github.com/datastructures-js",
	}),
	createFrom({
		title: "Echoloc: A minimalist echolocation horror videogame",
		url: "https://level102.itch.io/echoloc",
	}),
	createFrom({
		title: "Web support is coming back to Unreal in preview next week",
		url: "https://ixbt.games/en/news/2026/11/04/unreal-engine-59-vyidet-na-sleduiushhei-nedele-epic-gotovit-spornoe-novovvedenie-s-ii.html",
	}),
	createFrom({
		title: "They don't make 'em like that any more: Borland Turbo Pascal 7",
		url: "https://kevinboone.me/tpwin.html",
	}),
	createFrom({
		title: "Terry Pratchett's Study",
		url: "https://www.sussi.dk/terry-pratchetts-study",
	}),
	createFrom({
		title:
			"Iyi: A friendly, fast programming language for people and their agents",
		url: "https://github.com/iyilang/iyi",
	}),
	createFrom({
		title: "Selective Mutism",
		url: "https://en.wikipedia.org/wiki/Selective_mutism",
	}),
	createFrom({
		title: "A 1:12 scale model of Terry Pratchett's study",
		url: "https://hachyderm.io/@datarama/117574934175467021",
	}),
	googleDescribedIts,
	createFrom({
		title: "Why the 300-year-old novel Gulliver's Travels is so misunderstood",
		url: "https://www.bbc.com/culture/article/20261106-why-the-300-year-old-novel-gullivers-travels-is-so-misunderstood",
	}),
	createFrom({
		title: "I'm Done with Google (2022)",
		url: "https://deijin.bearblog.dev/im-done-with-google/",
	}),
	createFrom({
		title: "New Ways to Read Ebooks",
		url: "https://ironicsans.ghost.io/plex-but-make-it-books/",
	}),
	createFrom({
		title: "A Plug for the Spartan Protocol",
		url: "https://kevinboone.me/plugging_spartan.html",
	}),
	createFrom({
		title: "Tomy Turnin' Turbo Dashboard Outrun Arcade",
		url: "https://circuitbeard.co.uk/2017/08/28/tomy-turnin-turbo-dashboard-outrun-arcade/",
	}),
	createFrom({
		title: "A failed experiment in laptop cooling",
		url: "https://kevinboone.me/failed_cooling.html",
	}),
];
