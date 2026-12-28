'use client';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ChevronRight, FileCheck2, ListChecks, Star } from 'lucide-react';
import { EXAM_LABELS, TRACK_LABELS, formatDate, type Track } from './labels';
import LanguageNotice from './LanguageNotice';
import styles from './ca.module.css';

export interface ListItem {
    id: string;
    headline: string;
    excerpt: string;
    subject: string;
    relevance: 'high' | 'medium' | 'low';
    track: Track;
    exams: string[];
    mcqs: number;
    official: boolean;
    brief: boolean;
    sources: number;
}

interface Props {
    date: string | null;
    items: ListItem[];
    dates: { date: string; count: number }[];
}

export default function CurrentAffairsList({ date, items, dates }: Props) {
    const [subject, setSubject] = useState('All');
    const [exam, setExam] = useState('All');

    const subjects = useMemo(() => {
        const counts = new Map<string, number>();
        items.forEach((i) => counts.set(i.subject, (counts.get(i.subject) ?? 0) + 1));
        return [...counts.entries()].sort((a, b) => b[1] - a[1]);
    }, [items]);
    const exams = useMemo(
        () => Object.keys(EXAM_LABELS).filter((e) => items.some((i) => i.exams.includes(e))),
        [items],
    );

    const shown = items.filter(
        (i) => (subject === 'All' || i.subject === subject) && (exam === 'All' || i.exams.includes(exam)),
    );
    // Karnataka exams see the Karnataka section first.
    const order: Track[] = exam === 'kas' || exam === 'kpsc_other'
        ? ['karnataka', 'central', 'editorial'] : ['central', 'karnataka', 'editorial'];
    const sections = order
        .map((t) => ({
            track: t,
            items: shown.filter((i) => i.track === t)
                .sort((a, b) => Number(b.relevance === 'high') - Number(a.relevance === 'high')),
        }))
        .filter((s) => s.items.length > 0);
    const questions = items.reduce((n, i) => n + i.mcqs, 0);
    const filtered = subject !== 'All' || exam !== 'All';

    return (
        <div className={styles.page}>
            <header>
                <h1 className={styles.title}>Current affairs</h1>
                <p className={styles.lede}>
                    Each day&apos;s news that matters for the exams, written from official releases and linked to the syllabus.
                </p>
                <LanguageNotice />
            </header>

            {dates.length > 1 && (
                <nav className={styles.days} aria-label="Choose a day">
                    {dates.map((d) => {
                        const active = d.date === date;
                        return (
                            <Link
                                key={d.date}
                                href={`/current-affairs?date=${d.date}`}
                                className={`${styles.day} ${active ? styles.dayActive : ''}`}
                                aria-current={active ? 'date' : undefined}
                                scroll={false}
                            >
                                {formatDate(d.date, 'short')}
                                <span className={styles.dayCount}>{d.count} notes</span>
                            </Link>
                        );
                    })}
                </nav>
            )}

            {!date && (
                <p className={styles.empty} style={{ marginTop: 28 }}>
                    No notes yet. The first day&apos;s notes will appear here once they are written.
                </p>
            )}

            {date && (
                <>
                    <div className={styles.dayHead}>
                        <h2 className={styles.dayTitle}>{formatDate(date, 'full')}</h2>
                        <span className={styles.dayStats}>
                            {items.length} notes{questions > 0 ? ` · ${questions} practice questions` : ''}
                        </span>
                    </div>

                    <div className={styles.filters}>
                        <div className={styles.chips} role="group" aria-label="Filter by subject">
                            <button type="button" className={styles.chip} aria-pressed={subject === 'All'} onClick={() => setSubject('All')}>
                                All subjects
                            </button>
                            {subjects.map(([s, n]) => (
                                <button key={s} type="button" className={styles.chip} aria-pressed={subject === s} onClick={() => setSubject(s)}>
                                    {s}
                                    <span className={styles.chipCount}>{n}</span>
                                </button>
                            ))}
                        </div>
                        {exams.length > 1 && (
                            <div className={styles.chips} role="group" aria-label="Filter by exam">
                                <button type="button" className={`${styles.chip} ${styles.chipSmall}`} aria-pressed={exam === 'All'} onClick={() => setExam('All')}>
                                    All exams
                                </button>
                                {exams.map((e) => (
                                    <button key={e} type="button" className={`${styles.chip} ${styles.chipSmall}`} aria-pressed={exam === e} onClick={() => setExam(e)}>
                                        {EXAM_LABELS[e]}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>

                    {shown.length === 0 && (
                        <p className={styles.empty}>
                            No notes match these filters on this day.
                            {filtered && (
                                <button type="button" className={styles.textButton} onClick={() => { setSubject('All'); setExam('All'); }}>
                                    Show all notes
                                </button>
                            )}
                        </p>
                    )}

                    {sections.map((s) => (
                        <Group key={s.track} title={TRACK_LABELS[s.track]} items={s.items} />
                    ))}
                </>
            )}
        </div>
    );
}

function Group({ title, items }: { title: string; items: ListItem[] }) {
    return (
        <section className={styles.group} aria-label={title}>
            <h3 className={styles.groupTitle}>
                {title}
                <span className={styles.groupCount}>{items.length}</span>
            </h3>
            <ol className={styles.list}>
                {items.map((i) => (
                    <li key={i.id}>
                        <Link href={`/current-affairs/${i.id}`} className={styles.row}>
                            <div>
                                <p className={styles.rowHeadline}>{i.headline}</p>
                                <p className={styles.rowExcerpt}>{i.excerpt}</p>
                                <div className={styles.meta}>
                                    {i.relevance === 'high' && (
                                        <span className={styles.mustKnow}>
                                            <Star size={11} aria-hidden="true" />
                                            Must know
                                        </span>
                                    )}
                                    <span className={styles.subject}>{i.subject}</span>
                                    {i.brief && <span>In brief</span>}
                                    {i.exams.length > 0 && <span>{i.exams.map((e) => EXAM_LABELS[e] ?? e).join(' · ')}</span>}
                                    {i.mcqs > 0 && (
                                        <span className={styles.metaItem}>
                                            <ListChecks size={13} aria-hidden="true" />
                                            {i.mcqs} {i.mcqs === 1 ? 'question' : 'questions'}
                                        </span>
                                    )}
                                    {i.official && (
                                        <span className={styles.metaItem}>
                                            <FileCheck2 size={13} aria-hidden="true" />
                                            Official source
                                        </span>
                                    )}
                                </div>
                            </div>
                            <ChevronRight size={18} className={styles.chev} aria-hidden="true" />
                        </Link>
                    </li>
                ))}
            </ol>
        </section>
    );
}
