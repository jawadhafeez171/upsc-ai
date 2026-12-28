// Plain text helpers for current affairs notes. No imports, so they can run anywhere (server, client, tests).

// Words before a full stop that do not end a sentence: titles, "Rs.", "No.", and single initials ("J.P. Nadda").
const NOT_AN_END = /(?:^|\s)(?:[A-Z]|[A-Z]\.[A-Z]|Rs|No|Nos|Dr|Mr|Mrs|Ms|Smt|Shri|Sh|Prof|St|Jr|Sr|Lt|Col|Gen|Gov|Hon|vs|viz|Co|Ltd|Inc|Art|Arts|Sec|Govt|approx|est)\.$/;

/** The text split into sentences. A break needs ". " followed by a capital, digit or opening quote/bracket, and is
 *  skipped after an initial or abbreviation, so "7.9 per cent", "Rs.11,000" and "J.P. Nadda" stay whole. */
export function sentences(text: string): string[] {
    const out: string[] = [];
    let start = 0;
    const re = /[.!?]["')\]]?\s+(?=["'(\[]?[A-Z0-9])/g;
    for (let m = re.exec(text); m; m = re.exec(text)) {
        const end = m.index + m[0].trimEnd().length;
        if (NOT_AN_END.test(text.slice(start, end))) continue;
        out.push(text.slice(start, end).trim());
        start = m.index + m[0].length;
    }
    const rest = text.slice(start).trim();
    if (rest) out.push(rest);
    return out;
}
