import type { Metadata } from 'next';

// The page is a client component, so its title, description and search settings are set here.
export const metadata: Metadata = {
    title: 'Create an account',
    description: 'Create a free ExamNation account to save mock test results and track your progress.',
    robots: { index: false, follow: true },
};

export default function Layout({ children }: { children: React.ReactNode }) {
    return children;
}
