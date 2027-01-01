import { MetadataRoute } from 'next';
import { url } from '@/lib/seo';

export default function robots(): MetadataRoute.Robots {
    return {
        rules: {
            userAgent: '*',
            allow: '/',
            disallow: ['/api/', '/test/', '/results/'],
        },
        sitemap: url('/sitemap.xml'),
        host: 'www.examnation.in',
    };
}
