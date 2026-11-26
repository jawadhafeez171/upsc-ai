import { Language } from '@/types';
import { EXAMS } from '@/lib/mockData';
import kgExams from '@/data/kg/exams.json';

/**
 * Content languages follow the exam, not the whole site:
 *   central exams (UPSC, SSC, CTET, UGC-NET, banking) → English + Hindi
 *   Karnataka exams (KPSC, KEA, KSP, KARTET, GPSTR, KSET) → English + Kannada
 * English is always first and is the fallback when a translation is missing.
 * The source of truth for graph exam tags is kg/exams.yaml (`bodies`), built into src/data/kg/exams.json.
 */

export const LANGUAGE_NAMES: Record<Language, string> = { en: 'English', hi: 'हिन्दी', kn: 'ಕನ್ನಡ' };

/** Languages for a site exam (an id from EXAMS, e.g. 'upsc-cse', 'kartet'). Unknown exams get English only. */
export function languagesForExam(examId?: string | null): Language[] {
    const exam = examId ? EXAMS.find(e => e.id === examId) : undefined;
    const langs = exam?.languages?.length ? exam.languages : (['en'] as Language[]);
    return langs.includes('en') ? langs : (['en', ...langs] as Language[]);
}

const KG_EXAM_LANGS: Record<string, Language[]> = Object.fromEntries(
    (kgExams.exams as { id: string; languages: string[] }[]).map(e => [e.id, e.languages as Language[]])
);

/** Languages a knowledge graph node is needed in, from its exam_tags (graph exam IDs such as 'upsc.cse.pre.gs1'). */
export function languagesForExamTags(examTags: string[] = []): Language[] {
    const out = new Set<Language>(['en']);
    for (const t of examTags) for (const l of KG_EXAM_LANGS[t] ?? []) out.add(l);
    return (['en', 'hi', 'kn'] as Language[]).filter(l => out.has(l));
}
