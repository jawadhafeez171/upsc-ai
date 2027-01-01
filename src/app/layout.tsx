import type { Metadata, Viewport } from 'next';
import { Plus_Jakarta_Sans, Inter, JetBrains_Mono, Noto_Sans_Kannada } from 'next/font/google';
import './globals.css';
import 'katex/dist/katex.min.css';
import Navbar from '@/components/layout/Navbar';
import ThemeProvider from '@/components/layout/ThemeProvider';
import AuthProvider from '@/components/layout/AuthProvider';
import { Analytics } from '@vercel/analytics/react';
import RotatingTagline from '@/components/layout/RotatingTagline';
import { BrandLogo } from '@/components/layout/BrandMark';
import { CONTACT_EMAIL, mailto } from '@/lib/contact';

const sansFont = Inter({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600', '700', '800'],
  variable: '--font-sans',
  display: 'swap',
});

const displayFont = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-display',
  display: 'swap',
});

const monoFont = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-mono',
  display: 'swap',
});

const kannadaFont = Noto_Sans_Kannada({
  subsets: ['kannada'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-kannada',
  display: 'swap',
});

export const viewport: Viewport = {
  themeColor: '#0F172A', // Navy
};

export const metadata: Metadata = {
  metadataBase: new URL('https://examnation.in'),
  title: {
    default: 'ExamNation · 30-Year PYQ Archive & CBT Mock Engine',
    template: '%s | ExamNation'
  },
  description: 'Official 30-year previous year question archive and authentic computer-based test simulation for UPSC Civil Services Prelims, CSAT, and State PSC examinations.',
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: '16x16 32x32 48x48' },
      { url: '/favicon.png', type: 'image/png', sizes: '192x192' }
    ],
    shortcut: '/favicon.ico',
    apple: '/apple-touch-icon.png'
  },
  keywords: ['UPSC', 'KPSC', 'KAS', 'PSI', 'PC', 'Mock Test', 'Kannada', 'Hindi', 'Civil Services', 'Exam Prep', 'ExamNation', 'PYQ Archive'],
  authors: [{ name: 'ExamNation Team' }],
  creator: 'ExamNation',
  publisher: 'ExamNation',
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  verification: {
    google: 'DyOoxL19kHBYEfJ8ICj8LZ5T_JLL54JHo1ec3P4pwF8',
  },
  openGraph: {
    type: 'website',
    locale: 'en_IN',
    url: 'https://examnation.in',
    siteName: 'ExamNation',
    title: 'ExamNation · 30-Year PYQ Archive & CBT Mock Engine',
    description: 'Official 30-year previous year question archive and authentic computer-based test simulation for UPSC Civil Services Prelims, CSAT, and State PSC examinations.',
    images: [
      {
        url: '/og-image.png',
        width: 1200,
        height: 630,
        alt: 'ExamNation.in: Prepare. Practice. Prevail.',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'ExamNation · 30-Year PYQ Archive & CBT Mock Engine',
    description: 'Official 30-year previous year question archive and authentic computer-based test simulation for UPSC Civil Services Prelims, CSAT, and State PSC examinations.',
    images: ['/og-image.png'],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html 
      lang="en" 
      suppressHydrationWarning
      className={`${sansFont.variable} ${displayFont.variable} ${monoFont.variable} ${kannadaFont.variable}`}
    >
      <body suppressHydrationWarning style={{ position: 'relative', overflowX: 'hidden' }}>
        <ThemeProvider>
          <AuthProvider>
            <Navbar />
            <main style={{ minHeight: '100vh', paddingTop: 'var(--header-h)' }}>
              {children}
            </main>
            <footer style={{
              borderTop: '1px solid var(--border)',
              padding: '40px 24px',
              background: 'var(--bg-secondary)',
            }}>
              <div style={{ maxWidth: '1080px', margin: '0 auto', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px' }}>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px', lineHeight: 1.15 }}>
                  <BrandLogo size={36} />
                  <RotatingTagline />
                </div>
                <div style={{ fontSize: '13px', color: 'var(--text-muted)', textAlign: 'center' }}>
                  © 2026 ExamNation · Previous-year papers for UPSC, KPSC, KEA and KSP exams.
                </div>
                <div style={{ display: 'flex', gap: '24px', flexWrap: 'wrap', justifyContent: 'center' }}>
                  {[
                    { href: '/exams', label: 'Exams' },
                    { href: '/current-affairs', label: 'Current Affairs' },
                    { href: '/graph', label: 'Syllabus map' },
                    { href: '/leaderboard', label: 'Leaderboard' },
                  ].map((link) => (
                    <a key={link.href} href={link.href} className="footer-link">{link.label}</a>
                  ))}
                </div>
                <div style={{ fontSize: '13px', color: 'var(--text-muted)', textAlign: 'center', lineHeight: 1.6 }}>
                  Questions, or found an error? Write to{' '}
                  <a href={mailto('ExamNation: question or correction')} className="footer-link" style={{ textDecoration: 'underline' }}>
                    {CONTACT_EMAIL}
                  </a>
                </div>
              </div>
            </footer>
          </AuthProvider>
        </ThemeProvider>
        <Analytics />
      </body>
    </html>
  );
}
