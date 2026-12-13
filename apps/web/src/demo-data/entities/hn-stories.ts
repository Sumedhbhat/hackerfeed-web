import { nextHnItemId, unixAt } from "../defaults";
import * as comments from "./hn-comments";

export type HnStory = {
	id: number;
	type: "story";
	by: string;
	time: number;
	score: number;
	title: string;
	descendants: number;
	kids?: number[];
	url?: string;
	text?: string;
};

export type HnThread = { story: HnStory; comments: comments.HnComment[] };

type Kind = "story" | "showHn" | "askHn";

const story: Omit<HnStory, "id" | "descendants"> = {
	type: "story",
	by: "demo-author",
	time: unixAt("08:00:00"),
	score: 100,
	title: "A story worth reading",
	url: "https://example.com/story",
};
const { url: _, ...discussion } = story;

export const demoStories: Record<Kind, Omit<HnStory, "id" | "descendants">> = {
	story,
	showHn: {
		...discussion,
		title: "Show HN: A thing I made",
		text: "I built this over a few weekends.",
	},
	askHn: {
		...discussion,
		title: "Ask HN: How do you do this?",
		text: "I'd like to hear what has worked for you.",
	},
};

const TITLE_PREFIX: Record<Kind, string> = {
	story: "",
	showHn: "Show HN: ",
	askHn: "Ask HN: ",
};

export type StoryFields = Partial<
	Pick<HnStory, "by" | "time" | "score" | "url" | "text">
> & {
	kind?: Kind;
	title?: string;
	comments?: comments.CommentFields[];
};

export function createFrom({
	kind = "story",
	title,
	comments: commentFields = [],
	...fields
}: StoryFields): HnThread {
	const id = nextHnItemId();
	const threads = commentFields.map((fields) =>
		comments.createFrom(id, fields),
	);
	const story: HnStory = {
		...demoStories[kind],
		...fields,
		...(title && { title: `${TITLE_PREFIX[kind]}${title}` }),
		id,
		descendants: threads.flat().length,
		...(threads.length > 0 && { kids: threads.map(([comment]) => comment.id) }),
	};
	return { story, comments: threads.flat() };
}

// Real Hacker News titles, links and comments, plus a few made-up Show HN and
// Ask HN posts. Each list is a feed, in the order it shows; a story in two
// feeds is declared once above them.
const needForSpeed = createFrom({
	title: "Need for Speed Underground 2 online in the browser",
	url: "https://nfsu2.xyz/",
	comments: [
		{
			text: "The absolute nostaliga wave that just hit me playing this. I was visiting family friends over Christmas and this was the game that year. Played it for about 6 hours straight with my brother and our parents friends kids.<p>Introduced me to so much music that shapped my musical tastes for years afterwards.<p>I miss this era of games when it felt like there was genuine inovation and competition in games and consoles. THPS2, THUG, Need for Speed. WWE all of them had unbelivable soundtracks and felt like they were trying to push the envelope with new features.<p>Was the 2000s-2015 the golden age of modern gaming?",
		},
		{
			text: "I played this when it was new, taking turns at the keyboard of my friend’s gaming PC. Kind of wild to revisit on my phone today and have it work perfectly.<p>I wish the circumstances around abandonware games weren’t so tenuous, there’s so much great stuff out there and reverse engineering with AI unlocks all sorts of cool possibilities. The multiplayer features here have me thinking about other old games that could be brought online and how fun it could be. SimCity 2000 where all the neighboring cities are real and operated by other players…",
			replies: [
				{
					text: "I recall playing the demo level on an Elonex laptop that my brother had for work and we played it repeatedly. When SE came out with the 3DFX support, we were absolutely amazed at the fog and water effects in game.<p>I remember the music being very good, and was sad to learn of the death of the guy who did it at EA a few years back. The menu music was amazing.<p>Edit: Seems I can&#x27;t read! I thought this was NFS2 not NFSUG2! I still have my CDs for both! I am old.",
				},
				{
					text: "Sim City (2013) with large maps.<p>Oh boy oh boy. Time to make my boy GLM work on something.",
				},
			],
		},
		{
			text: "Been playing it the last few days along with a few races with friends, it&#x27;s pretty wild that this is even possible. The only downside is that this website isn&#x27;t legal and now that it&#x27;s popular it&#x27;s probably getting a takedown soon.<p>But NFSU2 is abandonware that isn&#x27;t available anymore so I hope they just leave it alone.<p>Also FYI for people on Linux, you need to enable unsafe WebGPU features for this to work. I use this command to make it work on Chromium:<p>chromium --enable-unsafe-webgpu --ozone-platform=x11 --use-angle=vulkan --enable-features=Vulkan,VulkanFromANGLE",
			replies: [
				{
					text: "&gt;But NFSU2 is abandonware that isn&#x27;t available anymore so I hope they just leave it alone.<p>There is a concept in US law: a trademark can be considered abandoned if the owner does not want to get into legal fights over its use. I am not a lawyer, but I guess something like this can be said about NFS trademark and the game&#x27;s copyright in general - even if EA doesn&#x27;t want to fight over this, they should, otherwise they risk losing&#x2F;diminishing the value of IP. For a company which has IP as its main asset, it&#x27;d be bad.",
				},
				{
					text: "When you go to enable &quot;Unsafe WebGPU Support&quot; it says the following:<p>&quot;Convenience flag for WebGPU development. Enables best-effort WebGPU support on unsupported configurations and more! Note that this flag could expose security issues to websites so only use it for your own development.&quot;<p>Can someone who knows about this stuff please guide us in terms of what sort of security risk we would would be exposing ourselves to?<p>Thanks.",
				},
			],
		},
		{ text: "That was rather fun in online mode!" },
	],
});

const googleDescribedIts = createFrom({
	title:
		"Google Described Its Agent Sandbox. I Built One with Firecracker and Measured It",
	url: "https://antonau.tech/posts/2026/11/agents-microvm-firecracker/",
});

