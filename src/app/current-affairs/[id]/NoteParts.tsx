'use client';
import { useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, XCircle } from 'lucide-react';
import { useAppStore } from '@/lib/store';
import type { CAMcq, CATag } from '../types';
import styles from '../ca.module.css';

/** Syllabus topic chips, in the site language when a translation exists. */
export function TopicChips({ tags }: { tags: CATag[] }) {
    const { language } = useAppStore();
    return (
        <div className={styles.topics}>
            {tags.map((t) => {
                const local = language === 'hi' || language === 'kn' ? t[language] : '';
                const props = {
                    className: `${styles.topic} ${t.primary ? styles.topicPrimary : ''}`,
                    lang: local ? language : 'en',
                    title: local ? t.en : undefined,
                };
                // A tag whose topic has a static page links to it
                return t.topic ? (
                    <Link key={t.id} href={`/topics/${t.topic}`} {...props}>{local || t.en}</Link>
                ) : (
                    <span key={t.id} {...props}>{local || t.en}</span>
                );
            })}
        </div>
    );
}

const letter = (i: number) => String.fromCharCode(65 + i);

export function Mcq({ q, n }: { q: CAMcq; n: number | null }) {
    const [picked, setPicked] = useState<number | null>(null);
    const done = picked !== null;
    const right = picked === q.answer;
    return (
        <div className={styles.mcq}>
            <p className={styles.stem}>{n !== null && `${n}. `}{q.stem}</p>
            <div className={styles.options} role="group" aria-label="Options">
                {q.options.map((o, i) => {
                    const isAnswer = done && i === q.answer;
                    const isWrong = done && i === picked && !right;
                    return (
                        <button
                            key={i}
                            type="button"
                            className={`${styles.option} ${isAnswer ? styles.optionRight : ''} ${isWrong ? styles.optionWrong : ''}`}
                            onClick={() => setPicked(i)}
                            disabled={done}
                            aria-pressed={picked === i}
                        >
                            <span className={styles.optionLetter}>{letter(i)}</span>
                            <span>{o}</span>
                            {isAnswer && <CheckCircle2 size={18} color="#10B981" aria-label="Correct answer" />}
                            {isWrong && <XCircle size={18} color="#EF4444" aria-label="Your answer" />}
                        </button>
                    );
                })}
            </div>
            <div aria-live="polite">
                {done && (
                    <p className={styles.verdict}>
                        <span className={right ? styles.verdictRight : styles.verdictWrong}>
                            {right ? 'Correct.' : `Not quite. The answer is ${letter(q.answer)}.`}
                        </span>{' '}
                        {q.explanation}
                    </p>
                )}
            </div>
        </div>
    );
}
