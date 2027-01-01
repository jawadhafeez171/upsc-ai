// Telegram webhook for the current affairs bot (@dailyCA1_bot).
//
// The content pipeline (a GitHub repo) sends you a shortlist each morning with tick-box buttons. This route answers
// the taps: it flips a tick by editing the buttons (the tick state lives in the buttons, so nothing is stored here),
// and on Done / Publish it starts the pipeline's GitHub workflow with a repository_dispatch.
//
// Button codes (callback_data):  t|date|n  toggle story n   d|date  done (write up the ticked stories)
//                                x|date    skip the day      p|date  publish   c|date  cancel publishing
//
// Only updates that carry Telegram's secret header, and only taps from TELEGRAM_ADMIN_CHAT, are acted on.
// Environment (Vercel project settings): TELEGRAM_BOT_TOKEN, TELEGRAM_ADMIN_CHAT, TELEGRAM_WEBHOOK_SECRET,
// GITHUB_DISPATCH_TOKEN (fine-grained token: the pipeline repo, Contents read/write), PIPELINE_REPO ("owner/name").

import { NextResponse } from 'next/server';
import { type Keyboard, ticked, toggle } from '@/lib/telegramKeyboard';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function tg(method: string, body: Record<string, unknown>) {
    const r = await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/${method}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
    });
    return r.json().catch(() => ({}));
}

async function dispatch(eventType: string, payload: Record<string, unknown>) {
    const r = await fetch(`https://api.github.com/repos/${process.env.PIPELINE_REPO}/dispatches`, {
        method: 'POST',
        headers: {
            Authorization: `Bearer ${process.env.GITHUB_DISPATCH_TOKEN}`,
            Accept: 'application/vnd.github+json',
            'X-GitHub-Api-Version': '2022-11-28',
        },
        body: JSON.stringify({ event_type: eventType, client_payload: payload }),
    });
    return r.status === 204;
}

export async function POST(req: Request) {
    if (!process.env.TELEGRAM_WEBHOOK_SECRET ||
        req.headers.get('x-telegram-bot-api-secret-token') !== process.env.TELEGRAM_WEBHOOK_SECRET) {
        return NextResponse.json({ ok: false }, { status: 401 });
    }
    const update = await req.json().catch(() => null);
    const cq = update?.callback_query;
    if (!cq) return NextResponse.json({ ok: true });          // plain messages are ignored

    const admin = String(process.env.TELEGRAM_ADMIN_CHAT ?? '');
    if (String(cq.from?.id) !== admin) {
        await tg('answerCallbackQuery', { callback_query_id: cq.id, text: 'Not allowed.' });
        return NextResponse.json({ ok: true });
    }
    const data: string = cq.data ?? '';
    const [kind, date] = data.split('|');
    const chat_id = cq.message?.chat?.id;
    const message_id = cq.message?.message_id;
    const kb: Keyboard | undefined = cq.message?.reply_markup;

    if (kind === 't' && kb) {
        const next = toggle(kb, data);
        await tg('editMessageReplyMarkup', { chat_id, message_id, reply_markup: next });
        await tg('answerCallbackQuery', { callback_query_id: cq.id, text: `${ticked(next).length} ticked` });
    } else if (kind === 'd' && kb) {
        const picks = ticked(kb);
        if (picks.length === 0) {
            await tg('answerCallbackQuery', { callback_query_id: cq.id, text: 'Tick at least one story.' });
        } else {
            const ok = await dispatch('ca-picked', { date, picks: picks.join(',') });
            await tg('answerCallbackQuery', { callback_query_id: cq.id, text: ok ? 'Started' : 'Could not start' });
            await tg('editMessageText', {
                chat_id, message_id,
                text: ok ? `Writing up ${picks.length} stories for ${date}: ${picks.join(', ')}. ` +
                           'You will get the preview here when it is done.'
                         : 'Could not start the write-up (GitHub dispatch failed). Tap Done again, or check the token.',
                reply_markup: ok ? undefined : kb,
            });
        }
    } else if (kind === 'x') {
        await tg('answerCallbackQuery', { callback_query_id: cq.id, text: 'Skipped' });
        await tg('editMessageText', { chat_id, message_id, text: `Skipped ${date}: nothing will be written up.` });
    } else if (kind === 'p') {
        const ok = await dispatch('ca-publish', { date });
        await tg('answerCallbackQuery', { callback_query_id: cq.id, text: ok ? 'Publishing' : 'Could not start' });
        await tg('editMessageText', {
            chat_id, message_id,
            text: ok ? `Publishing ${date}: pushing the site, waiting for the deploy, then posting to both channels.`
                     : 'Could not start publishing (GitHub dispatch failed).',
            reply_markup: ok ? undefined : kb,
        });
    } else if (kind === 'c') {
        await tg('answerCallbackQuery', { callback_query_id: cq.id, text: 'Cancelled' });
        await tg('editMessageText', { chat_id, message_id, text: `Not published: ${date}.` });
    } else {
        await tg('answerCallbackQuery', { callback_query_id: cq.id });
    }
    return NextResponse.json({ ok: true });
}
