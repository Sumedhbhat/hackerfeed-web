import { createFrom, type HnThread } from "./hn-thread";

export const topStoriesSecond = (): HnThread[] => [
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
