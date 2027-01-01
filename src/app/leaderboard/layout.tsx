import type { Metadata } from 'next';

// The page is a client component, so its title, description and search settings are set here.
export const metadata: Metadata = {
    title: 'Leaderboard',
    description: 'Top scorers on ExamNation mock tests for UPSC, KPSC, KEA and Karnataka police exams.',
    alternates: { canonical: '/leaderboard' },
};

export default function Layout({ children }: { children: React.ReactNode }) {
    return children;
}
