'use client';
import { useId, useState } from 'react';
import styles from './topics.module.css';

/** An Article number in the text. Tapping (or hovering) shows its official title. */
export default function ArticleRef({ text, no, title }: { text: string; no: string; title: string }) {
    const [open, setOpen] = useState(false);
    const id = useId();
    return (
        <span className={styles.artWrap} onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
            <button
                type="button"
                className={styles.art}
                aria-expanded={open}
                aria-describedby={open ? id : undefined}
                onClick={() => setOpen((o) => !o)}
                onBlur={() => setOpen(false)}
                onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
            >
                {text}
            </button>
            {open && (
                <span role="tooltip" id={id} className={styles.artTip}>
                    <span className={styles.artTipNo}>Article {no}</span>
                    {title}
                </span>
            )}
        </span>
    );
}
