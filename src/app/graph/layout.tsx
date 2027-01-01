import type { Metadata } from 'next';

// The page is a client component, so its title, description and search settings are set here.
export const metadata: Metadata = {
    title: 'Syllabus map',
    description: 'An interactive map of the UPSC and Karnataka exam syllabus: every subject, topic and how they connect to past questions.',
    alternates: { canonical: '/graph' },
};

export default function Layout({ children }: { children: React.ReactNode }) {
    return children;
}
