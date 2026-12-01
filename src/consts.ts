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
