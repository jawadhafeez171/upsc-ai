// Tick-box keyboard for the Telegram story picker (see src/app/api/telegram/route.ts).

export type Button = { text: string; callback_data: string };
export type Keyboard = { inline_keyboard: Button[][] };

const TICK = '✅';
const EMPTY = '▫️';

/** Numbers of the ticked boxes; prefix 't|' is the morning shortlist, 'ut|' the editorials of a page you sent. */
export function ticked(kb: Keyboard, prefix = 't|'): number[] {
    const out: number[] = [];
    for (const row of kb.inline_keyboard)
        for (const b of row)
            if (b.callback_data.startsWith(prefix) && b.text.startsWith(TICK)) out.push(Number(b.callback_data.split('|')[2]));
    return out;
}

export function toggle(kb: Keyboard, data: string): Keyboard {
    return {
        inline_keyboard: kb.inline_keyboard.map(row => row.map(b => {
            if (b.callback_data !== data) return b;
            const n = b.text.replace(TICK, '').replace(EMPTY, '').trim();
            return { ...b, text: `${b.text.startsWith(TICK) ? EMPTY : TICK} ${n}` };
        })),
    };
}
