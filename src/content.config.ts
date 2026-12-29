import { glob } from "astro/loaders";
import { defineCollection } from "astro:content";
import { z } from "astro/zod";

/** Grow notes: one Markdown file per note; `project` groups them on the /grow/ list. */
const grow = defineCollection({
	loader: glob({ base: "./src/content/grow", pattern: "**/*.md" }),
	schema: z.object({
		title: z.string(),
		description: z.string(),
		project: z.string(),
		/** Position inside its project; higher is newer and comes first. */
		order: z.number().default(100),
		video: z.string().optional(),
		poster: z.string().optional(),
		/** Several clips shown side by side under 「观看现场视频」; falls back to video/poster when absent. */
		videos: z
			.array(
				z.object({
					src: z.string(),
					poster: z.string().optional(),
					caption: z.string().optional(),
					/** Portrait clip; kept narrower than a landscape one. */
					portrait: z.boolean().optional(),
				}),
			)
			.optional(),
	}),
});

/** Root notes: same chrome as Grow; `series` is the grouping label. */
const root = defineCollection({
	loader: glob({ base: "./src/content/root", pattern: "**/*.md" }),
	schema: z.object({
		title: z.string(),
		description: z.string(),
		series: z.string().optional(),
		order: z.number().default(100),
	}),
});

export const collections = { grow, rootNotes: root };