const libghostty10 = createFrom({
	title: "Libghostty 1.0",
	url: "https://mitchellh.com/writing/libghostty-1-0",
	comments: [
		{
			text: "&gt; “And a whole wave of new terminals and &quot;agentic&quot; coding tools, such as herdr and cmux, have been built on it rather than writing yet another emulator.”<p>Mitchell could have easily snuck his competing product Rex in there but resisted. Respect.",
			replies: [
				{
					text: "I like Rex and have started using it and its replacing Ghostty for me. This has made me a bit confused: is the intent for Rex to replace Ghostty? not sure when I would use one vs the other yet",
				},
				{
					text: "I&#x27;d be happy there even if he did, maybe there&#x27;s a delayed schedule for Rex to be publicly available.",
				},
			],
		},
		{
			text: "I&#x27;m currently working on my own Zig project (an interpreter) and right now I&#x27;m working on designing a C interface for it. Seeing things mentioned like having objects as opaque handles, or enum-keyed getters and setters, made me think about how clunky my current API is, since I leak too many details to callers.<p>What really caught my attention was this: &quot;So from the start, I took inspiration from C libraries I enjoyed working with and designed the API to have a strong, stable ABI that allows for future additions.&quot; What are good examples of this? I feel like I just don&#x27;t have enough experience with well-designed C libraries to know what to look for.",
			replies: [
				{
					text: 'One example that comes to my mind is libopus: <a href="https:&#x2F;&#x2F;github.com&#x2F;xiph&#x2F;opus" rel="nofollow">https:&#x2F;&#x2F;github.com&#x2F;xiph&#x2F;opus</a><p>If you have structs that might need to be extended, you can use &quot;versioned structs&quot;. One popular technique is to include the struct size as the first field. The struct size is set to `offsetof(mystruct, lastmember) + sizeof(lastmember)` and the receiver of the struct can use this to check if a member exists. The ARA API is a good example: <a href="https:&#x2F;&#x2F;github.com&#x2F;Celemony&#x2F;ARA_API&#x2F;blob&#x2F;65ec5c43b943a48cb5446f448a0492db6af8534b&#x2F;ARAInterface.h#L510" rel="nofollow">https:&#x2F;&#x2F;github.com&#x2F;Celemony&#x2F;ARA_API&#x2F;blob&#x2F;65ec5c43b943a48cb54...</a>',
				},
				{
					text: 'take a look at hpy, which is explicitly designing a better API for python C extensions. <a href="https:&#x2F;&#x2F;hpyproject.org&#x2F;" rel="nofollow">https:&#x2F;&#x2F;hpyproject.org&#x2F;</a>',
				},
			],
		},
		{
			text: "Libghostty is a very cool project, this is an exciting release, kudos to mitchellh for spearheading this as well as all the people who have made contributions to the project. I use ghostty as my primary terminal emulator today and a few months ago I was experimenting with using libghostty in an android project that I plan to jump back to someday when I have the time, so I personally benefit from this work.",
			replies: [
				{
					text: "Indeed it is. It feels like libghostty was only announced yesterday and already there are things like ghostel for emacs that are imo far above and beyond the other emacs terminal options.",
				},
			],
		},
		{
			text: "I was using ghostty since its beginning, then Mitchell has shown the capability of rendering for kitty and I installed the kitty, dropped everything else. maybe statistically is not correct but I feel the transitions, animations, rendering of the kitty terminal is superior than ghostty. I only miss some fancy window&#x2F;pane layout settings (not sure kitty does have a window at all) and naming. Other than that kitty is my daily driver for any Agentic env.<p>PS: FMPOV Mitchell is a relentless performance addict. I have been seeing this since the vagrant days (this also makes me sad because it reminds me I am getting old)",
		},
	],
});

const everyMacComes = createFrom({
	title: "Every Mac comes with an (undocumented) family member classifier",
	url: "https://8rank.ai/game/apple-intelligence-personal-knowledge-graph",
	comments: [
		{
			text: 'At one point in my life, I would&#x27;ve found this data fascinating (if it were opt-in, perhaps)! Now, I find it exhausting.<p>A similar discussion came up recently with Siri Recap[1], where some expressed how useful they thought it was and that, as a party to the conversations it summarizes, there was very little moral or ethical concern. But I have a social concern.<p>If I&#x27;m having a chat with someone, there&#x27;s a milieu constructed around the fact that not everything will be remembered verbatim. There are all sorts of social and contextual cues that can easily get lost if listening gets replaced by flat relentless transcription.<p>With Recaps and this social graph (were it to be productized), the informal fluidity in the way we relate to one another starts to go away, and the expectations that follow from that become artificial and burdensome. In the same way that autocorrect has made typos unacceptable, how could you ever be forgiven for forgetting the name of your colleague&#x27;s new nephew or the Italian village that your neighbor took a spontaneous boat trip to while on vacation last year?<p>[1]: <a href="https:&#x2F;&#x2F;news.ycombinator.com&#x2F;item?id=49641401">https:&#x2F;&#x2F;news.ycombinator.com&#x2F;item?id=49641401</a>',
			replies: [
				{
					text: 'This thought path has been explored by the Black Mirror series in the episode The Entire History of You.<p><a href="https:&#x2F;&#x2F;black-mirror.fandom.com&#x2F;wiki&#x2F;The_Entire_History_of_You" rel="nofollow">https:&#x2F;&#x2F;black-mirror.fandom.com&#x2F;wiki&#x2F;The_Entire_History_of_Y...</a>',
				},
				{
					text: "I&#x27;ve also become totally exhausted by all these &quot;someone is making your computer do X behind your back&quot; revelations. Whether it&#x27;s the app developer or OS vendor, it doesn&#x27;t really matter. When did PCs stop being the user&#x27;s computer &#x2F; operating on behalf of the user, and instead start operating on behalf of the OS vendor and app developers? Every day there&#x27;s a new case of this.",
				},
			],
		},
		{
			text: "&gt; What if I told you that every Mac since 2022 ships a pair of daemons whose only purpose in life is to build a graph about you and the people around you: who you are, who you know, how those people are related to you and to each other, how you communicate with them, where you go, with whom, what you do and when.<p>I wouldn&#x27;t be surprised at all, given that Photos knows the names and faces of all the loved ones in my life. Not just people, in fact, but the &quot;furry friends.&quot; And Calendar and Reminders knows where I go. And so forth.<p>The feature is genuinely useful. Only thing is it should be opt-in and have guarantees about where&#x2F;how the data is stored, such as encrypted-at-rest. I trust Apple with that more than all other Big Tech combined, but still in a &quot;trust, but verify&quot; way.",
			replies: [
				{
					text: '&gt; The feature is genuinely useful. Only thing is it should be opt-in and have guarantees about where&#x2F;how the data is stored, such as encrypted-at-rest. I trust Apple with that more than all other Big Tech combined, but still in a &quot;trust, but verify&quot; way.<p>Agreed. None of this is magic, and the vast majority of us have been handing this data out to SaaS providers of all sizes and shapes for decades now, for free. Many HN people even _build_ those platforms.<p>Would I like to see more controls around this? Yes, absolutely. Having some random app be able to read this data with only a single permission barrier is room for improvement. I would also like to see more tooling included to inspect and correct this data. Something like a Monica[1], but local and built on local data. Suddenly address book data is no longer a list of names and numbers, but a part of a data structure that you can use to surface information, like friend&#x27;s preferences or vacation photos together. Not everything that collects data is insidious and a Black Mirror episode in the making.<p>[1]: <a href="https:&#x2F;&#x2F;www.monicahq.com&#x2F;en&#x2F;" rel="nofollow">https:&#x2F;&#x2F;www.monicahq.com&#x2F;en&#x2F;</a>',
				},
				{
					text: "I wonder how they get around GDPR. Normally I&#x27;d expect the EU to dish out a pretty hefty fine for this sort of thing, but something tells me Apple lawyers and penpushers has been busy making sure this passes, even though it&#x27;s technically illegal.",
				},
			],
		},
		{
			text: 'I am the author of the research. Please, feel free to ask me anything. Also, check out the followup research: <a href="https:&#x2F;&#x2F;8rank.ai&#x2F;game&#x2F;apple-intelligence-knowledge-graph-in-the-wrong-hands" rel="nofollow">https:&#x2F;&#x2F;8rank.ai&#x2F;game&#x2F;apple-intelligence-knowledge-graph-in-...</a>',
			replies: [
				{
					text: "Please stop using AI to author your articles. It was really hard to read it despite how interesting the topic was. I dropped halfway because it was just too annoying.",
				},
				{
					text: "There was a very obvious and unnerving shift in style that happened early in the article where it went from human to LLM. I find such shifts really glaring. Agents, in their current state, simply cannot produce quality prose and are not good enough to write blog posts targeting a human audience.<p>I found the topic fascinating, but eventually I started skimming and then gave up on it.",
				},
			],
		},
		{
			text: "This is context for local LLMs like Siri so that when you say “Text James and tell him …” it knows which James you mean.<p>Likewise, you could say “Tell my boss I’m not coming in tomorrow” and it would have to know who your boss is.<p>We could get super angry about this, but seeing as it’s fully local and doesn’t leave the device, it really doesn’t seem like a big deal. Is it much different to your car remembering who you call and where you go at what times for navigation purposes?",
			replies: [
				{
					text: "It doesnt leave your device...until an authoritarian government extracts it without a warrant.  Or a dozen other entities like divorce attorneys, business rivals, legal trolls, false accusers, nation states, teenage hackers, human traffickers.<p>How often is this endangering info available to anyone at my work or home when someone leaves their laptop open while going to the bathroom for 5 minutes?<p>It&#x27;s irresponsible to collect and concentrate this much info on millions of people.",
				},
				{
					text: "So <i>why does it keep collecting data</i> when I have chosen to entirely disable Siri?",
				},
			],
		},
	],
});

