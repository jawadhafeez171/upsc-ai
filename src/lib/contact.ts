/** The one address for questions, feedback and errata. */
export const CONTACT_EMAIL = 'team.examnation@gmail.com';

/** A mailto link with the subject (and optionally the body) filled in. */
export function mailto(subject: string, body?: string): string {
    const parts = [`subject=${encodeURIComponent(subject)}`];
    // Mail apps expect CRLF line breaks in a mailto body.
    if (body) parts.push(`body=${encodeURIComponent(body.replace(/\r?\n/g, '\r\n'))}`);
    return `mailto:${CONTACT_EMAIL}?${parts.join('&')}`;
}
