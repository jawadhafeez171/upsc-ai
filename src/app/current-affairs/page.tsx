import type { Metadata } from 'next';
import { DAYS, excerpt, trackOf } from './data';
import CurrentAffairsList, { type ListItem } from './CurrentAffairsList';

export const metadata: Metadata = {
    title: 'Current affairs',
    description: 'Daily exam-focused notes on national, Karnataka and international news, tagged to the syllabus.',
    alternates: { canonical: '/current-affairs' },
};

export default async function CurrentAffairsPage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
    const { date } = await searchParams;
    const day = DAYS.find((d) => d.date === date) ?? DAYS[0] ?? null;
    // The list only needs what a row shows; the full note loads on its own page.
    const items: ListItem[] = (day?.items ?? []).map((i) => ({
        id: i.id,
        headline: i.headline,
        excerpt: i.summary_line || excerpt(i.digest),
        subject: i.subject_label,
        relevance: i.relevance,
        track: trackOf(i),
        exams: i.exams,
        mcqs: i.mcqs.length,
        official: i.official || i.sources.some((s) => s.official),
        brief: Boolean(i.brief),
        sources: i.sources.length,
    }));
    const dates = DAYS.map((d) => ({ date: d.date, count: d.items.length }));
    return <CurrentAffairsList date={day?.date ?? null} items={items} dates={dates} />;
}
