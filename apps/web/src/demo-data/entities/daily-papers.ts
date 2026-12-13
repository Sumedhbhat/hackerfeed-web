import {
	type HuggingFaceDailyPaper,
	type HuggingFacePaperAuthor,
	type HuggingFacePaperKeyword,
	normalizeKeyword,
} from "@hackerfeed/entity-state/papers/huggingface";
import { isoAt } from "../defaults";

type Paper = HuggingFaceDailyPaper["paper"];

export type PaperFields = Pick<Paper, "arxivId" | "title" | "summary"> &
	Partial<
		Pick<Paper, "aiSummary" | "projectPage" | "githubRepo" | "organization">
	> & {
		/** Visible author names, in order. */
		authors?: string[];
		keywords?: string[];
	};

export const demoPaper: HuggingFaceDailyPaper = {
	rank: 1,
	entryPublishedAt: isoAt("00:00:00"),
	isAuthorParticipating: false,
	paper: {
		arxivId: "2611.00001",
		title: "A paper worth reading",
		summary: "What the paper found.",
		aiSummary: null,
		aiSummaryModel: null,
		paperPublishedAt: isoAt("00:00:00"),
		upvotes: 10,
		discussionId: "demo-discussion",
		projectPage: null,
		githubRepo: null,
		thumbnailUrl: null,
		withdrawnAt: null,
		organization: null,
		authors: [],
		keywords: [],
	},
};

/** Names that slug alike ("Wei Wang", "Wei-Wang") get numbered ids. */
const authorIds = new Map<string, string>();

const hfAuthorId = (name: string) => {
	const known = authorIds.get(name);
	if (known) return known;
	const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
	const taken = new Set(authorIds.values());
	let id = slug;
	for (let n = 2; taken.has(id); n++) id = `${slug}-${n}`;
	authorIds.set(name, id);
	return id;
};

const author = (name: string, index: number): HuggingFacePaperAuthor => ({
	hfAuthorId: hfAuthorId(name),
	name,
	hidden: false,
	status: null,
	statusLastChangedAt: null,
	hfUserId: null,
	hfUsername: null,
	hfFullname: null,
	avatarUrl: null,
	position: index + 1,
});

const keyword = (
	keywordOriginal: string,
	index: number,
): HuggingFacePaperKeyword => ({
	keywordOriginal,
	keywordNormalized: normalizeKeyword(keywordOriginal),
	position: index + 1,
});

export const createFrom = ({
	authors = [],
	keywords = [],
	...fields
}: PaperFields): HuggingFaceDailyPaper => ({
	...demoPaper,
	paper: {
		...demoPaper.paper,
		...fields,
		discussionId: `demo-discussion-${fields.arxivId}`,
		authors: authors.map(author),
		keywords: keywords.map(keyword),
	},
});

