export const SITE_TITLE = "dwoduo";
export const SITE_DESCRIPTION = "Take root, sprout, and then grow wildly";

export const ZONES = [
	{
		slug: "root",
		title: "Root",
		tip: "[学术] 向下扎根的底层基石",
		blurb: "我会把数学、底层与 Lesson 笔记都会落在这里。",
		accent: "color-mix(in srgb, #503B32 86%, #fff 14%)",
	},
	{
		slug: "sprout",
		title: "Sprout",
		tip: "[成长] 破土而出的沿途风景",
		blurb: "上班的代码、沿途的风景，以及那些零碎闪烁的日子。",
		accent: "color-mix(in srgb, #6fa84a 72%, #000 28%)",
	},
	{
		slug: "grow",
		title: "Grow",
		tip: "[探索] 开枝散叶的前沿跃迁",
		blurb: "偶尔跳出工作的框架，去折腾一些前沿的技术。",
		accent: "color-mix(in srgb, #3d9ad9 90%, #000 10%)",
	},
] as const;

export type ZoneSlug = (typeof ZONES)[number]["slug"];

export type ZoneFeedItem = {
	date?: string;
	title: string;
	/** Short body excerpt; when present, the leaf scrolls title + body. */
	body?: string;
	href: string;
	/** Empty / brewing placeholder — no marquee. */
	empty?: boolean;
};

/** Latest 1–2 leaf updates hanging off each growth-tree node on the home page. */
export const ZONE_FEEDS: Record<ZoneSlug, ReadonlyArray<ZoneFeedItem>> = {
	grow: [
		{
			date: "2026.12",
			title: "microduckmini 机器鸭 姿态不稳定问题",
			body: "刚站直时膝盖目标突然跳变，不是角度没给够。",
			href: "/grow/microduck-fall-recovery/",
		},
	],
	sprout: [
		{
			date: "2026.11",
			title: "追童年回忆《飞天小女警 Z》",
			body: "特别喜欢它 2000 年代的古早日系画风，以及放到现在看依然很超前的电子感配乐。无厘头的幽默日常配上声优们好听又有活力的声线，依旧很耐看。",
			href: "/sprout/?section=chat",
		},
		{
			date: "2026.02",
			title: "网捕无人机机载主视觉链路",
			body: "从源头到落地，打通完整的视觉链路：数据采集与标注 → 模型架构融合 → 模型训练 → 端侧部署推理 → 端侧性能优化 → 跟踪算法。",
			href: "/sprout/?section=work",
		},
	],
	root: [
		{
			title: "滤波笔记：低通与高通",
			body: "低通留下慢变化，高通留下快变化。",
			href: "/root/lowpass-highpass/",
		},
	],
};
