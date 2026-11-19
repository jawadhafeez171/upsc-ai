/**
 * ExamNation mark: an "E" drawn as answer lines on an indigo tile, with the
 * middle line ending in a filled saffron OMR bubble. Keep in sync with
 * public/logo-mark.svg (used for the favicon).
 */
export default function BrandMark({ size = 34 }: { size?: number }) {
    return (
        <svg
            width={size}
            height={size}
            viewBox="0 0 32 32"
            aria-hidden="true"
            focusable="false"
            style={{ display: 'block', flexShrink: 0 }}
        >
            <rect width="32" height="32" rx="8" fill="#1E1B4B" />
            <rect x="8.5" y="7.5" width="3.6" height="17" rx="1.2" fill="#FFFFFF" />
            <rect x="8.5" y="7.5" width="15" height="3.6" rx="1.2" fill="#FFFFFF" />
            <rect x="8.5" y="14.2" width="7.5" height="3.6" rx="1.2" fill="#FFFFFF" />
            <rect x="8.5" y="20.9" width="15" height="3.6" rx="1.2" fill="#FFFFFF" />
            <circle cx="21.3" cy="16" r="3.1" fill="#F97316" />
        </svg>
    );
}

/** "ExamNation" wordmark, two-tone. */
export function BrandWordmark({ fontSize = 18 }: { fontSize?: number }) {
    return (
        <div style={{ fontSize: `${fontSize}px`, fontWeight: 900, letterSpacing: '-0.5px', whiteSpace: 'nowrap' }}>
            <span style={{ color: 'var(--text-primary)' }}>Exam</span>
            <span style={{ color: 'var(--brand-orange)' }}>Nation</span>
        </div>
    );
}
