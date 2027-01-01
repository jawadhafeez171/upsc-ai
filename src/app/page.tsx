import type { Metadata } from 'next';
import JsonLd from '@/components/JsonLd';
import { organizationLd, websiteLd } from '@/lib/seo';
import HomeClient from './HomeClient';

export const metadata: Metadata = {
    alternates: { canonical: '/' },
};

export default function HomePage() {
    return (
        <>
            <JsonLd data={[organizationLd(), websiteLd()]} />
            <HomeClient />
        </>
    );
}
