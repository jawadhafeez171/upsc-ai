import Image from 'next/image';

/**
 * ExamNation brand assets, generated from the master logo (brand/logo-master.png):
 *   public/logo.webp       full logo (book + "ExamNation.in"), for light backgrounds
 *   public/logo-dark.webp  same, with light "Exam" text, for dark backgrounds
 *   public/logo-icon.webp  book icon only (also the source of the favicons)
 */

/** Book icon on its own, square. */
export default function BrandMark({ size = 34 }: { size?: number }) {
    return (
        <Image
            src="/logo-icon.webp"
            alt=""
            aria-hidden="true"
            width={size}
            height={size}
            unoptimized
            style={{ display: 'block', flexShrink: 0 }}
        />
    );
}

const LOGO_RATIO = 568 / 96;

/** Full logo. Swaps to the dark variant under [data-theme="dark"]. */
export function BrandLogo({ height = 30, priority = false }: { height?: number; priority?: boolean }) {
    const width = Math.round(height * LOGO_RATIO);
    const common = { width, height, unoptimized: true, priority, style: { height, width: 'auto' } } as const;
    return (
        <span className="brand-logo" style={{ display: 'inline-flex', lineHeight: 0 }}>
            <Image src="/logo.webp" alt="ExamNation" className="brand-logo-light" {...common} />
            <Image src="/logo-dark.webp" alt="ExamNation" className="brand-logo-dark" {...common} />
        </span>
    );
}
