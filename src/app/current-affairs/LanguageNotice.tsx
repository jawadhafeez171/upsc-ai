'use client';
import { useAppStore } from '@/lib/store';
import styles from './ca.module.css';

const TEXT = {
    hi: 'ये नोट्स अभी केवल अंग्रेज़ी में हैं। पाठ्यक्रम के विषयों के नाम हिन्दी में दिखाए गए हैं।',
    kn: 'ಈ ಟಿಪ್ಪಣಿಗಳು ಸದ್ಯಕ್ಕೆ ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿ ಮಾತ್ರ ಇವೆ. ಪಠ್ಯಕ್ರಮದ ವಿಷಯಗಳ ಹೆಸರುಗಳನ್ನು ಕನ್ನಡದಲ್ಲಿ ತೋರಿಸಲಾಗಿದೆ.',
} as const;

/** Shown when the site language is Hindi or Kannada: the notes themselves are English for now. */
export default function LanguageNotice() {
    const { language } = useAppStore();
    if (language !== 'hi' && language !== 'kn') return null;
    return <p className={styles.notice} lang={language}>{TEXT[language]}</p>;
}
