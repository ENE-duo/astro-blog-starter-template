import { glob } from "astro/loaders";
import { defineCollection } from "astro:content";
import { z } from "astro/zod";

const blog = defineCollection({
	// Load Markdown and MDX files in the `src/content/blog/` directory.
	loader: glob({ base: "./src/content/blog", pattern: "**/*.{md,mdx}" }),
	// Type-check frontmatter using a schema
	schema: z.object({
		title: z.string(),
		description: z.string(),
		// Transform string to Date object
		pubDate: z.coerce.date(),
		updatedDate: z.coerce.date().optional(),
		heroImage: z.string().optional(),
	}),
});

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

export const collections = { blog, grow, rootNotes: root };
