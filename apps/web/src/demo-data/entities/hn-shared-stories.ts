import { createFrom } from "./hn-thread";

export const needForSpeed = createFrom({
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

export const googleDescribedIts = createFrom({
	title:
		"Google Described Its Agent Sandbox. I Built One with Firecracker and Measured It",
	url: "https://antonau.tech/posts/2026/11/agents-microvm-firecracker/",
});

export const libghostty10 = createFrom({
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

export const everyMacComes = createFrom({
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

export const teslaToWind = createFrom({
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

export const aJevThat = createFrom({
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

export const usFaaSays = createFrom({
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
