'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useAppStore } from '@/lib/store';
import { BookOpen, Newspaper, Trophy, LogIn, LogOut, Menu, X, Sun, Moon, Flame, Home, CalendarDays, Layers, Library } from 'lucide-react';
import { Language } from '@/types';
import { t } from '@/lib/i18n';
import { useTheme } from '@/components/layout/ThemeProvider';
import { BrandLogo } from './BrandMark';

const NAV_LINKS = [
    { href: '/', labelKey: 'home', icon: Home },
    { href: '/exams', labelKey: 'exams', icon: BookOpen },
    { href: '/current-affairs', labelKey: 'currentAffairs', icon: Newspaper },
    { href: '/topics', labelKey: 'topics', icon: Library },
    { href: '/leaderboard', labelKey: 'leaderboard', icon: Trophy },
];

// Phone menu shortcuts into UPSC CSE practice (the same exam the homepage CTA opens).
const PRACTICE_LINKS = [
    { href: '/exams/upsc-cse?mode=yearwise', labelKey: 'solveByYear', icon: CalendarDays },
    { href: '/exams/upsc-cse?mode=subject', labelKey: 'solveBySubject', icon: Layers },
];

const LANGS: { code: Language; label: string; name: string }[] = [
    { code: 'en', label: 'EN', name: 'English' },
    { code: 'hi', label: 'हि', name: 'हिन्दी' },
    { code: 'kn', label: 'ಕ', name: 'ಕನ್ನಡ' },
];

export default function Navbar() {
    const pathname = usePathname();
    const router = useRouter();
    const { user, logout, language, setLanguage } = useAppStore();
    const { theme, toggleTheme } = useTheme();
    const [menuOpen, setMenuOpen] = useState(false);
    const lang = language as Language;

    // Screen readers pronounce the page in the language it's shown in (Kannada / Hindi / English).
    useEffect(() => { document.documentElement.lang = language || 'en'; }, [language]);

    // Escape closes the phone menu.
    useEffect(() => {
        if (!menuOpen) return;
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenuOpen(false); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [menuOpen]);

    // Hide general navbar on CBT testing screens
    if (pathname?.startsWith('/test/')) return null;

    const isActive = (href: string) => pathname === href || (href !== '/' && !!pathname?.startsWith(href));
    const handleLogout = () => { setMenuOpen(false); logout(); router.push('/'); };
    const closeMenu = () => setMenuOpen(false);

    const langSwitch = (onPick?: () => void) => (
        <div className="site-lang" role="group" aria-label="Language">
            {LANGS.map((l) => (
                <button
                    key={l.code}
                    type="button"
                    lang={l.code}
                    title={l.name}
                    aria-pressed={language === l.code}
                    onClick={() => { setLanguage(l.code); onPick?.(); }}
                >
                    {l.label}
                </button>
            ))}
        </div>
    );

    return (
        <header className="site-header">
            <div className="site-header-inner">
                <Link href="/" className="site-logo" aria-label="ExamNation home" onClick={closeMenu}>
                    <BrandLogo size={30} priority />
                </Link>

                <nav className="site-nav" aria-label="Main">
                    {NAV_LINKS.map((link) => (
                        <Link
                            key={link.href}
                            href={link.href}
                            className="site-nav-link"
                            aria-current={isActive(link.href) ? 'page' : undefined}
                        >
                            {t(link.labelKey, lang)}
                        </Link>
                    ))}
                </nav>

                <div className="site-actions">
                    <div className="site-lang-desktop">{langSwitch()}</div>

                    <button
                        type="button"
                        onClick={toggleTheme}
                        className="site-icon-btn"
                        aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                        title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
                    >
                        {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
                    </button>

                    {user ? (
                        <>
                            <Link href="/dashboard" className="site-user" title="Your dashboard">
                                {user.streak > 0 && (
                                    <span className="site-streak hidden-mobile" title={`${user.streak}-day practice streak`}>
                                        <Flame size={13} aria-hidden="true" /> {user.streak}d
                                    </span>
                                )}
                                <span className="site-avatar" aria-hidden="true">{user.name[0].toUpperCase()}</span>
                                <span className="sr-only">Dashboard</span>
                            </Link>
                            <button type="button" onClick={handleLogout} className="site-text-btn hidden-mobile">
                                <LogOut size={15} aria-hidden="true" /> {t('logout', lang)}
                            </button>
                        </>
                    ) : (
                        <Link href="/login" className="btn btn-primary site-login">
                            <LogIn size={14} aria-hidden="true" /> {t('login', lang)}
                        </Link>
                    )}

                    <button
                        type="button"
                        onClick={() => setMenuOpen((o) => !o)}
                        className="site-icon-btn site-menu-btn"
                        aria-label={menuOpen ? 'Close menu' : 'Open menu'}
                        aria-expanded={menuOpen}
                        aria-controls="site-mobile-menu"
                    >
                        {menuOpen ? <X size={19} /> : <Menu size={19} />}
                    </button>
                </div>
            </div>

            {menuOpen && (
                <div id="site-mobile-menu" className="site-mobile-menu">
                    <nav aria-label="Main">
                        {NAV_LINKS.map((link) => {
                            const Icon = link.icon;
                            return (
                                <Link
                                    key={link.href}
                                    href={link.href}
                                    onClick={closeMenu}
                                    className="site-mobile-link"
                                    aria-current={isActive(link.href) ? 'page' : undefined}
                                >
                                    <Icon size={17} aria-hidden="true" /> {t(link.labelKey, lang)}
                                </Link>
                            );
                        })}
                    </nav>

                    <div className="site-mobile-section">
                        <span className="site-mobile-label">{t('practiceUpsc', lang)}</span>
                        {PRACTICE_LINKS.map((link) => {
                            const Icon = link.icon;
                            return (
                                <Link key={link.href} href={link.href} onClick={closeMenu} className="site-mobile-link">
                                    <Icon size={17} aria-hidden="true" /> {t(link.labelKey, lang)}
                                </Link>
                            );
                        })}
                    </div>

                    {!user && (
                        <div className="site-mobile-row">
                            <span className="site-mobile-hint">{t('loginToSave', lang)}</span>
                            <Link href="/login" onClick={closeMenu} className="btn btn-primary site-login">
                                <LogIn size={14} aria-hidden="true" /> {t('login', lang)}
                            </Link>
                        </div>
                    )}

                    <div className="site-mobile-row">
                        <span className="site-mobile-label">Language / भाषा / ಭಾಷೆ</span>
                        {langSwitch(closeMenu)}
                    </div>

                    {user && (
                        <div className="site-mobile-row">
                            <span className="site-mobile-user">
                                <span className="site-avatar" aria-hidden="true">{user.name[0].toUpperCase()}</span>
                                <span>
                                    <strong>{user.name}</strong>
                                    <small>{user.xp} XP</small>
                                </span>
                            </span>
                            <button type="button" onClick={handleLogout} className="site-text-btn">
                                <LogOut size={15} aria-hidden="true" /> {t('logout', lang)}
                            </button>
                        </div>
                    )}
                </div>
            )}
        </header>
    );
}
