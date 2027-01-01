import type { Metadata } from 'next';
import JsonLd from '@/components/JsonLd';
import { breadcrumbLd } from '@/lib/seo';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowRight, ExternalLink, Star } from 'lucide-react';
import { CONTACT_EMAIL, mailto } from '@/lib/contact';
import { DAYS, EXAM_LABELS, excerpt, findItem, formatDate, related, sentences, trackOf } from '../data';
import LanguageNotice from '../LanguageNotice';
import type { CASource } from '../types';
import { Mcq, TopicChips } from './NoteParts';
import styles from '../ca.module.css';

function SourceList({ sources }: { sources: CASource[] }) {
    return (
        <ul className={styles.plainList}>
            {sources.map((s) => (
                <li key={s.link}>
                    <a href={s.link} target="_blank" rel="noopener noreferrer" className={styles.sourceLink}>
                        {s.name}
                        <ExternalLink size={12} aria-hidden="true" />
                    </a>
                    {s.official && <div className={styles.official}>Official release</div>}
                    {s.title && <div className={styles.sourceTitle}>{s.title}</div>}
                </li>
            ))}
        </ul>
    );
}

export function generateStaticParams() {
    return DAYS.flatMap((d) => d.items.map((i) => ({ id: i.id })));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
    const found = findItem((await params).id);
    if (!found) return { title: 'Current affairs' };
    return {
        title: found.item.headline,
        description: found.item.summary_line || excerpt(found.item.digest, 160),
        alternates: { canonical: `/current-affairs/${found.item.id}` },
    };
}

