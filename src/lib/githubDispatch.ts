// Starts a workflow in the content pipeline repo (repository_dispatch). Used by the Telegram webhook (button taps)
// and the Vercel cron (daily runs). Environment: GITHUB_DISPATCH_TOKEN (fine-grained token: the pipeline repo,
// Contents read/write), PIPELINE_REPO ("owner/name").

export async function dispatch(eventType: string, payload: Record<string, unknown> = {}): Promise<boolean> {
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
