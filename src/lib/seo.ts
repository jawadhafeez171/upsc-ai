// One place for the site's address and the structured data (schema.org JSON-LD) that helps search engines
// understand the site's sections. The site's main address is https://www.examnation.in (examnation.in redirects to it).

export const SITE_URL = 'https://www.examnation.in';
export const SITE_NAME = 'ExamNation';

export const url = (path: string) => `${SITE_URL}${path.startsWith('/') ? path : `/${path}`}`;

export function organizationLd() {
    return {
        '@context': 'https://schema.org',
        '@type': 'Organization',
        name: SITE_NAME,
        url: SITE_URL,
        logo: url('/favicon.png'),
    };
}

export function websiteLd() {
    return {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: SITE_NAME,
        alternateName: 'examnation.in',
        url: SITE_URL,
    };
}

/** Breadcrumbs, e.g. [['Syllabus topics', '/topics'], ['Polity', '/topics#polity'], ['Preamble', '/topics/x']]. */
export function breadcrumbLd(trail: [name: string, path: string][]) {
    return {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [['Home', '/'] as [string, string], ...trail].map(([name, path], i) => ({
            '@type': 'ListItem', position: i + 1, name, item: url(path),
        })),
    };
}
