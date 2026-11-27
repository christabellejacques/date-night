import 'server-only';
import { ZodError } from 'zod';

/** An error whose message is safe to show to the user. */
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Thrown when an environment variable is missing; the message tells the owner what to set. */
export class ConfigError extends HttpError {
  constructor(message: string) {
    super(500, message);
  }
}

export function json(data: unknown, status = 200): Response {
  return Response.json(data, { status, headers: { 'cache-control': 'no-store' } });
}

export function errorResponse(e: unknown): Response {
  if (e instanceof ZodError) {
    return json({ error: e.issues[0]?.message ?? 'Invalid request' }, 400);
  }
  if (e instanceof HttpError) return json({ error: e.message }, e.status);
  console.error(e);
  return json({ error: 'Something went wrong on the server' }, 500);
}

export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new HttpError(400, 'Request body must be JSON');
  }
}
