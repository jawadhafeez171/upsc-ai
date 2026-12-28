import data from '@/data/currentAffairs.json';
import type { CADay, CAItem } from './types';
import type { Track } from './labels';
import { sentences } from './text';

// Server only: this file loads every note. Client components import from './labels' instead.
export { EXAM_LABELS, TRACK_LABELS, formatDate, type Track } from './labels';
export { sentences } from './text';

// Written by the content pipeline (pipelines/ca/export_site.py); newest day first.
export const DAYS: CADay[] = (data as { days: CADay[] }).days;

/** Notes exported before tracks existed: Karnataka-only exams mean the Karnataka track. */
export function trackOf(item: CAItem): Track {
    if (item.track) return item.track;
    const ka = new Set(['kas', 'kpsc_other']);
    return item.exams.length > 0 && item.exams.every((e) => ka.has(e)) ? 'karnataka' : 'central';
}

export function findItem(id: string): { day: CADay; item: CAItem; index: number } | null {
    for (const day of DAYS) {
        const index = day.items.findIndex((i) => i.id === id);
        if (index >= 0) return { day, item: day.items[index], index };
    }
    return null;
}

// Headline words too common in news to show two notes are about the same story.
const GENERIC = new Set(`the a an of and or in on to for with by at from as is are was were be its it this that into over
under after new india india's indian centre centre's govt government state states bill bills says said supreme high
court courts cabinet crore lakh scheme schemes approves approved minister ministry union lok sabha rajya assembly
parliament report rises falls national plans`.split(/\s+/));

function headlineWords(item: CAItem): Set<string> {
    return new Set((item.headline.toLowerCase().match(/[a-z][a-z'-]+/g) ?? [])
        .filter((w) => w.length > 2 && !GENERIC.has(w)));
}

let wordCounts: Map<string, number> | null = null;

/** Up to `max` other notes on the same story or topic, most related first, then newest. A note counts as related
 *  when it has the same main syllabus topic, shares two topics, or shares two uncommon headline words
 *  ("Ganga", "treaty"). */
export function related(item: CAItem, max = 3): CAItem[] {
    const all = DAYS.flatMap((d) => d.items);
    if (!wordCounts) {
        wordCounts = new Map();
        for (const i of all) for (const w of headlineWords(i)) wordCounts.set(w, (wordCounts.get(w) ?? 0) + 1);
    }
    const rare = Math.max(3, Math.floor(all.length / 50));
    const tags = new Set(item.tags.map((t) => t.id));
    const primary = item.tags.find((t) => t.primary)?.id;
    const words = [...headlineWords(item)].filter((w) => (wordCounts!.get(w) ?? 0) <= rare);
    return all
        .filter((o) => o.id !== item.id)
        .map((o) => {
            const shared = o.tags.filter((t) => tags.has(t.id)).length;
            const samePrimary = !!primary && o.tags.some((t) => t.primary && t.id === primary);
            const ow = headlineWords(o);
            const sharedWords = words.filter((w) => ow.has(w)).length;
            return { o, score: shared + (samePrimary ? 2 : 0) + (sharedWords >= 2 ? 2 : 0) };
        })
        .filter((x) => x.score >= 2)
        .sort((a, b) => b.score - a.score || b.o.date.localeCompare(a.o.date))
        .slice(0, max)
        .map((x) => x.o);
}

/** First sentence or two of the digest, for the list and the page description. */
export function excerpt(text: string, max = 220): string {
    let out = '';
    for (const s of sentences(text)) {
        if (out && (out + ' ' + s).length > max) break;
        out = out ? `${out} ${s}` : s;
    }
    return out.length > max + 80 ? out.slice(0, max).replace(/\s+\S*$/, '') + '…' : out;
}
