import data from '@/data/currentAffairs.json';
import type { CADay, CAItem } from './types';
import type { Track } from './labels';

// Server only: this file loads every note. Client components import from './labels' instead.
export { EXAM_LABELS, TRACK_LABELS, formatDate, type Track } from './labels';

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

/** First sentence or two of the digest, for the list and the page description. */
export function excerpt(text: string, max = 220): string {
    // Split only where a sentence really ends: punctuation, a space, then a capital or an opening quote/bracket.
    // "7.9 per cent" and "Rs.11,000" stay whole.
    const sentences = text.split(/(?<=[.!?])\s+(?=[A-Z"'(])/);
    let out = '';
    for (const s of sentences) {
        if (out && (out + ' ' + s).length > max) break;
        out = out ? `${out} ${s}` : s;
    }
    return out.length > max + 80 ? out.slice(0, max).replace(/\s+\S*$/, '') + '…' : out;
}