export default async function NotePage({ params }: { params: Promise<{ id: string }> }) {
    const found = findItem((await params).id);
    if (!found) notFound();
    const { day, item, index } = found;
    const prev = day.items[index - 1];
    const next = day.items[index + 1];
    const editorial = trackOf(item) === 'editorial';
    // A paper's subscriber-only editorial that we know only by its topic: our analysis, not a summary of its view.
    const ownAnalysis = editorial && !!item.own_analysis;
    const paper = item.sources[0];
    const official = item.sources.filter((s) => s.official);
    const others = item.sources.filter((s) => !s.official);
    // Editorials keep their argument as prose; news reads better as one fact per point.
    const points = editorial ? [] : sentences(item.digest);
    const relatedNotes = related(item);

    return (
        <div className={styles.page}>
            <JsonLd data={breadcrumbLd([['Current affairs', '/current-affairs'],
                [formatDate(day.date), `/current-affairs?date=${day.date}`], [item.headline, `/current-affairs/${item.id}`]])} />
            <Link href={`/current-affairs?date=${day.date}`} className={styles.crumb}>
                <ArrowLeft size={16} aria-hidden="true" />
                All notes for {formatDate(day.date)}
            </Link>

            <header className={styles.noteHead}>
                <div className={styles.badges}>
                    <span className={styles.subject}>{item.subject_label}</span>
                    {editorial ? (
                        <span className={styles.noteType}>
                            {ownAnalysis ? 'Editorial topic' : 'Editorial'}{paper ? `, ${paper.name}` : ''}
                        </span>
                    ) : (
                        item.type_label && <span className={styles.noteType}>{item.type_label}</span>
                    )}
                    {trackOf(item) === 'karnataka' && <span className={styles.noteType}>Karnataka</span>}
                    {item.brief && !editorial && <span className={styles.noteType}>In brief</span>}
                    {item.relevance === 'high' && (
                        <span className={styles.mustKnow}>
                            <Star size={12} aria-hidden="true" />
                            Must know
                        </span>
                    )}
                    <time dateTime={item.date}>{formatDate(item.date)}</time>
                </div>
                <h1 className={styles.headline}>{item.headline}</h1>
                {item.summary_line && <p className={styles.summaryLine}>{item.summary_line}</p>}
                <LanguageNotice />
            </header>

            <div className={styles.noteGrid}>
                <article>
                    {item.image && (
                        <figure className={styles.figure}>
                            <Image
                                src={item.image.url}
                                alt={item.image.alt}
                                width={768}
                                height={432}
                                sizes="(min-width: 900px) 640px, 100vw"
                                className={styles.figureImg}
                                priority
                            />
                            <figcaption className={styles.figureCaption}>Representative image</figcaption>
                        </figure>
                    )}
                    {item.facts && item.facts.length > 0 && (
                        <section className={styles.facts} aria-labelledby="key-facts">
                            <h2 id="key-facts" className={styles.factsTitle}>Key facts</h2>
                            <dl className={styles.factList}>
                                {item.facts.map((f, i) => (
                                    <div key={i} className={styles.fact}>
                                        <dt>{f.label}</dt>
                                        <dd>{f.value}</dd>
                                    </div>
                                ))}
                            </dl>
                        </section>
                    )}
                    {editorial && <h2 className={styles.sectionTitle}>{ownAnalysis ? 'The issue' : 'The argument'}</h2>}
                    {points.length > 1 ? (
                        <section aria-labelledby="what-happened">
                            <h2 id="what-happened" className={styles.sectionTitle}>What happened</h2>
                            <ul className={styles.happened}>
                                {points.map((p, i) => <li key={i}>{p}</li>)}
                            </ul>
                        </section>
                    ) : (
                        <p className={styles.digest}>{item.digest}</p>
                    )}
                    {editorial && paper && paper.link && (
                        <a href={paper.link} target="_blank" rel="noopener noreferrer" className={styles.readFull}>
                            {ownAnalysis ? `${paper.name} editorials` : `Read the full editorial in ${paper.name}`}
                            <ExternalLink size={14} aria-hidden="true" />
                        </a>
                    )}
                    {item.brief && !editorial && others[0] && (
                        <a href={others[0].link} target="_blank" rel="noopener noreferrer" className={styles.readFull}>
                            Read more in {others[0].name}
                            <ExternalLink size={14} aria-hidden="true" />
                        </a>
                    )}

                    {editorial && item.other_view && (
                        <section className={styles.section}>
                            <h2 className={styles.sectionTitle}>{ownAnalysis ? 'Arguments on each side' : 'The other view'}</h2>
                            <p className={styles.body}>{item.other_view}</p>
                        </section>
                    )}

                    {item.prelims && item.prelims.length > 0 && (
                        <section className={styles.section} aria-labelledby="for-prelims">
                            <h2 id="for-prelims" className={styles.sectionTitle}>For Prelims</h2>
                            <ul className={styles.points}>
                                {item.prelims.map((p, i) => <li key={i}>{p}</li>)}
                            </ul>
                        </section>
                    )}

                    {(item.mains_text || item.why || item.mains.length > 0) && (
                        <section className={styles.section} aria-labelledby="for-mains">
                            <h2 id="for-mains" className={styles.sectionTitle}>
                                {item.mains_text
                                    ? (editorial ? 'For Mains and essay' : 'For Mains')
                                    : (editorial ? 'Why it matters for Mains and essay' : 'Why it matters')}
                            </h2>
                            {(item.mains_text || item.why) && <p className={styles.body}>{item.mains_text || item.why}</p>}
                            {item.mains.length > 0 && !item.mains_text && (
                                <h3 className={styles.subTitle}>Using it in a Mains answer</h3>
                            )}
                            {item.mains.map((m) => (
                                <div key={m.id} className={styles.angle}>
                                    <p className={styles.angleLine}>
                                        {m.no && <span className={styles.angleNo}>{m.no}</span>}
                                        {m.label}
                                    </p>
                                    <ul className={styles.points}>
                                        {m.points.map((p, i) => <li key={i}>{p}</li>)}
                                    </ul>
                                </div>
                            ))}
                        </section>
                    )}

                    {item.concept ? (
                        <section className={styles.concept} aria-labelledby="concept">
                            <div className={styles.conceptHead}>
                                <h2 id="concept" className={styles.conceptTitle}>
                                    <span className={styles.conceptKicker}>Background</span>
                                    {item.concept.label}
                                </h2>
                                {item.concept.draft && <span className={styles.draft}>Draft</span>}
                            </div>
                            {item.concept.summary && <p className={styles.body}>{item.concept.summary}</p>}
                            {item.concept.points.length > 0 && (
                                <ul className={styles.points}>
                                    {item.concept.points.map((p, i) => <li key={i}>{p}</li>)}
                                </ul>
                            )}
                            <Link href={`/topics/${item.concept.id}`} className={styles.conceptLink}>
                                Read the topic
                                <ArrowRight size={14} aria-hidden="true" />
                            </Link>
                        </section>
                    ) : (
                        item.background && (
                            <section className={styles.section}>
                                <h2 className={styles.sectionTitle}>Background</h2>
                                <p className={styles.body}>{item.background}</p>
                            </section>
                        )
                    )}

                    {item.what_next && (
                        <section className={styles.section} aria-labelledby="what-next">
                            <h2 id="what-next" className={styles.sectionTitle}>What next</h2>
                            <p className={styles.body}>{item.what_next}</p>
                        </section>
                    )}

                    {relatedNotes.length > 0 && (
                        <section className={styles.section} aria-labelledby="related-notes">
                            <h2 id="related-notes" className={styles.sectionTitle}>Related notes</h2>
                            <ul className={styles.relatedList}>
                                {relatedNotes.map((r) => (
                                    <li key={r.id}>
                                        <Link href={`/current-affairs/${r.id}`} className={styles.relatedLink}>
                                            <span className={styles.relatedMeta}>
                                                <time dateTime={r.date}>{formatDate(r.date)}</time> · {r.subject_label}
                                            </span>
                                            <span className={styles.relatedTitle}>{r.headline}</span>
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        </section>
                    )}

                    {item.mcqs.length > 0 && (
                        <section className={styles.section}>
                            <h2 className={styles.sectionTitle}>
                                {item.mcqs.length === 1 ? 'Practice question' : 'Practice questions'}
                            </h2>
                            {item.mcqs.map((q, i) => <Mcq key={i} q={q} n={item.mcqs.length > 1 ? i + 1 : null} />)}
                        </section>
                    )}
                </article>

                <aside className={styles.aside} aria-label="About this note">
                    {item.tags.length > 0 && (
                        <div className={styles.asideBlock}>
                            <h2 className={styles.asideTitle}>Syllabus topics</h2>
                            <TopicChips tags={item.tags} />
                        </div>
                    )}
                    {item.exams.length > 0 && (
                        <div className={styles.asideBlock}>
                            <h2 className={styles.asideTitle}>Useful for</h2>
                            <p className={styles.body} style={{ fontSize: '0.875rem' }}>
                                {item.exams.map((e) => EXAM_LABELS[e] ?? e).join(', ')}
                            </p>
                        </div>
                    )}
                    <div className={styles.asideBlock}>
                        <h2 className={styles.asideTitle}>{item.sources.length === 1 ? 'Source' : 'Sources'}</h2>
                        <SourceList sources={[...official, ...others.slice(0, 3)]} />
                        {others.length > 3 && (
                            <details className={styles.more}>
                                <summary className={styles.moreSummary}>{others.length - 3} more sources</summary>
                                <SourceList sources={others.slice(3)} />
                            </details>
                        )}
                    </div>
                    <div className={styles.asideBlock}>
                        <h2 className={styles.asideTitle}>Found an error?</h2>
                        <p className={styles.body} style={{ fontSize: '0.875rem', overflowWrap: 'anywhere' }}>
                            Write to{' '}
                            <a
                                href={mailto(
                                    `Correction: ${item.headline}`,
                                    `Note: https://www.examnation.in/current-affairs/${item.id}\n\nWhat needs correcting:\n`,
                                )}
                                className={styles.sourceLink}
                            >
                                {CONTACT_EMAIL}
                            </a>
                        </p>
                    </div>
                </aside>
            </div>

            {(prev || next) && (
                <nav className={styles.pager} aria-label="More notes from this day">
                    {prev && (
                        <Link href={`/current-affairs/${prev.id}`} className={styles.pagerLink}>
                            <span className={styles.pagerDir}>Previous note</span>
                            <span className={styles.pagerTitle}>{prev.headline}</span>
                        </Link>
                    )}
                    {next && (
                        <Link href={`/current-affairs/${next.id}`} className={`${styles.pagerLink} ${styles.pagerNext}`}>
                            <span className={styles.pagerDir}>Next note</span>
                            <span className={styles.pagerTitle}>{next.headline}</span>
                        </Link>
                    )}
                </nav>
            )}
        </div>
    );
}
