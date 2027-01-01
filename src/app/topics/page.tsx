import type { Metadata } from 'next';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { TOPICS, grouped } from './data';
import ca from '../current-affairs/ca.module.css';
import styles from './topics.module.css';

export const metadata: Metadata = {
    title: 'Syllabus topics',
    description: 'Static notes on the syllabus topics behind the news: key facts, tables and quick revision.',
    alternates: { canonical: '/topics' },
};

export default function TopicsIndex() {
    const subjects = grouped();
    return (
        <div className={ca.page}>
            <h1 className={ca.title}>Syllabus topics</h1>
            <p className={ca.lede}>
                Static notes on the topics behind the news, with key facts, tables and quick revision.{' '}
                {TOPICS.length} topics so far.
            </p>
            <p className={ca.notice}>
                These pages are drafts and have not been reviewed yet. If you spot an error, the link on each page
                reaches the team.
            </p>
            {subjects.map((s) => (
                <section key={s.subject} className={styles.subject} aria-labelledby={`s-${s.subject}`}>
                    <h2 id={`s-${s.subject}`} className={ca.dayTitle}>{s.subject}</h2>
                    {s.sections.map((sec) => (
                        <div key={sec.name} className={ca.group}>
                            {sec.name && (
                                <h3 className={ca.groupTitle}>
                                    {sec.name}
                                    <span className={ca.groupCount}>{sec.topics.length}</span>
                                </h3>
                            )}
                            <ul className={ca.list}>
                                {sec.topics.map((t) => (
                                    <li key={t.id}>
                                        <Link href={`/topics/${t.id}`} className={ca.row}>
                                            <div>
                                                <p className={ca.rowHeadline}>{t.label}</p>
                                                {t.summary && <p className={ca.rowExcerpt}>{t.summary}</p>}
                                            </div>
                                            <ChevronRight size={18} className={ca.chev} aria-hidden="true" />
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    ))}
                </section>
            ))}
        </div>
    );
}
