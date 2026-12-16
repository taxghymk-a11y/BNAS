import type { IncomingMessage, ServerResponse } from 'node:http';
import { createServerApp } from '../server.ts';

let appPromise: ReturnType<typeof createServerApp> | null = null;

function getApp() {
  if (!appPromise) {
    appPromise = createServerApp({ enableSockets: false });
  }
  return appPromise;
}

type VercelReq = IncomingMessage & {
  url?: string;
  body?: unknown;
  _body?: boolean;
};

export default async function handler(req: VercelReq, res: ServerResponse) {
  try {
    const rawUrl = req.url || '/api/health';
    const parsed = new URL(rawUrl, 'http://localhost');
    const rewrittenPath = parsed.searchParams.get('__path');
    if (rewrittenPath !== null) {
      parsed.searchParams.delete('__path');
      const qs = parsed.searchParams.toString();
      req.url = `/api/${rewrittenPath.replace(/^\/+/, '')}${qs ? `?${qs}` : ''}`;
    }

    // If Vercel pre-parsed req.body before invoking the handler, tell express.json() not to re-read the stream
    if (req.body !== undefined && req._body === undefined) {
      req._body = true;
    }

    const { app } = await getApp();
    return app(req as never, res as never);
  } catch (err) {
    console.error('Vercel API handler error:', err);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json');
    res.end(
      JSON.stringify({
        error: err instanceof Error ? err.message : 'Internal server error',
      })
    );
  }
}
