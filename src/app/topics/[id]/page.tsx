import type { Metadata } from 'next';
import JsonLd from '@/components/JsonLd';
import { breadcrumbLd } from '@/lib/seo';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { CONTACT_EMAIL, mailto } from '@/lib/contact';
import { formatDate } from '../../current-affairs/data';
import { TOPICS, loadTopic, notesFor } from '../data';
import { Rich, SectionBody, SectionPoints } from '../RichText';
import ca from '../../current-affairs/ca.module.css';
import styles from '../topics.module.css';

export const dynamicParams = false;

export function generateStaticParams() {
    return TOPICS.map((t) => ({ id: t.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
    const t = loadTopic((await params).id);
    if (!t) return { title: 'Topics' };
    return { title: t.label, description: t.summary.slice(0, 160), alternates: { canonical: `/topics/${t.id}` } };
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function years(y: number[]): string {
    if (y.length < 2 || y[0] === y[y.length - 1]) return y[0] ? `${y[0]}` : '';
    return `${y[0]}–${y[y.length - 1]}`;
}

export default async function TopicPage({ params }: { params: Promise<{ id: string }> }) {
    const t = loadTopic((await params).id);
    if (!t) notFound();
    const sections = t.sections ?? [];
    const notes = notesFor(t.id);
    const exams = Object.entries(t.pyq.by_exam).sort((a, b) => b[1] - a[1]);
    const terms = (t.key_facts ?? []).map((f) => f.term);
    const points = new Map((t.section_points ?? []).map((s) => [s.heading, s.points]));
    const contents = [
        ...sections.map((s) => ({ id: slug(s.heading), label: s.heading })),
        ...(t.key_facts?.length ? [{ id: 'key-facts', label: 'Key facts' }] : []),
        ...(t.confusions?.length ? [{ id: 'confusions', label: 'Common confusions' }] : []),
        ...(t.quick_revision?.length ? [{ id: 'revision', label: 'Quick revision' }] : []),
        ...(notes.length ? [{ id: 'news', label: 'In the news' }] : []),
    ];

    const subject = t.path[0];
    return (
        <div className={ca.page}>
            <JsonLd data={breadcrumbLd([['Syllabus topics', '/topics'],
                ...(subject ? [[subject, `/topics#${encodeURIComponent(`s-${subject}`)}`] as [string, string]] : []),
                [t.label, `/topics/${t.id}`]])} />
            <Link href="/topics" className={ca.crumb}>
                <ArrowLeft size={16} aria-hidden="true" />
                All topics
            </Link>

            <header className={ca.noteHead}>
                <div className={ca.badges}>
                    {t.path.map((p, i) => (
                        <span key={i} className={i === 0 ? ca.subject : ca.noteType}>{p}</span>
                    ))}
                    {t.status !== 'reviewed' && <span className={styles.draft}>Draft, not yet reviewed</span>}
                </div>
                <h1 className={ca.headline}>{t.label}</h1>
                {t.summary && <p className={styles.summary}>{t.summary}</p>}
                {t.pyq.count > 0 && (
                    <p className={styles.weight}>
                        <strong>{t.pyq.count} past questions</strong>
                        {years(t.pyq.years) && `, ${years(t.pyq.years)}`}
                        {exams.length > 0 && (
                            <span className={styles.weightExams}>
                                {' · '}
                                {exams.map(([e, n]) => `${e} ${n}`).join(', ')}
                            </span>
                        )}
                    </p>
                )}
            </header>

            <div className={ca.noteGrid}>
                <article>
                    {sections.map((s) => (
                        <section key={s.heading} id={slug(s.heading)} className={styles.block}>
                            <h2 className={ca.sectionTitle}>{s.heading}</h2>
                            {points.get(s.heading)?.length
                                ? <SectionPoints points={points.get(s.heading)!} terms={terms} />
                                : <SectionBody text={s.body} terms={terms} />}
                        </section>
                    ))}

                    {(t.tables ?? []).map((tb) => (
                        <section key={tb.title} className={styles.block}>
                            <div className={styles.tableWrap} role="region" aria-label={tb.title} tabIndex={0}>
                                <table className={styles.table}>
                                    <caption className={styles.caption}>{tb.title}</caption>
                                    <thead>
                                        <tr>{tb.columns.map((c) => <th key={c} scope="col">{c}</th>)}</tr>
                                    </thead>
                                    <tbody>
                                        {tb.rows.map((r, i) => (
                                            <tr key={i}>
                                                {r.map((cell, j) => (j === 0
                                                    ? <th key={j} scope="row"><Rich text={cell} /></th>
                                                    : <td key={j}><Rich text={cell} /></td>))}
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </section>
                    ))}

                    {t.key_facts && t.key_facts.length > 0 && (
                        <section id="key-facts" className={`${ca.facts} ${styles.block}`}>
                            <h2 className={ca.factsTitle}>Key facts</h2>
                            <dl className={ca.factList}>
                                {t.key_facts.map((f) => (
                                    <div key={f.term} className={ca.fact}>
                                        <dt>{f.term}</dt>
                                        <dd><Rich text={f.fact} /></dd>
                                    </div>
                                ))}
                            </dl>
                        </section>
                    )}

                    {t.confusions && t.confusions.length > 0 && (
                        <section id="confusions" className={styles.block}>
                            <h2 className={ca.sectionTitle}>Common confusions</h2>
                            <ul className={styles.list}>{t.confusions.map((c, i) => <li key={i}><Rich text={c} terms={terms} /></li>)}</ul>
                        </section>
                    )}

                    {t.how_asked && (
                        <section className={styles.block}>
                            <h2 className={ca.sectionTitle}>How it is asked</h2>
                            <p className={styles.prose}>{t.how_asked}</p>
                        </section>
                    )}

                    {t.mains_angle && t.mains_angle.length > 0 && (
                        <section className={`${styles.block} ${styles.callout}`}>
                            <h2 className={ca.sectionTitle}>Mains angle</h2>
                            <ul className={styles.list}>{t.mains_angle.map((m, i) => <li key={i}><Rich text={m} terms={terms} /></li>)}</ul>
                        </section>
                    )}

                    {t.karnataka_angle && (
                        <section className={`${styles.block} ${styles.callout}`}>
                            <h2 className={ca.sectionTitle}>Karnataka angle</h2>
                            <p className={styles.prose}><Rich text={t.karnataka_angle} terms={terms} /></p>
                        </section>
                    )}

                    {t.quick_revision && t.quick_revision.length > 0 && (
                        <section id="revision" className={styles.block}>
                            <h2 className={ca.sectionTitle}>Quick revision</h2>
                            <ol className={styles.list}>{t.quick_revision.map((q, i) => <li key={i}><Rich text={q} terms={terms} /></li>)}</ol>
                        </section>
                    )}

                    {notes.length > 0 && (
                        <section id="news" className={styles.block}>
                            <h2 className={ca.sectionTitle}>In the news</h2>
                            <ul className={ca.relatedList}>
                                {notes.map((n) => (
                                    <li key={n.id}>
                                        <Link href={`/current-affairs/${n.id}`} className={ca.relatedLink}>
                                            <span className={ca.relatedMeta}>
                                                <time dateTime={n.date}>{formatDate(n.date)}</time> · {n.subject_label}
                                            </span>
                                            <span className={ca.relatedTitle}>{n.headline}</span>
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        </section>
                    )}
                </article>

                <aside className={ca.aside} aria-label="About this topic">
                    {contents.length > 1 && (
                        <nav className={ca.asideBlock} aria-label="On this page">
                            <h2 className={ca.asideTitle}>On this page</h2>
                            <ul className={styles.contents}>
                                {contents.map((c) => (
                                    <li key={c.id}><a href={`#${c.id}`}>{c.label}</a></li>
                                ))}
                            </ul>
                        </nav>
                    )}
                    {t.references && t.references.length > 0 && (
                        <div className={ca.asideBlock}>
                            <h2 className={ca.asideTitle}>References</h2>
                            <ul className={ca.plainList}>{t.references.map((r) => <li key={r}>{r}</li>)}</ul>
                        </div>
                    )}
                    <div className={ca.asideBlock}>
                        <h2 className={ca.asideTitle}>Found an error?</h2>
                        <p className={ca.body} style={{ fontSize: '0.875rem', overflowWrap: 'anywhere' }}>
                            Write to{' '}
                            <a
                                href={mailto(
                                    `Correction: ${t.label}`,
                                    `Topic: https://www.examnation.in/topics/${t.id}\n\nWhat needs correcting:\n`,
                                )}
                                className={ca.sourceLink}
                            >
                                {CONTACT_EMAIL}
                            </a>
                        </p>
                    </div>
                </aside>
            </div>
        </div>
    );
}
