import type { Metadata } from 'next';
import JsonLd from '@/components/JsonLd';
import { EXAMS } from '@/lib/mockData';
import { breadcrumbLd } from '@/lib/seo';

// The exam page is a client component, so its title, description and canonical address are set here.
export async function generateMetadata({ params }: { params: Promise<{ examId: string }> }): Promise<Metadata> {
    const { examId } = await params;
    const exam = EXAMS.find((e) => e.id === examId);
    if (!exam) return { title: 'Exams', alternates: { canonical: `/exams/${examId}` } };
    return {
        title: `${exam.name} previous year questions and mock tests`,
        description: `${exam.name}: ${exam.description}. Solve past papers year-wise or subject-wise and take timed mock tests.`,
        alternates: { canonical: `/exams/${exam.id}` },
    };
}

export default async function Layout({ children, params }: { children: React.ReactNode; params: Promise<{ examId: string }> }) {
    const { examId } = await params;
    const exam = EXAMS.find((e) => e.id === examId);
    return (
        <>
            {exam && <JsonLd data={breadcrumbLd([['Exams', '/exams'], [exam.name, `/exams/${exam.id}`]])} />}
            {children}
        </>
    );
}
