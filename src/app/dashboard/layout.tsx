import type { Metadata } from 'next';

// The page is a client component, so its title, description and search settings are set here.
export const metadata: Metadata = {
    title: 'Your dashboard',
    description: 'Your ExamNation mock test history and progress.',
    robots: { index: false, follow: true },
};

export default function Layout({ children }: { children: React.ReactNode }) {
    return children;
}
