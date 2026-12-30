import articleTitles from '@/data/topics/articles.json';
import { sentences } from '../current-affairs/text';
import { anchors } from './anchors';
import ArticleRef from './ArticleRef';
import styles from './topics.module.css';

const TITLES = articleTitles as Record<string, string>;

/** Text with its anchors bolded: Acts with their year, Articles (title on tap), the page's key terms, years. */
export function Rich({ text, terms = [], used }: { text: string; terms?: string[]; used?: Set<string> }) {
    return (
        <>
            {anchors(text, terms, used).map((p, i) => {
                if (p.kind === 'text') return p.text;
                if (p.kind === 'article' && TITLES[p.no]) {
                    return <ArticleRef key={i} text={p.text} no={p.no} title={TITLES[p.no]} />;
                }
                return <strong key={i} className={styles.anchor}>{p.text}</strong>;
            })}
        </>
    );
}

/** A section body: its first sentence as the lead, the rest one point per sentence. Short bodies stay as prose. */
export function SectionBody({ text, terms }: { text: string; terms: string[] }) {
    const parts = sentences(text);
    const used = new Set<string>();            // a key term is bolded once per section
    if (parts.length < 3) {
        return <p className={styles.prose}><Rich text={text} terms={terms} /></p>;
    }
    const [lead, ...rest] = parts;
    return (
        <>
            <p className={styles.lead}><Rich text={lead} terms={terms} used={used} /></p>
            <ul className={styles.points}>
                {rest.map((s, i) => <li key={i}><Rich text={s} terms={terms} used={used} /></li>)}
            </ul>
        </>
    );
}

/** A section already written as note points: the bold lead, then the fact. */
export function SectionPoints({ points, terms }: { points: { lead: string; text: string }[]; terms: string[] }) {
    const used = new Set<string>();
    return (
        <ul className={styles.notePoints}>
            {points.map((p, i) => (
                <li key={i}>
                    <span className={styles.noteLead}>{p.lead}</span>
                    <span className={styles.noteText}><Rich text={p.text} terms={terms} used={used} /></span>
                </li>
            ))}
        </ul>
    );
}