const teslaToWind = createFrom({
	title: "Tesla to wind down Cybertruck production",
	url: "https://www.nbcnews.com/tech/tech-news/tesla-wind-cybertruck-production-years-poor-sales-markets-rcna607817",
	comments: [
		{
			text: "After Helene knocked out power in parts of my area for a little over 14 days, I found out that a friend of ours used his cybertruck to power his house through the entire mess. He&#x27;d run the house on it for a couple of days, then drive the cybertruck over to a super charger station, recharge, then come home and plug the house back in.<p>The battery capacity on those things is equivalent to 9 Tesla Powerwall units or something close to it.<p>They may be ugly, but the emergency prepper in me always wanted one after hearing that story. Before, I always wanted to install powerwalls...but I never considered in an extended event being able to drive my powerwalls somewhere to recharge them.",
			replies: [
				{
					text: "This seems like an awfully niche case, no? How often does someone lose power at home for days, while also having a nearby and accessible charging station that stays functional the whole time? Most of the disasters I&#x27;m aware of people either get their power back in a short enough amount of time that they can use a normal generator for the gap, or things are bad and widespread enough that they aren&#x27;t driving down the street to recharge their vehicle.",
				},
				{
					text: "Another way to view this is that driving a cybertruck every day is quite wasteful (no different than driving a full size gas pickup every day). One recharge cycle in a cybertruck uses enough energy to power a typical home for 8 days, 130kWh. If you aren’t doing truck things with it, it’s better to drive a more efficient EV or hybrid car. It uses almost twice as much Wh per mile compared to a model Y.<p>I think this is why these EV trucks don’t do well (ford also cancelled the F150 lightning). For truck things, they aren’t particularly capable (you’d get less than 100 miles towing). For daily driving duty, a car or small suv is much more efficient. You can power your home during a storm from most EVs these days, you’d just have to top it up more often",
				},
			],
		},
		{
			text: "- Federal EV tax credits are over.<p>- The emissions credit market (where Tesla made most of its money) is dead due to lowered standards.<p>- Manufacturing costs haven&#x27;t come down.<p>- EV sales share in the US is down to 6% (and falling every quarter).<p>- Chinese EVs are dominating every market outside the US.<p>- All the overhyped moonshots (sub-$30K car, unsupervised autopilot, autonomous robots) are nowhere to be seen.<p>It&#x27;s hard to see where Tesla goes from here as a company. The stock is still surviving on Elon hype but has been stagnant for 5 years. The day he gets bored and decides to resign to focus on SpaceX full time the company is basically done.",
			replies: [
				{
					text: '&gt; EV sales share in the US is down to 6% (and falling every quarter).<p>It&#x27;s not every quarter, but it&#x27;s steady and that spells absolute disaster for US car manufacturers:<p><a href="https:&#x2F;&#x2F;www.coxautoinc.com&#x2F;insights&#x2F;q3-2026-ev-sales-report-commentary&#x2F;" rel="nofollow">https:&#x2F;&#x2F;www.coxautoinc.com&#x2F;insights&#x2F;q3-2026-ev-sales-report-...</a><p>US car companies have been protected and bailed out too many times and are now not only completely uncompetitive on the global market, but set up to be completely demolished as EVs take over.<p>Their bad leadership and overall inefficiency mean that either investors are going to pay a massive price, or US consumers are going to pay a massive price. If we keep on pushing up consumer costs by propping up bad manufacturers with protectionism and bail outs, the US&#x27;s entire economy is drug down by that.<p>There needs to be some creative destruction, ruthless culling of the least efficient manufacturers, so that their best workers can go to the better manufacturers, if the US is ever going to be a top tier car manufacturer again.<p>I hadn&#x27;t followed just how bad US manufacturers were failing at EVs the past two years, what with all the other disasters unfolding, thanks for the wake up call. Two years of wasted time, of the US falling even farther behind... such a massive fail and yet not the most massive.',
				},
				{
					text: '&gt; - Chinese EVs are dominating every market outside the US.<p>Not so in Europe, where the top 10 EVs sold in 2025 [1] has not a single Chinese car.<p>[1] <a href="https:&#x2F;&#x2F;autorai.nl&#x2F;tesla-van-de-troon-gestoten-als-populairste-ev-merk-in-europa-in-2025&#x2F;" rel="nofollow">https:&#x2F;&#x2F;autorai.nl&#x2F;tesla-van-de-troon-gestoten-als-populairs...</a>',
				},
			],
		},
		{
			text: "From my perspective, owning a truck and SUV and using them differently for various use cases, the cybertruck is neither. So even if I ignore everything else I feel about it’s aesthetic, Musk, politics, etc. It simply does not serve many real world needs that I have. It put itself in a very narrow box of, only people that really like this quirky design and also like&#x2F;feel indifferent to the tangential stuff will want to buy this truck. Oh, also you have to be able to afford it too. This is such a small addressable market for a vehicle to target. Was never going to work.<p>However, it provided content and distraction and kept the stock high longer than it should have and I feel like that’s what Musk continues to excel at.",
			replies: [
				{
					text: "I found out the same with pickup trucks generally.<p>I got one, years ago. The bed was not large enough to readily hold full sheets of plywood (the minivan I owned before could hold full sheets!). And yet, the truck was long such that parking, maneuvering in parking lots, etc, was a pain in the ass (here the minivan was about tied with the truck).<p>So sucked as a regular errand-car, sucked for hauling sheet goods.<p>(Sold it during the tail of Covid when used car prices were skyrocketing for whatever reason. Never again.)",
				},
				{
					text: "The Ford F-150 Lightning also failed and it was a full truck. It similarly was way too expensive, both for consumer and Ford, and had some issues with towing (range).<p>I had a friend who &#x27;preordered&#x27; to get Cybertruck and he couldn&#x27;t justify the price which was $140k CAD, so he bought a new Chevy pickup truck instead for $70-80k CAD.",
				},
			],
		},
		{
			text: "There are a lot of lenses through which to view the failure of the cybertruck: aesthetics, not enough truck not enough SUV, size, association of aesthetics with politics, etc. But I think the main one that is ignored is price.<p>The cybertruck was built in an era of high truck prices driven by zero interest rates. It bet on the price of trucks going up, just as the Ford F150 electric did. That was the wrong bet.<p>If it was a $40,000 truck, it would have a much bigger market despite all the other explanations of its failure. The market moved under it.",
			replies: [
				{
					text: 'The average price paid for a full-size truck in the US is north of $65,000.<p>- <a href="https:&#x2F;&#x2F;www.theautopian.com&#x2F;the-average-full-size-truck-now-costs-the-equivalent-of-14185-big-macs&#x2F;" rel="nofollow">https:&#x2F;&#x2F;www.theautopian.com&#x2F;the-average-full-size-truck-now-...</a><p>- <a href="https:&#x2F;&#x2F;www.ceicdata.com&#x2F;en&#x2F;united-states&#x2F;new-vehicle-average-transaction-price&#x2F;average-transaction-price-category-fullsize-pickup-truck" rel="nofollow">https:&#x2F;&#x2F;www.ceicdata.com&#x2F;en&#x2F;united-states&#x2F;new-vehicle-averag...</a>',
				},
				{
					text: "I think another big one was the time from announcement to release.<p>When it was announced, for those who wanted an electric truck, it was going to be the only game in town. By the time Tesla delivered, there were several options already on the road from various companies. The people who really wanted an electric truck were already happy customers of another company by the time the cybertruck shipped. I see a fair number of Rivian, F-150 Lightning, and Hummer EVs around me.<p>When it comes to price, I expect to see a lot of Slate trucks once it starts shipping, with its low price.",
				},
			],
		},
	],
});