// Real Hugging Face papers, in the day's ranking order.
export const dailyPapers: HuggingFaceDailyPaper[] = [
	createFrom({
		arxivId: "2611.08449",
		title:
			"VFlash: Fast, Accurate Visual Planning via Flash Primitive Decoding",
		summary:
			"Models for physical AI tasks, such as robotics and autonomous driving, need not reason solely in language. They can use visual plans--points, bounding boxes, and trajectories--to represent spatial goals and anticipate motion. However, autoregressive vision-language models generate these plans one coordinate token at a time, making richer predictions increasingly costly. We introduce VFlash, a method for fast, accurate visual planning through Flash Primitive Decoding. VFlash exploits the known structure of visual primitives to predict their coordinates jointly, using a lightweight drafter that generates an entire primitive in one forward pass. The layout adapts to the primitive's type, dimensionality, and length, supporting compact boxes and long, variable-length trajectories. Crucially, spatial accuracy need not require reproducing an autoregressive model's exact token sequence. VFlash therefore trains on annotated primitives and directly accepts structurally valid predictions without target-token agreement. Across the evaluated 2D and 3D robot trajectory tasks, VFlash consistently reduces prediction errors relative to autoregressive decoding. Preliminary single-rollout measurements indicate approximately 25x faster generation for 3D point motion forecasting. A world action model conditioned on VFlash plans achieves 70.2% average success across four MolmoSpaces task suites, compared with 62.6% for the baseline.",
		projectPage: "https://research.nvidia.com/labs/lpr/vflash/",
		organization: {
			hfOrganizationId: "60262b67268c201cdc8b7d43",
			name: "nvidia",
			fullname: "NVIDIA",
		},
		authors: [
			"Yu-Cheng Chou",
			"Shihao Wang",
			"Jin Huang",
			"Chi-Pin Huang",
			"Chiao-An Yang",
			"Xianzhe Fan",
			"Jing Wang",
			"Zhiqi Li",
			"Yuanguo Kuang",
			"Ruijie Zheng",
			"Johan Bjorck",
			"Sifei Liu",
			"Hang Su",
			"Abhishek Badki",
			"Lei Zhang",
			"Alan Yuille",
			"Linxi &#34;Jim&#39;&#39; Fan",
			"Jan Kautz",
			"Zhiding Yu",
		],
	}),
	createFrom({
		arxivId: "2611.08373",
		title:
			"SLA: Scaling Spatial-Language-Action Model via Continual Pre-training",
		summary:
			"Reliable robotic manipulation requires both semantic understanding and precise control in three-dimensional space. However, vision-language-action (VLA) foundations largely inherit visual representations from 2D vision-language pre-training, while spatial supervision is often introduced only during task-specific adaptation. Developing spatial understanding as a transferable foundation-model capability therefore calls for learning from broader robot experience. We present SLA, a Spatial-Language-Action Model that scales implicit spatial alignment to continual pre-training and maintains it during downstream post-training. Initialized from a pretrained pi05 policy, SLA jointly optimizes action prediction and alignment between intermediate visual embeddings and spatial representations from a frozen 3D perception model. We curate and unify heterogeneous robot datasets to support spatial learning across diverse embodiments, tasks, and scenes. To accommodate this diversity, we introduce feature-dependent gates that adaptively aggregate visual embeddings from multiple VLA layers for spatial supervision. The teacher further exploits partially available depth and camera calibration alongside RGB observations, enabling effective use of heterogeneous geometric annotations. Probabilistic state dropout encourages reliance on visual cues and mitigates overfitting to demonstration trajectories. All auxiliary components are used only during training, allowing direct reuse of pretrained VLA weights and preserving the original inference architecture.",
		aiSummary:
			"SLA is a spatial-language-action model that continually pre-trains and post-trains a pretrained VLA policy with spatial alignment to a frozen 3D perception model, using feature-dependent gates and probabilistic state dropout to improve spatial understanding across diverse robot data while preserving inference architecture.",
		projectPage: "https://embodiedsla.github.io/",
		organization: {
			hfOrganizationId: "65ad19cac14c3cf579ad9b68",
			name: "HKUSTGZ",
			fullname: "HKUSTGZ",
		},
		authors: [
			"Fuhao Li",
			"Wenxuan Song",
			"Qizhou Huang",
			"Ziyang Zhou",
			"Jingbo Wang",
			"Junwu E",
			"Pengwei Wang",
			"Yan Wang",
			"Shunbo Zhou",
			"Haoang Li",
		],
		keywords: [
			"vision-language-action (VLA) foundations",
			"2D vision-language pre-training",
			"Spatial-Language-Action Model",
			"implicit spatial alignment",
			"continual pre-training",
			"downstream post-training",
			"pretrained pi05 policy",
			"action prediction",
			"intermediate visual embeddings",
			"spatial representations",
			"frozen 3D perception model",
			"feature-dependent gates",
			"multiple VLA layers",
			"spatial supervision",
			"probabilistic state dropout",
			"demonstration trajectories",
			"pretrained VLA weights",
			"inference architecture",
		],
	}),
	createFrom({
		arxivId: "2611.04277",
		title:
			"Harness-S: Learning from Sibling Harnesses for Generalizable Agent Training",
		summary:
			"Harness evolution from a common base exhibits Locality, Complementarity, and Nonstationarity: variants repair different failures, and their utility changes as the policy learns. Rather than seeking a universally superior harness, we introduce Harness-S to selectively rescue failures of a base execution system through sibling harnesses and transfer the resulting capabilities into a single policy that remains effective under the original harness. Directional Harness Evolution develops specialized sibling harnesses along distinct repair directions, forming a reusable Sibling Harness Pool that remains fixed during policy training. Complementary Harness Rescue Training invokes this pool only when all initial attempts under the base harness fail. The same policy generates fresh rollouts under selected auxiliary harnesses, and these trajectories replace the failed group for reinforcement learning. An Adaptive Harness Router selects the Top-k variants using Harness Behavior Profiles and voting across multiple LLMs. Policy-aware profile re-anchoring refreshes this evidence as the policy learns. Across AppWorld, SWE-Gym, and DBBench, the trained policy substantially outperforms policy-only training when returned to the original base harness. Behavioral analyses and held-out cases support the transfer of harness-elicited behaviors into the policy itself. Reusing the router for Rank-1 inference provides additional gains at the same executor rollout count.",
		aiSummary:
			"A selective harness-rescue training method uses specialized sibling harnesses to replace failed reinforcement learning rollouts and transfer their benefits into a single policy that performs better under the original base harness.",
		githubRepo: "https://github.com/DeepExperience/Harness-S",
		organization: {
			hfOrganizationId: "670dc5ba9fbc880b347455d8",
			name: "SJUT1",
			fullname: "Shanghai JiaoTong University",
		},
		authors: [
			"Kangning Zhang",
			"Wenxiang Jiao",
			"Bowen Fang",
			"Shuai Shao",
			"Jiachen Zhu",
			"Rong Shan",
			"Shijian Wang",
			"Hao Wang",
			"Yuan Lu",
			"Weiwen Liu",
			"Weinan Zhang",
		],
		keywords: [
			"reinforcement learning",
			"policy training",
			"rollouts",
			"trajectories",
			"LLMs",
			"Adaptive Harness Router",
			"Top-k variants",
			"Harness Behavior Profiles",
			"Policy-aware profile re-anchoring",
			"Rank-1 inference",
			"Sibling Harness Pool",
			"Complementary Harness Rescue Training",
			"Directional Harness Evolution",
			"Harness-S",
			"sibling harnesses",
			"base harness",
			"auxiliary harnesses",
		],
	}),
	createFrom({
		arxivId: "2611.00883",
		title:
			"Random Is Almost Enough? Stable and Low-Cost Benchmark Compression via BestRand",
		summary:
			"Benchmark compression reduces the often prohibitive time and cost of model evaluation by evaluating models on a small benchmark subset that closely matches full-benchmark results. To quantify estimation error, we derive an accurate analytical approximation to the error distribution when estimating full-benchmark scores from a subset, showing that most subsets yield small errors, while a few produce much larger errors, resulting in a long-tailed distribution. This means random sampling alone can achieve surprisingly strong performance with high probability, but remains unstable due to rare large errors. We further show that this instability is inherent to modern foundation models and persists even as more models are evaluated. Based on these findings, we introduce BestRand, a stable and low-cost benchmark compression method that preserves the efficiency of random sampling while substantially reducing its high-error tail. We validate BestRand on 70+ text, multimodal, and agent benchmarks, and further extend it to VLA evaluation. Compared with competitive methods, BestRand reduces high-error risk by 50.2% and estimation error by 16.4% on average, while requiring only 51.3% of the construction cost. It further reduces OOD estimation error by 21.8% on average across score-range, model-family, and temporal shifts. Together, our theory provides practical guidance for understanding and predicting the accuracy and reliability of benchmark compression, while BestRand enables stable and accurate compression at low cost. The code and data are publicly available onhttps://github.com/George-Ling3/BestRand.",
		githubRepo: "https://github.com/George-Ling3/BestRand",
		organization: {
			hfOrganizationId: "691d9a1012cc4d473e1c862f",
			name: "CarnegieMellonU",
			fullname: "Carnegie Mellon University",
		},
		authors: [
			"George Ling",
			"Shanshan Zhong",
			"Lijin Yang",
			"Hao Yang",
			"Nanxiang Li",
			"Zhongzhan Huang",
		],
	}),
	createFrom({
		arxivId: "2611.07392",
		title:
			"WeLM-Image: A Unified Image Generation Model towards Visual Intelligence",
		summary:
			"We present WeLM-Image, a unified image foundation model that integrates multimodal understanding into text-to-image generation, instruction-guided editing, and multi-reference synthesis. Designed for single-GPU deployment in WeChat's large-scale consumer applications, the model processes text, reference images, and target latents as one interleaved sequence. A Mixture-of-Transformers (MoT) backbone combines shared attention with independent understanding and generation parameters to limit optimization interference. Equipping each path with Mixture-of-Experts (MoE) modules provides sparse capacity, with 31.7B stored parameters and approximately 5.4B generation parameters activated per target latent token. A generation-oriented data engine combines a knowledge-grounded visual vocabulary with large-scale visual clustering to balance semantic coverage and editing tasks, while training-time evaluation guides iterative data refinement. Bilingual annotations and verified editing supervision support progressive training up to native 1.5K resolution. We optimize generation and editing separately with rubric- and checklist-based rewards, then consolidate the specialized policies through noise-aware on-policy distillation. In the reported overall comparisons, the 1536-resolution model ranks first among the evaluated open-source models on PRISM-Bench, Qwen-Image-Bench, and UnicBench. MeanFlow-based few-step distillation yields WeLM-Image-Turbo, which generates a 1024times1024 image in 4.98\\,s on a single NVIDIA H20 GPU using eight guidance-free steps.",
		authors: [
			"Canmiao Fu",
			"Chen Li",
			"Guohui Zhang",
			"Hao Lu",
			"Hongyang Wei",
			"Huadong Wu",
			"Huaisong Zhang",
			"Hubery Yin",
			"Liyuan Cui",
			"Qixin Yan",
			"Tong Shao",
			"Xiaoqiang Zhou",
			"Xinhang Leng",
			"Ying Zhang",
			"Zhenhai Liu",
			"Zhipeng Huang",
		],
	}),
	createFrom({
		arxivId: "2611.06741",
		title:
			"TailSteer: Trajectory-Tail Steering for Drift-Resistant Multi-turn Image Editing",
		summary:
			"Strong single-turn editing performance does not guarantee reliable multi-turn interaction: as edited outputs are repeatedly reused, small unintended changes can accumulate into severe visual drift. This long-term drift is often mitigated through training on multi-turn data or cross-turn rollouts, potentially altering pretrained priors, or through specialized inference-time mechanisms that are difficult to scale to foundation models. We introduce TailSteer, a final-stage training framework that improves multi-turn robustness while retaining the generative and editing capabilities acquired through earlier training. TailSteer follows a simple principle: keep early denoising dynamics close to those of the base model and concentrate preservation corrections near the trajectory tail, where fine-grained deviations can be suppressed. These corrections are learned from the editor's own on-policy denoising rollouts, using unchanged source content as a preservation reference without requiring curated ground-truth editing pairs. Experiments across the FLUX, SenseNova, and Qwen families show that TailSteer substantially reduces cumulative drift over 15-20 editing turns while largely preserving base-model performance on extensive text-to-image and single-image editing benchmarks. These results demonstrate that long-horizon editing robustness can be unlocked in foundation models after TailSteer, rather than by relearning their existing capabilities.",
		aiSummary:
			"TailSteer, a final-stage training framework, reduces cumulative visual drift in multi-turn editing by keeping early denoising dynamics close to the base model and learning tail-focused preservation corrections from on-policy rollouts, preserving pretrained generative and editing abilities.",
		projectPage: "https://lyricccco.github.io/tailsteer/",
		githubRepo: "https://github.com/Lyricccco/tailsteer",
		organization: {
			hfOrganizationId: "6a5f15b1b77765ffe357acea",
			name: "MMLab-CUHK",
			fullname: "MMLab-CUHK",
		},
		authors: [
			"Ruikang Li",
			"Zixuan Chen",
			"Jiarui Wu",
			"Mingde Yao",
			"Yiyuan Zhang",
			"Yujin Wang",
			"Hanming Deng",
			"Lewei Lu",
			"Tianfan Xue",
		],
		keywords: [
			"multi-turn image editing",
			"visual drift",
			"cross-turn rollouts",
			"pretrained priors",
			"inference-time mechanisms",
			"foundation models",
			"final-stage training",
			"denoising dynamics",
			"trajectory tail",
			"on-policy denoising rollouts",
			"preservation reference",
			"ground-truth editing pairs",
			"cumulative drift",
			"text-to-image",
			"single-image editing",
			"long-horizon editing robustness",
			"FLUX",
			"SenseNova",
			"Qwen",
		],
	}),
	createFrom({
		arxivId: "2611.05376",
		title:
			"From Autonomous Agents to Cognitive Symbionts: Toward AI-Augmented Human Intelligence",
		summary:
			"For a decade, progress in artificial intelligence has been measured by how much a machine can do on its own. Large foundation models now write code and run multistep tasks, and personal agents act on a person's behalf. Yet people still forget what they once knew, miss what they are not looking at, fail to find the right words, and face hard choices without the benefit of their own history, because the machine that could help stands outside the situation. As AI moves into the physical world, attention has settled on one kind of intelligent individual, the embodied robot; we argue that the era of Physical AI holds a second kind of equal importance, the person augmented by AI. Alongside artificial general intelligence, which asks how intelligent a machine can be, stands AI-augmented human intelligence (AHI), which asks how much intelligence a machine can enable in a particular person. Realizing it calls for a new kind of system, a cognitive symbiont: a lifelong, embedded, real-time, private, low-friction, and proactive companion that senses what the person senses through external devices, keeps their context across years, models their situation and their mind, takes part in their thinking at the right moment, carries out everyday tasks with their context, and keeps learning the person as both change. We give the paradigm a conceptual core, the cognitive gap between what a person could bring to a situation and what they can hold in working memory, and organize its design space as a symbiosis loop of sensing, keeping, understanding, living alongside, acting for and thinking with the person, and growing, enclosed by a personal runtime and by trust. Because a symbiont changes what a person can do in front of others, it also raises risks of a new kind, from covert assistance in examinations to pressure on everyone to adopt it, and we treat their governance as part of the paradigm.",
		aiSummary:
			"Physical AI should include AI-augmented human intelligence via lifelong cognitive symbionts that close cognitive gaps through sensing, context retention, and proactive assistance, requiring embedded governance.",
		projectPage: "https://cognitive-symbiont.github.io/",
		organization: {
			hfOrganizationId: "627bbc28fbab61b048eba8b6",
			name: "Oxford",
			fullname: "University of Oxford",
		},
		authors: ["Hao Fei"],
		keywords: [
			"foundation models",
			"embodied robot",
			"Physical AI",
			"AI-augmented human intelligence",
			"cognitive symbiont",
			"working memory",
			"cognitive gap",
			"symbiosis loop",
			"personal runtime",
		],
	}),
	createFrom({
		arxivId: "2611.03743",
		title: "EvoMemState: Evolving Memory State for Personal Agents",
		summary:
			"Long-term memory enables large language model (LLM) agents to provide continuous personalized assistance by retaining user information across interactions. Existing systems support this process through fact extraction, organization, updating, and retrieval, but largely maintain memories as independent facts. This fact-centric paradigm may overlook how new facts update, constrain, or conflict with earlier ones, while leaving their applicability, role, and priority for the current request implicit. In this paper, we introduce EvoMemState, a state-centric framework that augments persistent facts with two complementary states: Relational States that capture how facts remain valid and relate to one another as memory evolves, and a Reasoning State that determines how these facts should be applied to the current request. Specifically, EvoMemState consists of three key components: (i) Ontology-Guided Memory State Induction extracts Persistent Facts and constructs Relational States that maintain their validity, scope, and evolving relations. (ii) RL-Based State Evolution internalizes memory-use experience into a policy through reinforcement learning to generate a request-specific Reasoning State. (iii) State-Aware Reasoning then combines the relevant facts with their Relational States and the generated Reasoning State to guide the personal agent. Extensive experiments on long-term dialogue and memory-use benchmarks demonstrate consistent improvements over existing memory systems in retrieval completeness and memory-grounded response accuracy. Our code and implementation details are available at https://github.com/XMUDeepLIT/EvoMemState.git.",
		githubRepo: "https://github.com/XMUDeepLIT/EvoMemState",
		authors: [
			"Zhishang Xiang",
			"Yunbo Tang",
			"Zhongqiao Liu",
			"Junkai Chen",
			"Zerui Chen",
			"Qingguo Hu",
			"Yuxuan Zhang",
			"William Grant",
			"Qinggang Zhang",
			"Jinsong Su",
		],
	}),
	createFrom({
		arxivId: "2611.07854",
		title: "Towards Foundation Decision Models: Drex",
		summary:
			"Autoregressive approaches with large language models, such as long chain-of-thought reasoning, have become the default for new AI applications because they reach higher accuracy on a wide range of tasks. In production, however, they give inconsistent answers, require parsing of outputs, and add cost and latency. Decision models address this: given a question and a set of options supplied by the user, they return a probability distribution over the options without autoregressive decoding. We present Drex, a family of four open decision models with 8B (DLM), 9B (v1.5), 35B with 3B active (v2.0), and 27B (Max) parameters. Each request consists of a state (a document, record, or agent context, optionally with images) and questions about it, each asking for a choice among options, a yes/no judgment, or a score on an ordered scale. Training combines supervised fine-tuning with reinforcement learning from adjusted feedback (RLAF), plus vision tuning for Max. Ablations show that RLAF improves accuracy and that consistency losses improve robustness to option order. On Decision Index 0.4.1, Max sets a new state of the art among the decision models we compare (67.52 on the public suite vs. 60.70 for Jev 1.14.0). On Decision Bench v4, it is statistically tied with d3-turbo and GPT-6 Sol and trails Claude Opus 5.5 by 1.6 points, and it has the highest accuracy among decision models on DecideBench. Max answers a typical request in 183 ms, against about 2.0 s for GPT-6 Sol and 3.5 s for Claude Opus 5.5, and its outputs are stable under option reordering. All four models are open source: https://github.com/nace-ai/drex-decision-models",
		aiSummary:
			"Drex open decision models return probability distributions over user-supplied options without autoregressive decoding, using supervised fine-tuning, RLAF, and consistency losses to improve accuracy, robustness, and latency.",
		projectPage: "https://huggingface.co/nace-ai",
		githubRepo: "https://github.com/nace-ai/drex-decision-models",
		organization: {
			hfOrganizationId: "666100e3f78758fca4d52a7f",
			name: "nace-ai",
			fullname: "Nace.AI",
		},
		authors: [
			"Nischay Dhankhar",
			"Alisher Amantay",
			"Zhanibek Datbayev",
			"Darkhan Akhmetov",
			"Yash Shah",
			"Nurmukhamed Ubaidullayev",
			"Raman Saparkhan",
			"Dos Baha",
			"Abulhair Saparov",
		],
		keywords: [
			"autoregressive approaches",
			"large language models",
			"long chain-of-thought reasoning",
			"autoregressive decoding",
			"decision models",
			"probability distribution over options",
			"supervised fine-tuning",
			"reinforcement learning from adjusted feedback",
			"RLAF",
			"vision tuning",
			"consistency losses",
			"robustness to option order",
			"option reordering",
		],
	}),
	createFrom({
		arxivId: "2611.04894",
		title:
			"VisSearch-Bench: Evaluating Long Horizon Visual Search in Multimodal Agents",
		summary:
			"Multimodal agents use web and image tools to answer questions beyond their internal knowledge. Some search tasks use images mainly to identify an initial entity, then rely on text retrieval. These tasks offer limited insight into how agents connect information across images, objects, and search steps. We therefore focus on visual context management. This involves organizing and using visual information and linking it to other findings during search. Visually intensive tasks require agents to combine object appearance, local details, or spatial relations with external information. We introduce VisSearch-Bench, with 204 human-written tasks across 7 main domains and 25 subdomains. It covers Set-wise Visual Search, Sequential Visual Search, Hybrid Wide-Deep Search, Competitive Visual Disambiguation, and Visual-Structure-Guided Search. Each task provides a reference answer, traceable evidence, and scoring rules. Accuracy measures complete task success, while Process Score measures the correctness and completeness of individual results and subquestion answers. Across 16 multimodal models, the best system fully solves only 26.47% of tasks, even with search tools. These results highlight the challenge of linking visual evidence with search results to produce complete answers.",
		aiSummary:
			"VisSearch-Bench evaluates multimodal agents on visually intensive search tasks that require integrating visual context with external information, showing that even the best system fully solves only 26.47% of tasks.",
		projectPage: "https://dingwu1021.github.io/VisSearch-Bench/",
		githubRepo: "https://github.com/antins-labs/VisSearch-Bench-v1",
		organization: {
			hfOrganizationId: "67c1d682826160b28f778510",
			name: "antgroup",
			fullname: "Ant Group",
		},
		authors: [
			"ZhengXian Wu",
			"Qianhao Nie",
			"Zhuohong Chen",
			"Junjie Gao",
			"Yuyao Zhang",
			"Yunyao Yu",
			"Hangrui Xu",
			"Cheng Cheng",
			"Guiyu Ma",
			"Jin Zhang",
			"Xingzhong Xu",
			"Kai Yang",
			"Haoqian Wang",
		],
		keywords: [
			"multimodal agents",
			"visual context management",
			"VisSearch-Bench",
			"Set-wise Visual Search",
			"Sequential Visual Search",
			"Hybrid Wide-Deep Search",
			"Competitive Visual Disambiguation",
			"Visual-Structure-Guided Search",
			"multimodal models",
			"search tools",
			"visual evidence",
			"Process Score",
		],
	}),
	createFrom({
		arxivId: "2611.06817",
		title:
			"Open-HumanScale: An Open Recipe for Scaling Human and Robot Experience for Embodied Foundation Models",
		summary:
			"Egocentric human video offers a scalable source of manipulation priors for robot learning, yet translating raw data scale into generalizable robot policies demands rigorous data curation and training recipes. We introduce Open-HumanScale, the first fully open recipe for scaling egocentric pretraining to 50,000 hours, anchored by Open-HumanScale-50K---a curated egocentric video corpus densely annotated with hand motion and natural language. Leveraging this corpus, we systematically investigate pure human pretraining via closed-loop simulation evaluations and uncover an empirical log-linear scaling law linking pretraining data hours to downstream robot success rates. Grounded in these findings, we develop HumanWAM-Vanilla, a world--action model pretrained exclusively on 50k hours of egocentric human video. Upon robot post-training, HumanWAM-Vanilla reaches 92.08% success on RoboTwin 2.0 Clean2Clean and 68.88% on Clean2Random, alongside a 14.17% mean success rate and a 19.00 mean progress score on RoboDojo. To push the capability frontier further, we explore joint human--robot pretraining with HumanWAM-Goal, a visual-goal-conditioned world--action model. Hybrid data scaling unlocks broad zero-shot generalization across both simulation and physical benchmarks, propelling post-trained RoboTwin 2.0 performance to new state-of-the-art levels: 92.70% on Clean2Clean and a substantial leap to 84.60% on Clean2Random. On physical robots, HumanWAM-Goal further exhibits emergent embodied in-context learning, dynamically adapting its manipulation behavior to unseen visual goals without parameter updates. To support reproducible scaling research in embodied AI, we open-source the Open-HumanScale-50K corpus, data curation and pretraining pipelines, alongside the pretrained and post-trained HumanWAM checkpoints, inference code, and simulation evaluation suites.",
		projectPage: "https://dagroup-pku.github.io/open-humanwam/",
		organization: {
			hfOrganizationId: "6953c657d2ff7b60c8527d3c",
			name: "DAGroup-PKU",
			fullname: "DAGroup-PKU",
		},
		authors: [
			"Juncheng Ma",
			"Jiaxin Li",
			"Jiankai Tu",
			"Bo Liang",
			"Guodong Lv",
			"Yufan Deng",
			"Junzhe Tang",
			"Liangzhu Yang",
			"Chen Bian",
			"Zicong Cao",
			"Baohao Zhu",
			"Jianxin Bi",
			"Tengfei Yan",
			"Yinyuan Zhang",
			"Kewei Zhang",
			"Xinglong Chen",
			"Kaiqi Chen",
			"Duomin Wang",
			"Xiaotian Tang",
			"Liang Tan",
			"Li Li",
			"Yuan Xu",
			"Haosen Yang",
			"Yuqi Wang",
			"Jingfei Xia",
			"Songyan Huang",
			"Zhiyang Dou",
			"Zhen Dong",
			"Enze Xie",
			"Tat-Seng Chua",
			"Daquan Zhou",
		],
	}),
	createFrom({
		arxivId: "2611.06976",
		title:
			"On the Opportunities and Challenges of Prefill-to-Autoregressive Cross-Model Transfer",
		summary:
			"Prefill-to-Autoregressive Cross-model Transfer (PACT), a form of latent communication between language models, combines a larger model's prompt representations with a smaller model's efficient generation, offering a promising way to balance capability and inference cost. However, existing systems provide limited support for independently evaluating large-small model collaboration, and improved task performance alone does not establish whether the receiver benefits from the sender's information. We introduce PLatour, an open-source PACT framework that connects frozen models through lightweight, zero-initialized linear bridges trained directly with task rewards and supports hybrid-attention architectures. PLatour significantly outperforms open-source baselines on generation tasks and surpasses Mostik's reported results on shared mathematics and coding benchmarks using a substantially smaller sender. However, controlled experiments show that the gains on some tasks can be reproduced by uninformative sender signals, self-communication, or receiver-only training. We find that trainable bridges can act as parameter-efficient adaptation mechanisms without exploiting useful sender information. We therefore propose PACT-Check to quantify how much of a trained PACT system's gain genuinely comes from communication. Finally, we discuss the opportunities and challenges of PACT systems. Code is available at https://github.com/zhenyi4/platour.",
		githubRepo: "https://github.com/zhenyi4/platour",
		organization: {
			hfOrganizationId: "602d1122374a0dbe5856eca3",
			name: "KingsCollegeLondon",
			fullname: "King's College London",
		},
		authors: [
			"Zhenyi Shen",
			"Junru Lu",
			"Wei Liu",
			"Jiangnan Ye",
			"Jiazheng Li",
			"Di Yin",
			"Xing Sun",
			"Tameem Adel",
			"Yali Du",
			"Lin Gui",
			"Yulan He",
		],
	}),
	createFrom({
		arxivId: "2611.07909",
		title:
			"EDGAR: Efficient Diffusion-Driven Gaussian Avatar Refinement via Synthetic Failure",
		summary:
			"Recent advances in Gaussian splatting have enabled efficient and photorealistic head avatar reconstruction, yet monocular video-based or image-based methods still suffer from under-constrained geometry and texture, leading to artifacts such as blurring, stretching, and temporal instability. We present EDGAR (Efficient Diffusion-Driven Gaussian Avatar Refinement), a conditional diffusion framework designed to enhance the quality of Gaussian avatars by correcting artifacts while preserving identity fidelity. To train EDGAR, we construct EDGAR-SET, a hybrid triplet dataset composed of real-captured and synthetic-rendered samples, which simulates realistic Gaussian avatar failure cases by pairing degraded renderings with ground-truth and reference images. EDGAR refines degraded frames through a fusion block that injects identity features extracted by the self-supervised Sapiens model into a one-step diffusion backbone, enabling effective artifact removal without sacrificing efficiency. Our EDGAR model incorporates a Mixture-of-Experts (MoE) architecture to address diverse degradation types and severity levels. The refined multi-view renderings are subsequently used as pseudo-targets to optimize a single underlying Gaussian avatar, so that the final avatar can be rendered without applying EDGAR to every output frame. Experiments on three different Gaussian avatar reconstruction methods, each evaluated under three different settings, show improvements in both perceptual and reconstruction measures over the raw outputs and an SDEdit-style refinement baseline. In addition, cross-view evaluation demonstrates improved calibrated consistency, while tests under large yaw and open-mouth expressions verify robustness under extreme settings. These results collectively indicate a useful operating regime for recoverable appearance artifacts. The code is available at https://kwanyun.github.io/edgar/",
		aiSummary:
			"EDGAR is a conditional diffusion framework with a fusion block and Mixture-of-Experts that refines degraded Gaussian head avatars by injecting self-supervised identity features, using refined multi-view renderings as pseudo-targets to optimize a single avatar.",
		projectPage: "https://kwanyun.github.io/edgar/",
		githubRepo: "https://github.com/kwanyun/edgar-code",
		organization: {
			hfOrganizationId: "635b304962fb2bc1b52c6291",
			name: "KAIST",
			fullname: "KAIST",
		},
		authors: [
			"Kwan Yun",
			"Minhyeok Bang",
			"Colette Suhjung Koo",
			"Junyong Noh",
		],
		keywords: [
			"Gaussian splatting",
			"head avatar reconstruction",
			"monocular video-based reconstruction",
			"image-based reconstruction",
			"under-constrained geometry",
			"temporal instability",
			"conditional diffusion framework",
			"Gaussian avatars",
			"identity fidelity",
			"EDGAR-SET",
			"hybrid triplet dataset",
			"synthetic-rendered samples",
			"degraded renderings",
			"fusion block",
			"identity features",
			"self-supervised Sapiens model",
			"one-step diffusion backbone",
			"artifact removal",
			"Mixture-of-Experts",
			"degradation types",
			"multi-view renderings",
			"pseudo-targets",
			"Gaussian avatar optimization",
			"SDEdit-style refinement baseline",
			"cross-view evaluation",
			"calibrated consistency",
			"extreme yaw",
			"open-mouth expressions",
		],
	}),
	createFrom({
		arxivId: "2611.08237",
		title:
			"Terminal-style Mathematical Modeling Bench: The First Agentic and Verifiable Benchmark for Mathematical Modeling",
		summary:
			"Mathematical modeling turns an open-ended real-world problem into assumptions, a model, a solution, and a defended recommendation, and its answers matter only if they are both close to a credible reference and physically feasible; existing benchmarks either score solver fragments or grade reports with an LLM judge, leaving those numbers unchecked. We introduce TB-MathModel (the Terminal-style Mathematical Modeling Bench), the first benchmark to make complete contest-style modeling problems agentic, verifiable, and terminal at once, over 18 real CUMCM and MCM problems (2023--2025). Each task ships the verbatim statement, official attachments, and figures in a containerized terminal; the agent returns one JSON artifact, scored on the numeric core of the final question against a reproduction of the Outstanding-award paper. Two design choices distinguish it: direction-aware, one-sided scoring, which never penalises beating the anchor, and two-layer feasibility verification---a programmatic gate over six decidable invariant forms plus 624 Lean~4 obligations---with a hard gate that zeroes infeasible answers. Each task is scored against a panel of human outstanding papers rather than one, so a model must be close to many accepted answers; across seven multimodal entries (three seeds each) the strongest reach a multi-reference O-Eval of 64.58\\%, while the \\2.54 open model holds 59.81% at 1/100$ the cost. TB-MathModel turns the numeric core of modeling into a reproducible, machine-checkable signal for measuring long-horizon modeling competence and for collecting agent trajectories. The source code is available at https://github.com/wxj630/terminal-bench-math-modeling.",
		aiSummary:
			"TB-MathModel is a terminal benchmark that makes complete contest-style mathematical modeling problems agentic and verifiable, scoring final numeric answers against multiple human references with feasibility checks.",
		projectPage: "https://wxj630.github.io/terminal-bench-math-modeling/",
		githubRepo: "https://github.com/wxj630/terminal-bench-math-modeling",
		organization: {
			hfOrganizationId: "66b1946b4cc2ff5816f2fe1b",
			name: "IDEA-FinAI",
			fullname: "IDEA FinAI",
		},
		authors: [
			"Xiaojun Wu",
			"Cehao Yang",
			"Xuhui Jiang",
			"Chengjin Xu",
			"Jia Li",
			"Jian Guo",
		],
		keywords: ["LLM judge", "multimodal entries", "agent trajectories"],
	}),
	createFrom({
		arxivId: "2611.04527",
		title:
			"Future Representation Distillation for Imagination-free World Action Models",
		summary:
			"World Action Models (WAMs) use the predictive knowledge of pretrained video diffusion models for robot control through future video prediction. However, iterative video denoising is costly, and inaccurate visual predictions can compromise action prediction. Our key idea is to make this predictive knowledge available through visual representations computed from the current observation, enabling action prediction without generating future videos. We introduce DreamFree, a WAM that repurposes a pretrained video diffusion model as a predictive visual encoder through representation distillation. The visual encoder learns to predict a frozen video diffusion model's representation using only the current observation. An action module is then trained to predict actions by extracting action-relevant information from the visual encoder. Across real-world and simulated tasks, DreamFree achieves higher success rates than state-of-the-art VLAs and WAMs, while performing real-time closed-loop control at 11Hz with a 14B video diffusion backbone. Experiments show that DreamFree can translate stronger video priors and additional video data into better robot control and enable learning new robot tasks from video demonstrations, including videos from a different embodiment, without action annotation for the new tasks.",
		aiSummary:
			"DreamFree repurposes a pretrained video diffusion model as a predictive visual encoder through representation distillation, enabling real-time robot action prediction without generating future videos and improving control and learning from video demonstrations.",
		projectPage: "https://harryjo97.github.io/dreamfree/",
		organization: {
			hfOrganizationId: "6475760c33192631bad2bb38",
			name: "kaist-ai",
			fullname: "KAIST AI",
		},
		authors: [
			"Jaehyeong Jo",
			"Sangwon Jang",
			"Sihyun Yu",
			"Seonghyeon Ye",
			"Yekyung Nah",
			"Hojung Jung",
			"Kimin Lee",
			"Sung Ju Hwang",
		],
		keywords: [
			"World Action Models",
			"pretrained video diffusion models",
			"robot control",
			"future video prediction",
			"iterative video denoising",
			"visual representations",
			"predictive visual encoder",
			"representation distillation",
			"frozen video diffusion model",
			"action module",
			"action-relevant information",
			"VLAs",
			"real-time closed-loop control",
			"14B video diffusion backbone",
			"video priors",
			"video demonstrations",
			"different embodiment",
			"action annotation",
		],
	}),
	createFrom({
		arxivId: "2611.02660",
		title:
			"HeLM: Hierarchical Explicit Language Memory for Non-Markovian Manipulation",
		summary:
			"Recent advances in Vision-Language-Action (VLA) models have enabled fine manipulation capabilities, yet performing tasks that require working memory remains a key challenge. Most existing VLA architectures operate under a Markovian assumption, mapping only the current observation to an action, which leads to failure in non-Markovian environments. Inspired by the human 'inner monologue', we propose Hierarchical Explicit Language Memory (HeLM), a hierarchical VLA framework that maintains task-relevant history in explicit language through factorized event detection and event-triggered memory updates. We evaluate HeLM across 10 non-Markovian real-world tasks with 56 variants, including five newly formulated inter-episode tasks that require persistent context across task boundaries. HeLM improves intra-episode success by 12.8 percentage points over the strongest baseline and achieves 78% subtask success on compositional generalization tasks, while using up to 4.5x less memory and running 2.5x faster than the keyframe baseline at long horizons.",
		aiSummary:
			"A hierarchical VLA framework is proposed to address the limitations of Markovian models by maintaining task history through explicit language memory and event-triggered updates.",
		projectPage: "https://kimspacehuni.github.io/HeLM/",
		githubRepo: "https://github.com/kimspacehuni/HeLM",
		organization: {
			hfOrganizationId: "639aa13dbeb6f5e05ed6597c",
			name: "SeoulNationalUniv",
			fullname: "Seoul National University",
		},
		authors: ["Gyeonghun Kim", "Donghoon Kim", "Minsoo Choi", "Suyun Lee"],
		keywords: [
			"Vision-Language-Action (VLA) models",
			"Markovian assumption",
			"non-Markovian environments",
			"Hierarchical Explicit Language Memory (HeLM)",
			"factorized event detection",
			"event-triggered memory updates",
			"compositional generalization tasks",
		],
	}),
	createFrom({
		arxivId: "2611.08483",
		title:
			"SwarmEvolve: Latent Agent Swarms for Evolutionary Discovery and Optimization",
		summary:
			"LLM-guided evolutionary search uses AI agents to improve programs for mathematical and computational problems by iteratively refining solutions and combining high-scoring methods. However, the process is often slow because the LLM generates a long textual chain of thought for each round and must repeat this generation many times to maintain population diversity. We present SwarmEvolve, a framework in which hundreds of low-cost agents per round work in swarms, reason in latent space without decoding to text, and share information by passing KV caches. Each swarm studies the problem from a different angle. A novelty filter keeps the most distinct agent ideas by directly measuring the distances between the agents' hidden state vectors. Crossover of ideas happens naturally in latent space, as a summarizer agent receives the combined KV caches of all swarm members. On 21 problems in mathematical discovery and scientific computing, SwarmEvolve gets the highest average score and needs a median of only 3 to 8 minutes to reach the best scores that other state-of-the-art frameworks reach in 60 minutes. On several problems, SwarmEvolve with Qwen3 8B improves on the solutions that AlphaEvolve first found with frontier LLMs. Our work shows that agent swarms that communicate in latent space offer a fast, low-cost approach to program search for scientific problems.",
		githubRepo: "https://github.com/Qile-J/SwarmEvolve",
		organization: {
			hfOrganizationId: "620e88a5b6c1d205f69ed06b",
			name: "brownu",
			fullname: "Brown University",
		},
		authors: ["Qile Jiang", "George Em Karniadakis"],
	}),
	createFrom({
		arxivId: "2611.08376",
		title:
			"Muir: Linear Attention with Sensitivity-Allocated Gating and Matched-Filter Readout",
		summary:
			"Linear attention compresses context into a fixed-size key-value state for linear-time training and constant-memory inference. Gated delta-rule models decay this state and erase its prediction for an incoming key before writing a new value; Gated DeltaNet-2 (GDN-2) generalizes this with channel-wise decay and decoupled, full-rank erase and write gates. However, we show that state updates are far less sensitive to erasure than to writes: key activation and unit normalization concentrate key energy onto a sparse subset of channels, whereas value writes scale all channels, so the erase gate can be parameterized at lower rank. Furthermore, slow-decaying state rows accumulate much larger norms than fast rows, dominating unweighted readout and forcing stronger write-time erasure to suppress interference. Guided by this analysis, we introduce Muir, which fuses all gates into a sensitivity-allocated low-rank projection, re-weights state rows with a matched-filter readout gate, and reinvests the saved parameters in a wider feed-forward network. Because standard chunkwise algorithms become numerically unstable at the large chunk sizes needed to saturate wide matrix units, we design a parallel update for stable, efficient training. Across 166M-1.34B parameters, Muir lowers perplexity by 1.8-2.0% over GDN-2 and 2.5-3.6% over Transformer, raises commonsense accuracy by up to 1.9 points, and improves extractive recall over GDN-2. At 1.34B, Muir outperforms both baselines on multi-hop and multi-needle recall, extrapolates 2,560x from its 4K training length to 10M-token streams without perplexity drift, and maintains near-100% passkey retrieval to 1M tokens with static readout. Muir achieves these gains while matching GDN-2 throughput, reaching its 100B-token validation loss 1.2x faster, and training 2.7x faster than Transformer at 32K.",
		aiSummary:
			"A linear attention architecture called Muir allocates gate capacity by sensitivity, uses matched-filter readout and a stable parallel update, improving language modeling, long-context recall, and training speed over Gated DeltaNet-2 and Transformer baselines.",
		organization: {
			hfOrganizationId: "5e6aca39878b8b2bf9806447",
			name: "google",
			fullname: "Google",
		},
		authors: ["Tushaar Gangavarapu", "Gil Tabak", "Clemens JS Schaefer"],
		keywords: [
			"linear attention",
			"fixed-size key-value state",
			"linear-time training",
			"constant-memory inference",
			"gated delta-rule models",
			"Gated DeltaNet-2",
			"GDN-2",
			"channel-wise decay",
			"decoupled full-rank erase and write gates",
			"state updates",
			"erasure",
			"writes",
			"key activation",
			"unit normalization",
			"key energy",
			"sparse subset of channels",
			"value writes",
			"erase gate",
			"lower rank",
			"slow-decaying state rows",
			"unweighted readout",
			"write-time erasure",
			"interference",
			"Muir",
			"sensitivity-allocated low-rank projection",
			"matched-filter readout gate",
			"feed-forward network",
			"chunkwise algorithms",
			"numerical instability",
			"large chunk sizes",
			"wide matrix units",
			"parallel update",
			"perplexity",
			"Transformer",
			"commonsense accuracy",
			"extractive recall",
			"multi-hop recall",
			"multi-needle recall",
			"passkey retrieval",
			"static readout",
			"validation loss",
		],
	}),
	createFrom({
		arxivId: "2611.08089",
		title:
			"SAE Interprets MoE: Sparse AutoEncoders Reveal That MoE Experts Exhibit Human-Interpretable Fine-Grained Specialization",
		summary:
			"Mixture-of-Experts (MoE) models route each token to a few of many experts, yet what an individual expert is responsible for remains unsettled. Existing analyses count how often an expert is selected on domain-labeled corpora, an instrument that fixes the taxonomy in advance, stays coarse, and records selection rather than contribution. We instead study specialization in feature space by training a sparse autoencoder (SAE) on the output of an MoE layer. Since this output is a router-weighted sum of expert outputs and the SAE encoder is affine, the pre-activation of every latent decomposes exactly over the experts. Aggregated over a corpus, this gives each expert a dominant set of latents whose activation it principally drives. On layers 4, 30 and 46 of Qwen3-30B-A3B, contribution is far more concentrated than gating, most latents have only one or two dominators, and the overlap between dominant sets concentrates on a few expert pairs. Auto-interpreting these sets reveals a division of labor below coarse domains, with distinct experts for Java and front-end web code, or for geometry and for arithmetic and polynomials, while the coarse domains themselves take very unequal numbers of experts. Our SAEs and code are available at https://github.com/Bytedance-Seed/SAE-Interprets-MoE.",
		aiSummary:
			"A sparse autoencoder trained on mixture-of-experts layer outputs reveals that individual experts drive specific latent features, showing finer-grained and more concentrated specialization than routing or domain labels alone.",
		projectPage: "https://bytedance-seed.github.io/SAE-interprets-MoE/",
		githubRepo: "https://github.com/ByteDance-Seed/SAE-interprets-MoE",
		organization: {
			hfOrganizationId: "67d1140985ea0644e2f14b99",
			name: "ByteDance-Seed",
			fullname: "ByteDance Seed",
		},
		authors: ["Anyuan Zhuo", "Shaohua Zhang", "Yuan Lin", "Pinyan Lu"],
		keywords: [
			"Mixture-of-Experts (MoE)",
			"sparse autoencoder (SAE)",
			"feature space",
			"MoE layer",
			"router-weighted sum",
			"expert outputs",
			"affine encoder",
			"pre-activation",
			"latent",
			"gating",
			"dominant sets",
			"auto-interpreting",
			"expert specialization",
			"Qwen3-30B-A3B",
		],
	}),
	createFrom({
		arxivId: "2611.06982",
		title:
			"Decode Before You Hear: Speculative Listening for Chunk-Interleaved Full-Duplex Speech Language Models",
		summary:
			"Chunk-interleaved full-duplex speech language models listen and speak in fixed time chunks, and each chunk must be processed before the next one arrives. Their workload is asymmetric across chunks: listen chunks leave compute idle while awaiting audio, and speak and tool-call chunks require serial generation, which delays responses and tool calls. Using the idle compute for the next chunk requires decoding it before its audio arrives, under an assumed input. Taking silence as the assumed input and comparing the output with the output under real audio on four models, we observe two properties. First, the next audio chunk does not change the output in 95.3% of chunks. Second, 88% of changes begin at the first output token. Building on these properties, we propose Speculative Listening, a training-free, lossless framework for input-time self-speculative decoding. During idle time, the model drafts the next chunk under silence and, for changes at the first token, a second branch from the runner-up first token. It keeps all drafts in a cross-chunk hypothesis pool and verifies them when the audio arrives. On our eight-task benchmark TickTock-Bench, Speculative Listening speeds up speak chunks by 2.6-2.8x and tool-call chunks by up to 23.4x. On average, it reduces the decoding delay before a response starts by 73%, to 74-241 ms, close to the 200 ms gap between human turns, and the maximum lag behind real time by 94.4%.",
		aiSummary:
			"A training-free, lossless speculative decoding framework exploits idle compute in chunk-interleaved full-duplex speech language models to draft and verify upcoming audio chunks, substantially reducing response and tool-call delays.",
		organization: {
			hfOrganizationId: "6223644d0129f2097d69a407",
			name: "CUHKSZ",
			fullname: "Chinese University of Hong Kong, Shenzhen",
		},
		authors: [
			"Yutong Bian",
			"Yanglin Zhang",
			"Yuxiang Wang",
			"Luoyuan Zhang",
			"Rongshen He",
			"Zihao Wang",
			"Junwen Qiu",
			"Jiaqi Li",
			"Zhizheng Wu",
		],
		keywords: [
			"full-duplex speech language models",
			"chunk-interleaved",
			"fixed time chunks",
			"self-speculative decoding",
			"input-time self-speculative decoding",
			"training-free",
			"lossless",
			"cross-chunk hypothesis pool",
			"tool-call chunks",
			"speak chunks",
			"listen chunks",
			"TickTock-Bench",
		],
	}),
].map((entry, index) => ({ ...entry, rank: index + 1 }));
