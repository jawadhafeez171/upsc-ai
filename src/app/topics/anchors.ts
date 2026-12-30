// Find the facts a reader scans for in topic text: Act names with their year, Article numbers, the page's own
// key terms and years. No imports, so it runs anywhere (server, client, tests).

export type Piece =
    | { kind: 'text'; text: string }
    | { kind: 'bold'; text: string }
    /** One Article ("Article 57", "Article 164(1)"): bold, and its official title shown when tapped. */
    | { kind: 'article'; text: string; no: string };

const ART_NO = String.raw`\d{1,3}[A-Z]{0,2}(?:\(\d+\))?`;
const ARTICLES = String.raw`\bArt(?:icles?|s?\.)\s+${ART_NO}(?:(?:,\s*|\s+(?:and|to|or)\s+)${ART_NO})*`;
// A run of capitalised name words (joined by of/and/the/...), then Act/Code/Rules and a year: "Representation of the
// People Act, 1951", "Mines and Minerals (Development and Regulation) Act, 1957".
const NAME_WORD = String.raw`(?:[A-Z][\w'&.-]*|\([A-Z][\w'&,. -]*\))`;
const ACT = String.raw`\b${NAME_WORD}(?:\s+(?:(?:of|and|for|the|on|to|in|&)\s+)*${NAME_WORD}){0,9}\s+(?:Act|Code|Rules|Ordinance)(?:,)?\s+(?:of\s+)?(?:1[6-9]|20)\d{2}\b`;
const YEAR = String.raw`\b(?:1[6-9]|20)\d{2}\b`;

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Key-fact terms worth bolding where the text uses them: 4-40 characters, not a plain year or number. */
export function usableTerms(terms: string[]): string[] {
    const seen = new Set<string>();
    return terms
        .map((t) => t.trim())
        .filter((t) => t.length >= 4 && t.length <= 40 && !/^\d/.test(t))
        .filter((t) => !seen.has(t.toLowerCase()) && seen.add(t.toLowerCase()))
        .sort((a, b) => b.length - a.length);            // longest first, so "Rajya Sabha Chairman" beats "Rajya Sabha"
}

/** Split text into plain and highlighted pieces. A key term is bolded only at its first use; pass the same `used`
 *  set for the sentences of one section so a term is not bolded in every point. */
export function anchors(text: string, terms: string[] = [], used: Set<string> = new Set()): Piece[] {
    const t = usableTerms(terms);
    // Case-sensitive, so a name pattern cannot start on a lower-case word; terms match as written, in lower case
    // or with a capital first letter.
    const forms = [...new Set(t.flatMap((x) => [x, x.toLowerCase(), x[0].toUpperCase() + x.slice(1).toLowerCase()]))]
        .sort((a, b) => b.length - a.length);
    const parts = [ACT, ARTICLES, ...(forms.length ? [String.raw`\b(?:${forms.map(escape).join('|')})\b`] : []), YEAR];
    const re = new RegExp(parts.map((p) => `(${p})`).join('|'), 'g');
    const out: Piece[] = [];
    let last = 0;
    const push = (p: Piece) => {
        const prev = out[out.length - 1];
        if (p.kind === 'text' && prev?.kind === 'text') prev.text += p.text;
        else out.push(p);
    };
    for (let m = re.exec(text); m; m = re.exec(text)) {
        const [whole, act, arts, term] = m;
        if (m.index > last) push({ kind: 'text', text: text.slice(last, m.index) });
        if (act) {
            push({ kind: 'bold', text: whole });
        } else if (arts) {
            const nos = arts.match(new RegExp(ART_NO, 'g')) ?? [];
            push(nos.length === 1 ? { kind: 'article', text: whole, no: nos[0].replace(/\(\d+\)$/, '') }
                : { kind: 'bold', text: whole });
        } else if (term) {
            const key = term.toLowerCase();
            push(used.has(key) ? { kind: 'text', text: whole } : { kind: 'bold', text: whole });
            used.add(key);
        } else {
            push({ kind: 'bold', text: whole });               // a year
        }
        last = m.index + whole.length;
    }
    if (last < text.length) push({ kind: 'text', text: text.slice(last) });
    return out;
}
