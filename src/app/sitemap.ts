import { MetadataRoute } from 'next';
import { supabase } from '@/lib/supabase';
import { EXAMS } from '@/lib/mockData';
import { DAYS } from './current-affairs/data';
import { TOPICS } from './topics/data';
import { url } from '@/lib/seo';

// Content pages only: login, register, dashboard, results and tests are left out (and marked noindex or blocked).
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
    const now = new Date();
    const latest = DAYS[0] ? new Date(DAYS[0].date) : now;

    const sections: MetadataRoute.Sitemap = [
        { url: url('/'), lastModified: now, changeFrequency: 'daily', priority: 1 },
        { url: url('/current-affairs'), lastModified: latest, changeFrequency: 'daily', priority: 0.9 },
        { url: url('/topics'), lastModified: now, changeFrequency: 'weekly', priority: 0.9 },
        { url: url('/exams'), lastModified: now, changeFrequency: 'weekly', priority: 0.9 },
        { url: url('/graph'), lastModified: now, changeFrequency: 'monthly', priority: 0.6 },
        { url: url('/leaderboard'), lastModified: now, changeFrequency: 'daily', priority: 0.4 },
    ];

    // Exams: the database list when reachable, else the built-in catalogue.
    const { data } = await supabase.from('exams').select('id');
    const examIds = [...new Set([...(data ?? []).map((e) => e.id as string), ...EXAMS.map((e) => e.id)])];
    const exams: MetadataRoute.Sitemap = examIds.map((id) => ({
        url: url(`/exams/${id}`), lastModified: now, changeFrequency: 'weekly', priority: 0.8,
    }));

    const topics: MetadataRoute.Sitemap = TOPICS.map((t) => ({
        url: url(`/topics/${t.id}`), lastModified: now, changeFrequency: 'monthly', priority: 0.7,
    }));

    const notes: MetadataRoute.Sitemap = DAYS.flatMap((d) => d.items.map((i) => ({
        url: url(`/current-affairs/${i.id}`), lastModified: new Date(d.date), changeFrequency: 'monthly' as const,
        priority: 0.6,
    })));

    return [...sections, ...exams, ...topics, ...notes];
}