const aJevThat = createFrom({
	title:
		"A Jev that can ask Opus for help gives Opus accuracy at 4x lower cost",
	url: "https://hightouch.com/blog/llm-judges-identity-resolution",
	comments: [
		{
			text: 'If you use Qwen3.8 27B to manage, to orchestrate, do do shallow research, and then make it ask claude you will notice that Qwen can get out of Haiku, Sonnet and Opus almost as good answers... I was researching how good the model asnswers where, I can&#x27;t get to work with anything but Fable, but Qwen can get good work from any of them.\nMy theory is that if you make Qwen understand you, Qwen can elaborate as much as needed to get any of those models get good results, because it&#x27;s filling in details.\nSo using Qwen to direct claude also get&#x27;s you amazing results way way cheaper...<p>Update: let me elaborate more, I read the HN entry about the team of 5 Qwens being close to fable quality... so I embarked to add to my harness (<a href="https:&#x2F;&#x2F;github.com&#x2F;alainnothere&#x2F;privibe" rel="nofollow">https:&#x2F;&#x2F;github.com&#x2F;alainnothere&#x2F;privibe</a> because we all have one right?) and once I had added the orchestrate tool I had to now measure somehow it it&#x27;s able to improve quality, so I claude and then Qwen to run a experiment to call my harness passing the model to use and ask them to do something, 3 rounds I think and see what quality came out of it... and as per the grading... qwen and claude agreed that the quality of the response comming out the harness using the orchestrate was VERY CLOSE, with opus and fable providing more &quot;in my opinion you should&quot; which matches my experience on why they are better.<p>One more update: I can&#x27;t get copilot models to work decently, it may be my way of working... but I can get Qwen to follow what I try to do... if Qwen get&#x27;s me he can then fire copilot cli and get amazing results by using copilot... bonus points seems like copilot cli is cheaper with the AIC (cost of the requests) so you can make the copilot subscription longer',
			replies: [
				{
					text: "I do the opposite of this, use Qwen3.8-27B as subagents, Opus 5.5 as orchestrator and planner, never implementer, and it cuts my token usage significantly. So it is using Claude to direct Qwen. Never thought of the other way around, will give this a try soon as possible.",
				},
				{
					text: "&gt; My theory is that if you make Qwen understand you, Qwen can elaborate as much as needed to get any of those models get good results, because it&#x27;s filling in details.<p>How is this different than just telling the model you’re using to fill in the gaps itself?<p>If you’re not manually reviewing the intermediate hop, how does that add to the “understanding you”?",
				},
			],
		},
		{
			text: "Everyone is discussing the tech, but you do realize that they made <i>mapping data to real people</i> easier using AI? This is essentially AI-assisted privacy violation, 4 times cheaper.<p>People, please <i>try to understand what you are building</i>. Don&#x27;t just build it as asked!",
			replies: [
				{
					text: "Kind of offtopic, but I was kind of horrified by the rather blasé presentation of massive privacy invasion at scale, too. But there&#x27;s clearly no stopping it technically, it will have to be handled by legislation, and the only hope of that happening is some kind of huge scandal.",
				},
				{
					text: "&gt; Everyone is discussing the tech, but you do realize that they made mapping data to real people easier using AI?<p>That&#x27;s Hacker News for you. They have chronic tunnel vision and are unable to look at implications that go beyond the technical. Particular blind spot for techno-social consequences.",
				},
			],
		},
		{
			text: "Found similar results, but the economics of the models involved have changed so quickly that it becomes so task specific on what the right thing to do was.<p>With an assemblage of models like Jev + Opus or Jev + Qwen, Jev would often do the right thing when deciding to escalate to another model - I was impressed that it would usually make the right call, especially if you gave it good awareness of what the other model capabilities were.  &quot;ESCALATE to opus if you need good vision awareness&quot;.<p>When Haiku 5.5 came out though, for my tasks, the cost differences disappeared almost immediately. Haiku was good enough &#x2F; fast enough for so many things that introducing a decider layer didn&#x27;t offer huge wins. Jev&#x27;s &quot;millisecond&quot; level performance was nice but would get dwarfed by other latencies in my chain ( web browsing ), that it didn&#x27;t make a measurable difference in my tasks.",
			replies: [
				{
					text: "This made me think... Is anyone using small models to generate candidates and let a more expensive model pick one? I.e. genetic programming on neural networks? Perhaps a decision model could be used for the picking?",
				},
			],
		},
		{
			text: 'Memdoor author here which is a coding agent that run Jev inside. I believe this is becoming mainstream in any coding agent for routing calls and reduce input sizes. First candidates are edit tools for reading file or jgrep for greping large files folder etc.. The Token saving is mostly on the read side.<p>If we compare coding agents with Jev on vs off we get those numbers (metered with Memdoor):\n- read-heavy tasks (coding questions , logs tail etc..): -63% to -65% input tokens, 40-45% fewer model calls, on GLM 5.3 half the wall time. Reproduced a month apart on two models (DeepSeek V4.1 Flash, GLM 5.3).\n- a file edit: -23%<p>Two things match the post. Calibration is what makes it safe: I apply a decision at confidence &gt;= 0.75 and fail below this threshold or on timeout or on an unknown tool family. The dollar saving scales with the price of the model being saved: on a $0.04&#x2F;M model Jev costs what it saves so on a $0.38&#x2F;M model it&#x27;s negligible but on Claude model for example it can be outstanding.<p>Where it did not help: giving Jev more context about the repo. I found same thing  as the post.<p>If you are interested i have put figures here : <a href="https:&#x2F;&#x2F;github.com&#x2F;guregodevo&#x2F;memdoor&#x2F;blob&#x2F;main&#x2F;docs&#x2F;features&#x2F;DECIDE.md" rel="nofollow">https:&#x2F;&#x2F;github.com&#x2F;guregodevo&#x2F;memdoor&#x2F;blob&#x2F;main&#x2F;docs&#x2F;feature...</a>',
			replies: [{ text: "My guy you sound like a bot, stop it." }],
		},
	],
});

