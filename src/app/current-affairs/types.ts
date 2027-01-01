// Shape of src/data/currentAffairs.json, written by the content pipeline (pipelines/ca/export_site.py).

export interface CATag {
    id: string;
    en: string;
    hi: string;
    kn: string;
    primary: boolean;
    /** The static topic page this tag belongs to ('' or missing when the topic has no page yet). */
    topic?: string;
}

/** The static topic behind the story, taken from its topic page (src/data/topics). Not yet reviewed. */
export interface CAConcept {
    id: string;
    label: string;
    summary: string;
    points: string[];
    draft: boolean;
}

export interface CAMains {
    id: string;
    no: string;
    label: string;
    points: string[];
}

export interface CAMcq {
    stem: string;
    options: string[];
    answer: number;
    explanation: string;
}

export interface CASource {
    name: string;
    title?: string;
    link: string;
    official: boolean;
}

export interface CAFact {
    label: string;
    value: string;
}

/** A picture from the image library that fits the topic; an illustration, not a photo of the event. */
export interface CAImage {
    url: string;
    alt: string;
    topic: string;
}

export interface CAItem {
    id: string;
    date: string;
    subject: string;
    subject_label: string;
    relevance: 'high' | 'medium' | 'low';
    exams: string[];
    /** Note type (scheme, legislation, judgment, ...); missing on notes written before types existed. */
    type?: string;
    type_label?: string;
    /** central | karnataka | editorial; missing on notes exported before tracks existed. */
    track?: 'central' | 'karnataka' | 'editorial';
    /** Editorials only: the counter-arguments, in our own words. */
    other_view?: string;
    /** Editorial topic: a subscriber-only editorial known only by headline and topic; the note is our own analysis
     *  of the issue, never a summary of the paper's view. */
    own_analysis?: boolean;
    /** Written from headlines only: a short note, with a link to read more. */
    brief?: boolean;
    /** Representative picture; missing when no image in the library fits the note. */
    image?: CAImage | null;
    facts?: CAFact[];
    headline: string;
    /** One-sentence gist; missing or '' on notes written before it existed. */
    summary_line?: string;
    digest: string;
    /** Specific facts a Prelims question could test (newer notes). */
    prelims?: string[];
    /** The GS Mains theme and debate (newer notes; older notes use `why`). */
    mains_text?: string;
    /** Next stage of an unfinished story; '' when none. */
    what_next?: string;
    /** Older notes: "Why it matters" and a model-written background. */
    why: string;
    background: string;
    concept?: CAConcept | null;
    tags: CATag[];
    mains: CAMains[];
    mcqs: CAMcq[];
    sources: CASource[];
    official: boolean;
}

export interface CADay {
    date: string;
    items: CAItem[];
}
