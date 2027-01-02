// Vercel cron (see vercel.json): starts the content pipeline's daily runs on time. GitHub's own schedules can start
// hours late, so these fire from here; the pipeline keeps GitHub's schedule as a backup, and ca-morning stops early
// if the day's shortlist was already sent, so a day never runs twice.
//
//   /api/cron/ca-morning        fetch + triage, then the shortlist to you   (Vercel: between 06:30 and 07:29 IST)
//   /api/cron/ca-evening-fetch  evening read of Varthabharati                (Vercel: between 20:30 and 21:29 IST)
//   /api/cron/ca-post-HHMM      the timed channel posts for slot HH:MM IST  (Vercel: within 30 minutes either side;
//                               these runs also send posts due within 30 minutes, see ca-post.yml)
//
// Vercel sends "Authorization: Bearer <CRON_SECRET>"; anything else gets 401. Environment: CRON_SECRET, plus
// GITHUB_DISPATCH_TOKEN and PIPELINE_REPO (src/lib/githubDispatch.ts); TELEGRAM_BOT_TOKEN and TELEGRAM_ADMIN_CHAT
// for the alert if GitHub refuses the start.

import { NextResponse } from 'next/server';
import { dispatch } from '@/lib/githubDispatch';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// path segment -> [repository_dispatch event, description for the alert]
const JOBS: Record<string, [string, string]> = {
    'ca-morning': ['ca-morning', 'morning run'],
    'ca-evening-fetch': ['ca-evening-fetch', 'evening Varthabharati fetch'],
    ...Object.fromEntries(['0900', '1200', '1300', '1700', '1900', '2100'].map(
        (t) => [`ca-post-${t}`, ['ca-post', `${t.slice(0, 2)}:${t.slice(2)} channel posts`]])),
};

async function alert(text: string) {
    if (!process.env.TELEGRAM_BOT_TOKEN || !process.env.TELEGRAM_ADMIN_CHAT) return;
    await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: process.env.TELEGRAM_ADMIN_CHAT, text }),
    }).catch(() => undefined);
}

export async function GET(req: Request, { params }: { params: Promise<{ job: string }> }) {
    if (!process.env.CRON_SECRET || req.headers.get('authorization') !== `Bearer ${process.env.CRON_SECRET}`) {
        return NextResponse.json({ ok: false }, { status: 401 });
    }
    const { job } = await params;
    if (!JOBS[job]) return NextResponse.json({ ok: false, error: 'unknown job' }, { status: 404 });
    const [event, what] = JOBS[job];
    const ok = await dispatch(event);
    if (!ok) await alert(`Vercel cron could not start the ${what} (GitHub dispatch failed). GitHub's own schedule will still try; or start it from the Actions tab.`);
    return NextResponse.json({ ok, job }, { status: ok ? 200 : 502 });
}