const usFaaSays = createFrom({
	title:
		"US FAA says it will phase out floppy disks from air traffic control by 2028",
	url: "https://www.reuters.com/world/us/us-faa-says-it-will-phase-out-floppy-disks-air-traffic-control-by-2028-2026-11-05/",
	comments: [
		{
			text: "I worked on modernization in the FAA specifically around digitizing NOTAMs.<p>I would urge you not to consider this modernization from the perspective you may be familiar, as someone who may work on the bleeding edge and sometimes sees a lack of caution from engineers pushing for change.<p>The FAAs safety risk management is built around a rigorous process, but that is also a massive slowdown to reasonable progress.<p>One of the eng I worked with was 80+ years old and just didnt want to retire. He did not understand modern systems at all and the risks we were looking at were not (imo) realistically balanced.<p>I get the idea that the current administration is pushing safety to the side, but there is another risk where safety becomes a blocker to reasonable change.<p>When I left that work (more than 15 years ago) it was clearly a blocker.",
			replies: [
				{
					text: "This isn&#x27;t like COBOL. Floppy disc were never reliable. They should&#x27;ve been phased out a long time ago<p>Magnetic degradation, wear from read&#x2F;write heads, and environmental sensitivity mean disks have a natural expiration date and it&#x27;s not long. And they are also easy to corrupt from all kinds of magnetic sources around us.<p>I get other stuff, even DOS like system. Safety critical software&#x2F;hardware that was battle tested makes sense. Not floppy. Sometime it&#x27;s just bureaucracy.",
				},
				{
					text: "&gt;The FAAs safety risk management is built around a rigorous process, but that is also a massive slowdown to reasonable progress.<p>If this is the case, why was an airport knocked offline due to a cut fiber optic? A safety focused system would have a backup system say satellite or mobile 4G&#x2F;5G. But they didn&#x27;t have such.<p>This isn&#x27;t about safety. Its about bureaucracy wrapped up as safety.",
				},
			],
		},
		{
			text: "&gt;  $12.5 billion to fix the aging US air traffic control system and Transportation Secretary Sean Duffy  wants another $30 billion for additional upgrades as the FAA deals with numerous technology issues.<p>Why does it cost this much? wouldn&#x27;t any modern consumer grade computer be able to handle these tasks?",
			replies: [
				{
					text: "Using numbers I think sound big and ridiculous, I don’t see how you spend more than $1m&#x2F;per airport x ~500 commercial airports for compute and work stations, maybe another, $2m per airport for cable runs, radars and radios, and the like, and maybe ~$1b on software development (it’s the government) that’s $2.5b rounded up $3b I can’t fathom $42.5b",
				},
				{
					text: "And when the modern consumer grade computer fails in the middle of a busy shift?",
				},
			],
		},
		{
			text: "More information needed. Was this a sneakernet? No one thought of replacing with a floppy emulator and SD cards? All of the data can fit into 1.44MB?<p>If the last one is true, devs take note. If FAA can rely on slow, small storage for safety critical applications, you probably can reduce the resource requirements for your app and improve your customers’ experience and extend the life of their hardware.",
			replies: [
				{
					text: "&gt; devs take note<p>There’s been an incredible expansion of computer hardware and networking in every dimension since the heyday of the floppy.  And the floppy itself was a huge step up from technology of even a few years prior.<p>Your comment could have been made in any year since 1950, and it would have been both correct and irrelevant outside the areas most resistant to hardware upgrades.  FAA is conservative, and should be, but the rest of us have supercomputers in our pockets.<p>Have software developers abused the hardware capabilities they have been granted? Of course they have.  I’d love to see some care put into that.  But beyond the basics, hand-twiddled hyperoptimizations are now an exercise for craftspeople. Or…AI?",
				},
				{
					text: 'According to this article, it&#x27;s <i>far</i> worse than that: eight inch floppy disks! Capacity might be as much as 1.2MB per disk, but probably less. <a href="https:&#x2F;&#x2F;simpleflying.com&#x2F;americas-atc-floppy-disks-12-billion-fix&#x2F;" rel="nofollow">https:&#x2F;&#x2F;simpleflying.com&#x2F;americas-atc-floppy-disks-12-billio...</a>',
				},
			],
		},
		{
			text: "Anyone who&#x27;s worked around systems in that category knows that the fact that they&#x27;re replacing floppies is more scary than the fact that they&#x27;re still using floppies.<p>Yes, the system is old and warty, but we know it. It&#x27;s old Jim the warthog.",
			replies: [
				{
					text: "I thought humanity had stopped manufacturing floppy disks.<p>But yes, the dread of the inevitable bug filled replacement for Jim the Warthog is very real.",
				},
			],
		},
	],
});

