import data from '@/data/currentAffairs.json';
import type { CADay, CAItem } from './types';

// Written by the content pipeline (pipelines/ca/export_site.py); newest day first.
export const DAYS: CADay[] = (data as { days: CADay[] }).days;

export const EXAM_LABELS: Record<string, string> = {
    upsc: 'UPSC', kas: 'KAS', kpsc_other: 'Karnataka exams', epfo: 'EPFO', capf: 'CAPF', teaching: 'Teaching',
};

export type Track = 'central' | 'karnataka' | 'editorial';

export const TRACK_LABELS: Record<Track, string> = {
    central: 'Central exams', karnataka: 'Karnataka', editorial: 'Editorials',
};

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

export function formatDate(iso: string, style: 'long' | 'short' | 'full' = 'long'): string {
    const d = new Date(iso + 'T00:00:00');
    if (isNaN(d.getTime())) return iso;
    const opts: Intl.DateTimeFormatOptions =
        style === 'full' ? { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }
            : style === 'short' ? { day: 'numeric', month: 'short' }
                : { day: 'numeric', month: 'short', year: 'numeric' };
    return d.toLocaleDateString('en-IN', opts);
}
