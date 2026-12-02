import Image from 'next/image';

/**
 * ExamNation brand. The mark is public/logo-icon.webp (the open book), built from
 * brand/logo-master.png by scripts/build-brand-assets.js. The wordmark is live text,
 * so it stays sharp at any size and follows the light/dark theme without a second image.
 */

/** Book icon on its own, square. */
export default function BrandMark({ size = 34, priority = false }: { size?: number; priority?: boolean }) {
    return (
        <Image
            src="/logo-icon.webp"
            alt=""
            aria-hidden="true"
            width={size}
            height={size}
            unoptimized
            priority={priority}
            style={{ display: 'block', flexShrink: 0 }}
        />
    );
}

/** "ExamNation.in" wordmark: Exam in the text colour, Nation in primary blue, ".in" at half height. */
export function BrandWordmark({ fontSize = 20 }: { fontSize?: number }) {
    return (
        <span className="brand-wordmark" style={{ fontSize }}>
            <span className="brand-wordmark-exam">Exam</span>
            <span className="brand-wordmark-nation">Nation</span>
            <span className="brand-wordmark-tld">.in</span>
        </span>
    );
}

/** Full logo: book icon + wordmark. `size` is the icon's height in px. */
export function BrandLogo({ size = 32, priority = false }: { size?: number; priority?: boolean }) {
    return (
        <span className="brand-logo" style={{ gap: Math.round(size * 0.22) }}>
            <BrandMark size={size} priority={priority} />
            <BrandWordmark fontSize={Math.round(size * 0.66)} />
        </span>
    );
}