export const topStories: HnThread[] = [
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
	createFrom({
		title: "RealPage rent-pricing case wraps with nearly $360M to renters",
		url: "https://www.multifamilydive.com/news/realpage-rent-pricing-case-360m-renters/873553/",
		comments: [
			{
				text: "“None of the companies admitted fault or liability. They did, however, agree to stop providing Realpage with their nonpublic data for use as an input in Realpage’s revenue management system’s price recommendations, and to stop using Realpage’s RMS in ways that use competitors’ non-public data to inform pricing recommendations”.<p>Okay but Realpage has a decade of real pricing data that it can use to continue informing these rental companies and outside of them having extremely hard boundaries in their service this is just going to happen again.<p>This doesn’t do a whole lot to address the actual issue, and these companies aren’t going to stop colluding over a wrist slap like this.",
				replies: [
					{
						text: "What about when market prices are public? Is knowing the market prices collusion?",
					},
					{
						text: "Is there an actual issue? I&#x27;ve seen compelling arguments that places that banned the practice of algorithmic rent setting did not see any appreciable drop in rents. I&#x27;m almost convinced the problem is entirely supply side.",
					},
				],
			},
			{
				text: "We need a public rental registry of rental prices that anybody can browse, analyze, etc. The information disparity is a problem.<p>However, that&#x27;s not a systematic method for lower prices. It just prevents individual cases of price gouging.",
				replies: [
					{
						text: 'Is this not almost exactly what you get on apartments.com or zillow.com by just looking at the listed prices in an area?<p>I think you might have the problem backwards. Realpage was about buyer collusion, and that wouldn&#x27;t look any different from the prices naturally just rising in a market with more demand&#x2F;less supply because even sellers who aren&#x27;t colluding would still raise their prices if they saw that that was the going rate in the area.<p>When there are multiple competing factors all influencing price simultaneously it&#x27;s very hard to accurately determine how much any particular factor contributed, or what the &quot;actual price&quot; would have been without them.<p>This is actually essentially the problem that justifies markets as an efficient way to arrive at fair prices - it&#x27;s computationally too expensive to calculate the precise supply&#x2F;demand ratios at any given moment, and demand can change much faster than supply can adjust (and nobody could ever really know how elastic demand is for things like local housing markets anyway).<p>So sellers want to respond to changes in demand by raising prices, because the business model of housing rentals is matching short term demand&#x2F;pricing&#x2F;risk to long term costs&#x2F;costs&#x2F;risk. But every buyer has their own demand preferences and every supplier has a different product with different fixed costs, and everybody knows their own demand preference and ability to provide supply, so the aggregate price a market settles at &quot;collapses&quot; all that information without explicit coordination: <a href="https:&#x2F;&#x2F;en.wikipedia.org&#x2F;wiki&#x2F;Economic_calculation_problem" rel="nofollow">https:&#x2F;&#x2F;en.wikipedia.org&#x2F;wiki&#x2F;Economic_calculation_problem</a><p>If there truly is an increase in demand, as a buyer you probably do want rents to increase, because otherwise you get shortages like in Berlin where there is nothing to rent. So that&#x27;s why coordinating to withold inventory with other sellers is bad, it creates a shortage anyway and only a small number of participants need to do it to move the entire market',
					},
					{
						text: "How it works in Victoria, Australia is for renewing an existing lease is you must provide examples of comparable rentals in the area at or above the price you are proposing. And the tenant can dispute with their own comparable if they believe the price is wrong. New listings can be listed at any price.<p>There is enough turnover with new listings to find the market rate while preventing existing tenants from being screwed over by unreasonable prices.<p>Australia also almost entirely works off rentals owned by individuals who own 1-3 properties rather than corporate owners so no one landlord has any sway over the market.",
					},
				],
			},
			{
				text: "What about a law that bans house ownership and rentals unless you are a physical person and not a company? What would be the cons of such a thing?",
				replies: [
					{
						text: "The fact that the number of houses owned by large corporations is so low as to be insignificant shows that it’s basically 0% of the cause. (I’m assuming you’re not against a landlord who owns a small number of properties forming an LLC, but mean companies that rent lots of properties.)<p>It is a supply issue caused by local building codes and zoning. Full stop. Everything else is just pretending to do something about the problem, and corporations are just scapegoats.",
					},
					{
						text: "You have over-simplified &quot;ownership&quot; into a thing that doesn&#x27;t exist. Most Americans &quot;own&quot; their house in a complicated relationship between themselves, individually or jointly or as a family trust, and one of several monstrous global financial firms, each of which holds part of the interest.",
					},
				],
			},
			{
				text: "_thats it_ ???",
				replies: [
					{
						text: "I filed my claim, and based on their calculator this might be the most serious check from a class action (assuming I get the full amount). For me its ~1.5k between 3 named landlords.",
					},
				],
			},
		],
	}),
	createFrom({
		title: "The Components of Agent Memory",
		url: "https://www.anthropic.com/research/components-of-agent-memory",
		comments: [
			{
				text: "I&#x27;ve found models to be terrible at creating useful memories, or doing anything incremental over time.<p>I am interested in if it&#x27;s a fundamental limitation, ie models that have gaps that need to be corrected are going to be bad at recognizing those gaps, and leaving instructions to fix them. Or if models just aren&#x27;t trained on this<p>It seems akin to my experience with coding agents, where models are good at implementation but not great at abstraction",
				replies: [
					{
						text: "The way we store memories is to adjust the weights in our brain (as far as we know). The way models store memories seems to be to write them down on a scratchpad someplace (details vary, but roughly this is what they&#x27;re doing).<p>The article explicitly excludes this from consideration early on though:<p><i>By “agent memory,” we mean knowledge that Claude gains from experience...saved as context it can read later. It excludes other ways models can learn or manage context, such as changes to their weights</i><p>Those seem fundamentally different processes, and adjusting weights does seem a much better idea after all, but then in that world everyone has a different AI and how do you apply updates? For a company like Anthropic this is of course a big problem and that is probably why they don&#x27;t like that route. Could we store weight deltas or something similar and reapply them over a different model?",
					},
				],
			},
			{
				text: "Is there any research or frontier labs experimenting with designing these systems outside of the human program context?<p>I wonder if we are so advanced as we think that these constructs (dreaming), are the right ones for improving intelligence in a program that does not need to be modelled after us or constrained by what evolution gave us.",
			},
			{
				text: "So far I&#x27;ve turned off automatic memory creation in every harness I&#x27;ve used. Claude Code sometimes creates some anyway, and I probably delete 95% of them. The memories it creates are almost always relevant only to the specific task that it is currently working on. If it&#x27;s a task I&#x27;ll need to do again, then yeah, maybe that&#x27;s useful. But that isn&#x27;t the case most of the time, so I delete them to avoid cluttering context.<p>So the main improvement to memories I&#x27;d like to see is better judgment on which ones to create.<p>The parts about &quot;dreaming&quot; make me think of how agent transcripts contain a ton of information, which I think is currently under-utilized. I&#x27;ll repeat advice I&#x27;ve seen here a few times: ingest your own transcripts into duckdb (claude code will build that pipeline in about 10 minutes) and do some data analysis on them. Some ideas if you don&#x27;t know where to start: look at tool call failures to see if you can prevent common ones, check out if you have large cache misses and what causes them, look at various efficiency metrics over time (tokens per $, lines of code per tokens, etc.) with main thread vs sub-agents, etc. I started with this sort of things, and ended up following some threads to interesting insights. For example, I found indications that I tended to make Opus 5.5 &#x2F; Sol 6.1 divide their work into units that were too small. They have the capacity to work on more stuff at once than older models, and I wasn&#x27;t really taking advantage of that.",
				replies: [
					{
						text: "I give the same advice constantly. Turning off memory has been one of the best ways I&#x27;ve found to reduce &quot;WTF per minute&quot; when using agents.",
					},
					{
						text: "I&#x27;ve also disabled memory in Claude for finding it more annoying than helpful.<p>However, I have it on for ChatGPT (use it mostly for on the go queries via mobile) and their memory experience is significantly better. I haven&#x27;t enabled Claude&#x27;s memory in a long time so things may have changed though.",
					},
				],
			},
			{
				text: 'Interesting article to read but by defining memory as a prediction about future needs they are side stepping the real problem that these models cannot learn continuously i.e. update their weights. Opus 5.5s real memory , experience and knowledge is set in stone no amount of markdown tricks will change that.<p>This is a better research direction I feel<p><a href="https:&#x2F;&#x2F;research.google&#x2F;blog&#x2F;the-sleep-framework-a-new-way-for-llms-to-retain-knowledge-in-continual-learning&#x2F;" rel="nofollow">https:&#x2F;&#x2F;research.google&#x2F;blog&#x2F;the-sleep-framework-a-new-way-f...</a>',
				replies: [
					{
						text: 'I think the end state of any productive LLM includes both:\n- a real-time knowledge&#x2F;context graph that keeps track of state\n- continuously updating weights<p>Long term I think it&#x27;s probably more interesting to explore continuously updating weights. But (and this may be yet another opinion that falls victim to the bitter lesson) even if it&#x27;s _theoretically_ possible to encode everything in weights alone, I&#x27;m not sure it&#x27;s not the most optimal. Today it&#x27;s too expensive &amp; finnicky to get better on your own tasks without overfitting (ie [0])<p>Practically (like next few months) getting the right instructions &amp; context would be a huge improvement in capabilities.<p>[0] <a href="https:&#x2F;&#x2F;thinkingmachines.ai&#x2F;blog&#x2F;on-policy-distillation&#x2F;#training-on-new-knowledge-degrades-learned-behavior" rel="nofollow">https:&#x2F;&#x2F;thinkingmachines.ai&#x2F;blog&#x2F;on-policy-distillation&#x2F;#tra...</a>',
					},
					{
						text: "Continuously updating weights will never be viable for a company like anthropic that&#x27;s providing cloud inference.<p>So if you&#x27;re hoping for that you should probably just look at the models that can be ran locally... And then you prolly realize that that&#x27;s still several years into the future.",
					},
				],
			},
		],
	}),
	createFrom({
		title: "Firecracker VM Escape: PwnEscape Part 2",
		url: "https://pwn.ai/blog/firecracker-escape",
		comments: [
			{
				text: "I really wish they would have expanded on this paragraph in their article further:<p>&gt; The configuration used here had no jailer. Firecracker&#x27;s production containment includes dropping privileges and restricting the process through namespaces and seccomp. A deployment using those controls requires a separate assessment of the privileges and resources available after compromising its VMM.<p>If I&#x27;m understanding all of this correctly, a properly jailed and configured firecracker instance would greatly reduce the blast radius of this escape, and I feel as though it would have been good for them to explain what jailing and dropping privileges would do to help. I&#x27;d hope most production firecracker deployments would be doing this already.<p>Not saying that this is any less severe and the root issue is not specific to Firecracker, but to a flaw in the kernel&#x27;s network code -- they just used an insecure firecracker configuration to demonstrate it. However, I feel like some are taking this as a flaw with firecracker when its not. This is an issue in the kernel networking stack.",
				replies: [
					{
						text: "That&#x27;s a good catch. Yes, since they&#x27;ve only proven this up to the jailer boundary, you&#x27;d need a second and relatively powerful LPE vulnerability to get real host control out of this.",
					},
					{
						text: "&gt; This is an issue in the kernel networking stack.<p>Exactly, its not a firecracker issue. Using firecracker without a jailer is like setting your password to &quot;password&quot;.",
					},
				],
			},
			{
				text: 'I am more convinced by the day that the Nova Microhypervisor approach is correct.<p>Do virtualization with a tiny formally verified microkernel and have complex kernels like Linux run underneath instead of letting a huge, complex, and brittle linux kernel and vm ecosystem control the hypervisor layer.<p><a href="https:&#x2F;&#x2F;hypervisor.org&#x2F;" rel="nofollow">https:&#x2F;&#x2F;hypervisor.org&#x2F;</a>',
				replies: [
					{
						text: "How is this different from Xen? It&#x27;s the same approach as Xen or Hyper-V where the hypervisor is its own component, then you boot into a virtualized Dom0 or Root Partition (in Xen and Hyper-V terminology respectively) that can manage the hypervisor underneath it.<p>This is different from KVM where your hypervisor runs in your Dom0&#x2F;Root Partition.",
					},
					{
						text: "I don&#x27;t know much of anything about Nova but since the late 1990s this has also been the pitch for L4; there are several mature L4&#x27;s.",
					},
				],
			},
			{
				text: 'I have a demo service that entirely relies on Firecracker VMs: ClickBench playground, <a href="https:&#x2F;&#x2F;benchmark.clickhouse.com&#x2F;playground&#x2F;" rel="nofollow">https:&#x2F;&#x2F;benchmark.clickhouse.com&#x2F;playground&#x2F;</a><p>It hosts hundreds of database engines - many of them have vulnerabilities, and some of them, like Pandas, are basically open RCEs regardless.<p>We can PoC the Firecracker VM Escape on that service.',
				replies: [
					{
						text: "<p><pre><code>  &gt; &quot;run SQL against 110+ databases&quot;\n</code></pre>\nThis is one of the most useful web tools I&#x27;ve ever seen.<p>I work on connectors for datasources (mostly DB&#x27;s. Being able to quickly test things like sorting behavior and how the same function can be emulated across DB&#x27;s would have made my life so much easier.",
					},
					{
						text: "&gt; We can PoC the Firecracker VM Escape on that service.<p>Does this mean you ran the exploit on your service and confirmed it worked? If so, why would you be advertising this, lol. Unless you&#x27;ve already patched?",
					},
				],
			},
			{
				text: "This is not a new vulnerability, it&#x27;s just a description of how to exploit the PwnEscape vulnerability in practice on firecracker VMs (disclosed multiple weeks ago and discussed in some less upvoted posts on HN)",
				replies: [
					{
						text: "&gt; already discussed at length on HN<p>Couldn&#x27;t find it. Care to provide link.",
					},
				],
			},
		],
	}),
	createFrom({
		title: "PostgreSQL Internals [pdf] (2023)",
		url: "https://edu.postgrespro.com/postgresql_internals-14_en.pdf",
		comments: [
			{
				text: "It looks good but it&#x27;s from 2023 (postgres 14). Does anyone have anything from after 2025?",
				replies: [
					{
						text: 'I think this is the most up to date.<p><a href="https:&#x2F;&#x2F;www.interdb.jp&#x2F;pg&#x2F;" rel="nofollow">https:&#x2F;&#x2F;www.interdb.jp&#x2F;pg&#x2F;</a><p>Different author but also very interesting.',
					},
					{
						text: 'They keep publishing Russian version of this book, with the latest covering PostgreSQL 18: <a href="https:&#x2F;&#x2F;edu.postgrespro.ru&#x2F;postgresql_internals-18.pdf" rel="nofollow">https:&#x2F;&#x2F;edu.postgrespro.ru&#x2F;postgresql_internals-18.pdf</a><p>AI should do a decent job translating it to English.',
					},
				],
			},
			{ text: "Awesome." },
		],
	}),
	createFrom({
		title:
			"A barbarian tribe's mythic origin story is true, ancient DNA reveals",
		url: "https://www.science.org/content/article/barbarian-tribe-s-mythic-origin-story-true-ancient-dna-reveals",
		comments: [
			{
				text: 'This reminds me of Herodotus [0].<p>For those that don&#x27;t know about him:<p>- he was an ancient historian<p>- he made a lot of &quot;wild claims&quot; e.g. there was a tribe that made clothes out of human skin<p>- historians assumed these were myths or exaggerated<p>- recent research has shown that many of his wild claims were true (even the one above) [1]<p>0 - <a href="https:&#x2F;&#x2F;en.wikipedia.org&#x2F;wiki&#x2F;Herodotus" rel="nofollow">https:&#x2F;&#x2F;en.wikipedia.org&#x2F;wiki&#x2F;Herodotus</a><p>1 - <a href="https:&#x2F;&#x2F;www.livescience.com&#x2F;archaeology&#x2F;ancient-scythians-used-human-skin-for-leather-confirming-herodotus-grisly-claim" rel="nofollow">https:&#x2F;&#x2F;www.livescience.com&#x2F;archaeology&#x2F;ancient-scythians-us...</a>',
			},
			{
				text: "Why did people doubt this? It doesn’t sound so ridiculous that a Germanic-speaking people would come from Scandinavia, which has a island called Gothland, a province East Gothland and West Gothland, a city called Gothenburg and people called Geats (probably related to Goths).",
				replies: [
					{
						text: "The article says why.  The fall of the Roman empire being increasingly attributed to the migration of foreigners is both topical and problematic to certain ideologies",
					},
					{
						text: "The article explains<p>&gt; The findings challenge decades of scholarship that played down the importance of migration and emphasized the spread of language and culture between settled populations.“<p>&gt; “What the genotyping is showing is what the ancient sources report, and what late–20th century historiography has been working very hard to deny,” says Yale University historian Noel Lenski, who was not involved in the work. “We have to … admit the sources knew more than we thought they did.”<p>If I&#x27;m reading that right they are implying academics were pushing the idea of cultural exchange being the most valuable thing, a vague menagerie of local and foreign cultures coming together, rather than a specific set of people arriving from a far off land to dominant an existing empire and influencing the entire region in the process.",
					},
				],
			},
			{
				text: "Not contributing anything intellectually, but this article is a lot of fun to read when one mentally envisions the modern style, looks and meaning of the word Goths.<p>&gt; In 251 C.E., Roman Emperor Decius, his son, and most of his army were killed fighting Goths in what is today Romania, in one of the empire’s greatest defeats.<p>Envision the black Eyeliner",
				replies: [
					{
						text: '<a href="https:&#x2F;&#x2F;www.reddit.com&#x2F;r&#x2F;spqrposting&#x2F;comments&#x2F;1lhqmlp&#x2F;rome_in_410&#x2F;" rel="nofollow">https:&#x2F;&#x2F;www.reddit.com&#x2F;r&#x2F;spqrposting&#x2F;comments&#x2F;1lhqmlp&#x2F;rome_i...</a>',
					},
					{ text: "Sarcasm and irony were their greatest weapons" },
				],
			},
			{
				text: "Swedish Gotlander&#x27;s have been referring to this mythic origin story for centuries. I believe Gustavus Adophus referenced this history to justify blatant Swedish militarism in the 17th century.",
			},
		],
	}),
];

export const newStories: HnThread[] = [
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

export const bestStories: HnThread[] = [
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
