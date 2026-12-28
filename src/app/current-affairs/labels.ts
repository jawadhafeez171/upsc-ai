// Labels and date formatting shared by the server pages and the client list.
// Keep this file free of the notes data: anything imported here is sent to the browser.

export const EXAM_LABELS: Record<string, string> = {
    upsc: 'UPSC', kas: 'KAS', kpsc_other: 'Karnataka exams', epfo: 'EPFO', capf: 'CAPF', teaching: 'Teaching',
};

export type Track = 'central' | 'karnataka' | 'editorial';

export const TRACK_LABELS: Record<Track, string> = {
    central: 'Central exams', karnataka: 'Karnataka', editorial: 'Editorials',
};

export function formatDate(iso: string, style: 'long' | 'short' | 'full' = 'long'): string {
    const d = new Date(iso + 'T00:00:00');
    if (isNaN(d.getTime())) return iso;
    const opts: Intl.DateTimeFormatOptions =
        style === 'full' ? { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }
            : style === 'short' ? { day: 'numeric', month: 'short' }
                : { day: 'numeric', month: 'short', year: 'numeric' };
    return d.toLocaleDateString('en-IN', opts);
}
