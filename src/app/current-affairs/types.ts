// Shape of src/data/currentAffairs.json, written by the content pipeline (pipelines/ca/export_site.py).

export interface CATag {
    id: string;
    en: string;
    hi: string;
    kn: string;
    primary: boolean;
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
    /** Written from headlines only: a short note, with a link to read more. */
    brief?: boolean;
    /** Representative picture; missing when no image in the library fits the note. */
    image?: CAImage | null;
    facts?: CAFact[];
    headline: string;
    digest: string;
    why: string;
    background: string;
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
