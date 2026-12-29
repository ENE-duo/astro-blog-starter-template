export type SeriesNote = {
	id: string;
	data: {
		title: string;
		order: number;
		series?: string;
		project?: string;
		video?: string;
		poster?: string;
		videos?: NoteClip[];
	};
};

export type NoteClip = {
	src: string;
	poster?: string;
	caption?: string;
	portrait?: boolean;
};

const FALLBACK_MEDIA: Record<string, { video: string; poster: string }> = {
	"microduck-fall-recovery": {
		video: "/videos/grow/microduck-fall.mp4",
		poster: "/videos/grow/microduck-fall-poster.jpg",
	},
};

export const noteMedia = (note: SeriesNote) => {
	if (note.data.video) return { video: note.data.video, poster: note.data.poster };
	return FALLBACK_MEDIA[note.id] ?? null;
};

/** Clips for the list fold: the videos array when present, otherwise the single video/poster. */
export const noteClips = (note: SeriesNote): NoteClip[] => {
	if (note.data.videos?.length) return note.data.videos;
	const media = noteMedia(note);
	return media ? [{ src: media.video, poster: media.poster }] : [];
};

const fold = (s: string) => s.replace(/[\s·•.:：\-—_/]/g, "").toLowerCase();

export const seriesOf = (note: { data: { project?: string; series?: string } }) =>
	note.data.project ?? note.data.series ?? "";

export const groupBySeries = <T extends SeriesNote>(notes: T[]) =>
	[...notes.reduce((groups, note) => {
		const key = seriesOf(note);
		const list = groups.get(key) ?? [];
		list.push(note);
		return groups.set(key, list);
	}, new Map<string, T[]>()).entries()]
		.map(([name, items]) => ({
			name,
			notes: items.sort(
				(a, b) => b.data.order - a.data.order || a.data.title.localeCompare(b.data.title, "zh-CN"),
			),
		}))
		.sort((a, b) => b.notes[0].data.order - a.notes[0].data.order || a.name.localeCompare(b.name, "zh-CN"));

/**
 * Title already naming the series ("microduckmini 机器鸭…") must not
 * repeat that series in the mast. Returns the distinctive remainder.
 */
export const uniqueHeadline = (title: string, series?: string) => {
	const raw = title.trim();
	if (!series) return raw;
	const t = fold(raw);
	const s = fold(series);
	if (!s || !t.startsWith(s) || t.length === s.length) return raw;
	const rest = raw.replace(
		new RegExp(`^\\s*${series.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*[:：·•\\-—]?\\s*`, "i"),
		"",
	).trim();
	return rest || raw;
};
