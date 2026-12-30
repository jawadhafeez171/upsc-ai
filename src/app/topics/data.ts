import { readFileSync } from 'node:fs';
import path from 'node:path';
import index from '@/data/topics/index.json';
import { DAYS } from '../current-affairs/data';
import type { CAItem } from '../current-affairs/types';

// Server only. Written by the content pipeline (pipelines/topics/export_site.py). Every page is a draft: nobody has
// reviewed it yet, and the site says so.

export interface TopicRow {
    id: string;
    label: string;
    /** Subject and section labels above the topic, e.g. ["Polity & Governance", "Union Executive"]. */
    path: string[];
    subject: string;
    summary: string;
    revision: string[];
    status: 'draft' | 'reviewed';
}

export interface TopicTable {
    title: string;
    columns: string[];
    rows: string[][];
}

export interface TopicPage extends TopicRow {
    at_a_glance?: string;
    sections?: { heading: string; body: string }[];
    /** The sections as short note points ("lead: fact"), when the conversion pass kept them. */
    section_points?: { heading: string; points: { lead: string; text: string }[] }[];
    tables?: TopicTable[];
    key_facts?: { term: string; fact: string }[];
    how_asked?: string;
    confusions?: string[];
    mains_angle?: string[];
    karnataka_angle?: string;
    quick_revision?: string[];
    references?: string[];
    pyq: { count: number; years: number[]; by_exam: Record<string, number> };
}

export const TOPICS: TopicRow[] = (index as { topics: TopicRow[] }).topics;

const BY_ID = new Map(TOPICS.map((t) => [t.id, t]));

export function findTopic(id: string): TopicRow | undefined {
    return BY_ID.get(id);
}

/** The full page, read at build time (every topic is prerendered). */
export function loadTopic(id: string): TopicPage | null {
    if (!BY_ID.has(id) || !/^[a-z]+\.[a-z]+\.\d+$/.test(id)) return null;
    const file = path.join(process.cwd(), 'src', 'data', 'topics', 'pages', `${id}.json`);
    return JSON.parse(readFileSync(file, 'utf8')) as TopicPage;
}

/** Current affairs notes tagged to this topic, newest first. */
export function notesFor(id: string, max = 6): CAItem[] {
    return DAYS.flatMap((d) => d.items)
        .filter((i) => i.tags.some((t) => t.topic === id))
        .sort((a, b) => b.date.localeCompare(a.date) || Number(b.concept?.id === id) - Number(a.concept?.id === id))
        .slice(0, max);
}

/** Topics grouped by subject, then by section, in the order the pipeline exported them. */
export function grouped(): { subject: string; sections: { name: string; topics: TopicRow[] }[] }[] {
    const subjects = new Map<string, Map<string, TopicRow[]>>();
    for (const t of TOPICS) {
        const [subject = 'Other', section = ''] = t.path;
        if (!subjects.has(subject)) subjects.set(subject, new Map());
        const secs = subjects.get(subject)!;
        if (!secs.has(section)) secs.set(section, []);
        secs.get(section)!.push(t);
    }
    return [...subjects].map(([subject, secs]) => ({
        subject,
        sections: [...secs].map(([name, topics]) => ({ name, topics })),
    }));
}
