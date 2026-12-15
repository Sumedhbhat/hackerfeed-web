import {
	aJevThat,
	everyMacComes,
	googleDescribedIts,
	libghostty10,
	needForSpeed,
	teslaToWind,
	usFaaSays,
} from "./hn-shared-stories";
import { createFrom, type HnThread } from "./hn-thread";

export const topStoriesFirst = (): HnThread[] => [
	createFrom({
		title: "The $8 Linux Computer (2022)",
		url: "http://thelittleengineerthatcould.blogspot.com/2022/12/the-8-linux-computer.html",
		comments: [
			{
				text: "I love looking back 10+ years for the cheapest Linux thing you could buy. People were buying devices that were for kids or a router or something and repurposing it because it was open enough to get a shell on &#x2F; flash Linux to it and start doing projects with.<p>In the 2020s or somewhere before that we got a bunch of dedicated cheap MCUs that were good enough and I think stole the thunder from full Linux but there are still projects to run it on things like the ESP32 family.<p>Either way, hardware hacking is still my favorite hobby to watch.",
				replies: [
					{
						text: 'My friend has gotten full Linux on a number of weird RISC-V boards. <a href="https:&#x2F;&#x2F;github.com&#x2F;queenkjuul&#x2F;milkv-duo-ubuntu" rel="nofollow">https:&#x2F;&#x2F;github.com&#x2F;queenkjuul&#x2F;milkv-duo-ubuntu</a>',
					},
				],
			},
			{
				text: "The Raspberry Pi Zero sold for $5 before the foundation sold out.",
				replies: [
					{
						text: "When they were that cheap, I would grab my one on every trip to Microcenter, just because I&#x27;d probably find a use for it, and if I didn&#x27;t, I knew someone else would want it. Fun times.",
					},
					{
						text: "Zero at $5 was never profitable. I think it was reported that they consulted Eric Schmidt and followed his advice to sell the core hardware at loss and recoup from accessories and bundle sales, which didn&#x27;t suit their business, but did it anyway. This was why it was limited to 1 per customer and also because Pi Zero and Pico models have a more overpriced&#x2F;appropriately-priced &quot;WH&quot; variants with no purchase limits.",
					},
				],
			},
			{
				text: "One could buy an old router or Android device for media playback on a TV for less. So the main attraction here is not that it&#x27;s cheap, but that it&#x27;s small and has convenient GPIO.",
			},
			{
				text: "This article motivated me to buy three of these, it was fun, I had to get a pico to build the interface.<p>I still intend to go back, but time keeps on slipping...<p>I&#x27;m sure many have collected an impressive number of SBCs since the beaglebone, someday I want to build a display case that runs them all on some distributed process as a visual art piece",
			},
		],
	}),
	createFrom({
		kind: "showHn",
		title: "Tidepool – a tide chart that fits in a terminal",
		text: "I sail on weekends and got tired of opening a heavy app to check the tides. Tidepool prints the next 48 hours as a sparkline, from public harbour data.",
		comments: [
			{
				text: "Love that it works over SSH. Any plans for a moon phase line?",
				replies: [{ text: "Not yet, but the data has it. I'll add it." }],
			},
			{ text: "Which harbours does it cover outside the US?" },
		],
	}),
	needForSpeed,
	createFrom({
		kind: "showHn",
		title: "A recipe scaler that keeps the units sensible",
		text: "Scaling a recipe by 3 shouldn't give you 9 teaspoons. This converts to the unit a cook would actually use, and rounds to what you can measure.",
		comments: [
			{ text: "Finally. Every other scaler hands me 0.33 eggs." },
			{ text: "Does it handle grams to cups for flour, or is that too fuzzy?" },
		],
	}),
	googleDescribedIts,
	createFrom({
		kind: "askHn",
		title: "How do you keep a reading list you actually finish?",
		text: "Mine grows faster than I read. What's worked for you?",
		comments: [
			{
				text: "I cap it at ten. Adding one means dropping one.",
				replies: [{ text: "Same, and the dropped ones rarely come back." }],
			},
			{ text: "A weekly hour that's only for the list." },
		],
	}),
	libghostty10,
	createFrom({
		title: "Running a law firm on Free software",
		url: "https://decoded.legal/blog/2026/11/running-a-law-firm-on-free-software-2026-edition/",
		comments: [
			{
				text: "These law firms all using Harvey don’t know that they are giving Harvey everything they need to integrate vertically and become the Amazon for law. Then you are at their whim for every client. Also, AI doesn’t give you an edge if everyone is using the same cookie cutter solution.",
				replies: [
					{ text: "We use Carta for work and that is my fear with them." },
					{
						text: '<a href="https:&#x2F;&#x2F;www.harvey.ai&#x2F;legal&#x2F;harvey-privacy-center" rel="nofollow">https:&#x2F;&#x2F;www.harvey.ai&#x2F;legal&#x2F;harvey-privacy-center</a><p><i>Does Harvey train AI models on Customer Data and Content<p>We understand and appreciate that Customers trust Harvey with highly confidential information. Harvey does not use Customer Data or Content to train AI models, or to improve our products and services. We also do not access Customer Data or Content except (i) to provide or support the Harvey Service or (ii) to comply with the law or a binding order of a governmental body.</i>',
					},
				],
			},
			{
				text: "As an aside: decoded.legal looks like an amazing resource for folks based in UK &#x2F; EU that need legal w software expertise. I haven’t easily found similar folks in the US: does anyone have good recommendations for this?",
				replies: [
					{
						text: "Neil is very active in the Fediverse on a variety of tech and non tech topics (Airsoft) and appalling jokes.",
					},
				],
			},
			{
				text: "Am I alone in my reaction that I want my lawyer to focus on law-ing, not pretty unique IT? What do I do if something happens to you and another lawyer or paralegal has to step in?",
				replies: [
					{
						text: "No, but my impression from this website is that he&#x27;s a technology lawyer who enjoys maintaining his own stack, which strikes me as nothing but a plus.",
					},
					{
						text: "Reading the blog post, he isn&#x27;t doing anything that unusual just using some open source applications that other people can use just as easily.",
					},
				],
			},
			{
				text: "&gt; Text expansion: espanso<p>Have always loved that text shortcuts work across iOs and MacOs (yay, for integrated walled gardens).<p>Wanted the same thing for Linux and it seems like espanso + rsync(or git) for syncing the shortcuts across devices is the way to go.",
				replies: [
					{
						text: "I like the idea, but for &#x27;normal&#x27; users - oh, yaml.<p>I see there&#x27;s third party GUI tools but that adds more hassle for the non-technical.<p>Would be great if there was an inbuilt interface in espanso.",
					},
				],
			},
		],
	}),
	createFrom({
		title: "British Library Legal deposit and web archiving",
		url: "https://www.bl.uk/services/legal-deposit/web-archiving",
		comments: [
			{
				text: "Well, that &quot;How we identify UK sites&quot; should be &quot;How we define a UK site&quot;.<p>I have a server hosted in UK by a US company, being a resident and a citizen of neither...",
				replies: [
					{
						text: "What you&#x27;ve identified is the looming great conflict of the coming decades.  Legacy states presume that the internet regards reality on their terms.<p>If states want to legislate internet objects, they first need to very clearly explain how they define the objects which they regard as being within their purview.",
					},
					{
						text: "What&#x27;s the difference? If the UK wants to archive your website it can do so, it&#x27;s public.",
					},
				],
			},
		],
	}),
	everyMacComes,
	teslaToWind,
	createFrom({
		kind: "showHn",
		title: "Spindle – a full-featured, type-safe web framework for OCaml 5",
		url: "https://github.com/hyphatech/spindle",
		text: 'Spindle is a multicore-by-design, eio-native web framework for modern OCaml.<p>Its central idea is to provide an expressive, type-driven API and derive the rest: codecs, request validation, OpenAPI spec and frontend schemas (Zod and Melange). This keeps contracts in sync between server and client without maintaining separate definitions.<p>The framework includes an RFC-strict HTTP server, composable dependencies, WebSockets, SSE and high-level primitives for building MCP servers. It also provides production-ready essentials like distributed tracing, OT-compatible metrics, logging and other features you would expect. Speed was never the goal but the benchmarks show it running x2 faster than NestJS and x5 faster than FastAPI on a single core.<p>Give it a try.<p>Documentation: <a href="https:&#x2F;&#x2F;hyphatech.github.io&#x2F;spindle&#x2F;" rel="nofollow">https:&#x2F;&#x2F;hyphatech.github.io&#x2F;spindle&#x2F;</a>',
		comments: [
			{
				text: 'Nice work! Just looking through the Eio code, you may want to use the capability restrictions more. For example, in the static file serving code, you can use `Eio.Path.open_subtree` which will use Linux fd sandboxing to prevent accidental symlink escapes or other ways to leave that subtree: <a href="https:&#x2F;&#x2F;ocaml-multicore.github.io&#x2F;eio&#x2F;eio&#x2F;Eio&#x2F;Path&#x2F;index.html#val-open_subtree" rel="nofollow">https:&#x2F;&#x2F;ocaml-multicore.github.io&#x2F;eio&#x2F;eio&#x2F;Eio&#x2F;Path&#x2F;index.htm...</a>',
			},
			{
				text: "Will keep an eye on this project, love me some Ocaml! Do you have an example of it deployed and in use?<p>Don’t like the “fresh off the AI block” feeling of the website but could be a bit more confident if I could see it used in the actual wild!",
			},
			{
				text: "Cool to see some Lisp in this OCaml project:<p><i>Add to your bin&#x2F;dune:<p><pre><code>    (executable\n      (name main)\n      (libraries spindle eio_main)\n      (preprocess (pps ppx_wiretype)))**</code></pre></i>",
				replies: [
					{
						text: "These are S-expressions, not Lisp. It&#x27;s part of dune, which is the build system for ~40% of OPAM packages.",
					},
				],
			},
			{ text: "Very cool! Congrats. Looking forward to trying" },
		],
	}),
	createFrom({
		title: "Building the NBC News Big Board",
		url: "https://ejfox.com/projects/nbc-big-board",
		comments: [
			{
				text: "Why is the input latency so bad on the display? The touch&#x2F;draw visibly lags behind by 500ms or more, is that an issue with the software or with the hardware? Also seems to be an issue with registering touches, as Kornacki often has to press two or more times when toggling between screens.<p>IMO we should have the technology to make the input lag an order of magnitude smaller, right? I didn’t see any mention of latency on the blog post so I’m wondering if the author doesn’t see it as a problem.",
				replies: [
					{
						text: "This. I can&#x27;t watch people like Harry Ente, not least because of the pain in watching the delay when they draw or click on something.",
					},
				],
			},
			{ text: "Needs (2018) in the title." },
			{
				text: "&gt; The workflow on election night, from my couch: edit some JSON, VPN into the NBC network, SSH into the server, git pull from master, pm2 restart all, text the producer that it&#x27;s updated — then watch my change go out on air a few minutes later through Hulu. Doing that live in an emergency and seeing it on television minutes later is a pretty cool feeling.<p>Less &quot;cool&quot; and more asking for trouble if you make one misplaced comma, quote, or curly brace. The entire apps crashes and shows nothing to the broadcast audience or worse an error screen they&#x27;ll screencap and meme.",
				replies: [
					{
						text: "&gt; Doing that live in an emergency and seeing it on television minutes later is a pretty cool feeling.<p>I once heard a story of the slomo camera used during MLB games stopped working during a World Series game which meant that a huge feature of the broadcast was going to be unavailable. One of the engineering crew took it upon himself to look into it. Apparently, another camera angle caught the extra person at the camera during the broadcast which was seen by a high ranking executive who promptly called the director to see what was going on. His response boiled down to &quot;someone is either getting fired, or getting promoted&quot;. A few innings later, the slomo feature was again available for the broadcast.<p>Sometimes, you just got to &quot;get &#x27;er done&quot; on the air.",
					},
					{
						text: "True but on election night you’re just changing things from null to one of two strings.<p>I’ve spent 17 years in news and it’s not uncommon to operate short term journalistic stuff off a Google sheet or xml file. It’s basically fine.",
					},
				],
			},
		],
	}),
	createFrom({
		title: "ToothPaste",
		url: "https://brisk4t.github.io/blog/toothpaste/",
		comments: [
			{
				text: "Because the title and name are undescriptive af:<p>ToothPaste allows a user to transmit AES-256 encrypted keyboard and mouse commands to any USB-compatible device wirelessly, without the need for specialized drivers or extensive set-up using WEB-BLE, a Cryptographic IC and an ESP32-S3.",
				replies: [
					{
						text: "Thanks for saving me the click, here I was thinking it will be recipe for DIY toothpaste.",
					},
				],
			},
			{
				text: "BLE is not insecure if you configure the pairing process to use LE Secure Connections with authenticated pairing, which does exactly what you have implemented (ECDH key agreement). &quot;Just Works&quot; pairing is the only method vulnerable to MITM because it doesn&#x27;t require out-of-band confirmation.",
			},
			{
				text: 'Here is a shameless plug for my project. It is a esp32 based programmable keyboard (HID) with a web interface and api. It can be directly flashed to the m5stack atom or m5stack cardputer.<p>One stand-out feature it has is an implementation of the Keepass KDBX database standard. The database can be stored on FRAM or SD card and can be unlocked via the web interface. The key is stored in volatile memory.\nThere is a DSL scripting language that can be used to run macros, programs, or functions. With the database unlocked you can send credentials via key-value DSL strings such as the following example:\n{credstore  myusername}\n{TAB}\n{credstore mypassword}\n{ENTER}<p><a href="https:&#x2F;&#x2F;github.com&#x2F;akoerner&#x2F;kprox" rel="nofollow">https:&#x2F;&#x2F;github.com&#x2F;akoerner&#x2F;kprox</a>',
			},
			{
				text: "I love hardware projects like this, I&#x27;ve got a couple of things that I want to do, but then I realise I don&#x27;t really know what I&#x27;m doing so I ask a LLM, but then I realise I don&#x27;t know enough to know if it&#x27;s actually correct or if it&#x27;s just gonna fry the ESP!<p>Would this work with something like a TV or set-top box? Having to type in long passwords by hand is a pain, if I could just plug this in and copy&#x2F;paste from the password manager on the PC that would be nice. (Admittedly its not a common issue, but its one of those &quot;Aha I have something in the drawer for this&quot;)",
			},
		],
	}),
	aJevThat,
	createFrom({
		title: "Tasfer: a text editor drawn on a 2D canvas",
		url: "https://www.hamza.se/blog/tasfer",
		comments: [
			{
				text: "We should chat (check bio)! For almost a decade now I’ve been working on a writing tool that might benefit from it. I build occasional forks with procgen on top it. That being said better bidi handling is something I’m most interested in.<p>Enso.sonnet.io - what I’m talking about.<p>(On untested.sonnet.io you’ll find notes about the experiments &#x2F; toys related)",
			},
			{
				text: "Ok the custom rich text latex editor is really cool. But I&#x27;m on a tablet and stuff like selecting text is a bit awkward (the up down auto scroll is not exactly the same as the native one and isn&#x27;t as precise as the native one).<p>But still this is an awesome project!",
			},
			{
				text: "Cool idea! I approve of the privacy oriented design. But it looks like you didn’t actually test this on iOS as automatic text correction is completely broken.<p>Also your website appears to have been written and generated entirely with an LLM. That doesn’t inspire trust.",
				replies: [
					{
						text: "There’s no better way to get a lot of testers than to have a Show HN.<p>I’ll confirm - there are cursor bugs on iOS. Both on newlines and autocorrect.<p>I’m personally more forgiving of an LLM “helped” site, if it looks like there was a human in the loop for the process. An LLM has more context about the design goals and architecture than the reader, so if it’s an informative page, I’m not personally bothered.<p>But I’m probably in the minority.",
					},
				],
			},
		],
	}),
	createFrom({
		title:
			"Greece has its own Pompeii: Thera buried Akrotiri in ash 17th-16th century BCE",
		url: "https://www.smithsonianmag.com/history/greece-has-its-own-pompeii-and-the-ruins-tell-a-captivating-story-of-a-sophisticated-seafaring-bronze-age-society-180989747/",
		comments: [
			{
				text: "The museum of prehistoric Thera is also worth a visit if you make it there! It is fairly small but contains some incredibly well-preserved artifacts. The frescoes are stunning.<p>I found Fira (nearby &quot;large&quot; town on Santorini, very close to the sites) miserably crowded, but seeing Thera was very cool. This is all about 1500 years older than Pompeii, so a very different experience IMO.",
			},
			{
				text: "What a coincidence that I visited the Akrotiri ruins only a few weeks ago. It was truly remarkable. Unlike Pompeii, the people of ancient Thera appear to have been familiar enough with volcanoes to know to evacuate well ahead of the eruption. No remains of valuables, pets, or humans have been discovered at the site. Still, much about the life and culture of these people is able to be learned from their architecture, visual culture, and more. The remains of Linear A tablets and frescos have strongly associated it with Minoan civilization (though the guide we had at the site was careful to not to simply call the people “Minoans”).",
			},
			{
				text: "It&#x27;s a little sad and funny to think that if the people of Akrotiri hadn&#x27;t escaped with their possessions then we&#x27;d know a lot more about them.",
			},
			{
				text: 'Everyone goes for the blue domes.<p>The real historic sites can be seen via<p><pre><code>  - taking a boat tour to the dead volcano &quot;Caldera&quot;\n  - visiting the Prehistoric ruins at Akrotiri (south side of the island)\n</code></pre>\nThe weirdest thing about this island is that everything is built on a caldera rim, much higher than sea level. Extremely unusual for an island.<p><a href="https:&#x2F;&#x2F;ashishb.net&#x2F;travel&#x2F;greece&#x2F;santorini&#x2F;" rel="nofollow">https:&#x2F;&#x2F;ashishb.net&#x2F;travel&#x2F;greece&#x2F;santorini&#x2F;</a>',
				replies: [
					{
						text: "&gt; The weirdest thing about this island is that everything is built on a caldera rim, much higher than sea level. Extremely unusual for an island.<p>Most Greek islands have their Chora, the capital village, on a high point of the island. This was for defense reasons against pirates and other potential attackers.",
					},
				],
			},
		],
	}),
	usFaaSays,
];
