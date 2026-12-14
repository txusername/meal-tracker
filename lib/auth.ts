import { createHash, randomBytes, timingSafeEqual } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { sql } from './db';

export const SESSION_COOKIE = 'mt_session';

/**
 * While AUTH_ENFORCE is not "true", unauthenticated requests are logged but
 * still allowed. That lets this deploy go out first, the PWA, app and cron get
 * their credentials, and enforcement is switched on afterwards in Vercel.
 */
const enforcing = () => process.env.AUTH_ENFORCE === 'true';

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

function safeEqual(a: string | undefined, b: string | undefined) {
  if (!a || !b) return false;
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

function bearer(req: NextRequest) {
  const h = req.headers.get('authorization');
  return h?.startsWith('Bearer ') ? h.slice(7).trim() : null;
}

async function isLiveDeviceToken(token: string) {
  try {
    const rows = await sql`
      UPDATE device_tokens SET last_used_at = NOW()
      WHERE token_hash = ${sha256(token)} AND revoked_at IS NULL
      RETURNING id
    `;
    return rows.length > 0;
  } catch {
    return false; // table not migrated yet
  }
}

export type Caller = 'device' | 'mcp' | 'cron' | null;

/** Who is calling: the app or PWA (device token), the MCP server, or the Vercel cron. */
export async function identify(req: NextRequest): Promise<Caller> {
  const token = bearer(req);
  if (token) {
    if (safeEqual(token, process.env.MCP_AUTH_TOKEN)) return 'mcp';
    if (safeEqual(token, process.env.CRON_SECRET)) return 'cron';
    if (await isLiveDeviceToken(token)) return 'device';
  }
  const cookie = req.cookies.get(SESSION_COOKIE)?.value;
  if (cookie && (await isLiveDeviceToken(cookie))) return 'device';
  return null;
}

/**
 * Call at the top of every protected route:
 *   const denied = await requireAuth(req); if (denied) return denied;
 */
export async function requireAuth(req: NextRequest): Promise<NextResponse | null> {
  if (await identify(req)) return null;
  if (!enforcing()) {
    console.warn(`[auth] unauthenticated ${req.method} ${req.nextUrl.pathname} (allowed: AUTH_ENFORCE is off)`);
    return null;
  }
  return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
}

// ---- PIN sign-in -----------------------------------------------------------

const MAX_FAILURES = 10;
const WINDOW_MINUTES = 15;

export type PinCheck = 'ok' | 'wrong' | 'locked';

/**
 * Checks the PIN with a lockout: after 10 wrong tries in 15 minutes, every
 * try is refused until the window passes. A 4-digit PIN now mints long-lived
 * tokens, so it must not be guessable by brute force.
 */
export async function checkPin(pin: string | null | undefined): Promise<PinCheck> {
  let failures = 0;
  try {
    const rows = await sql`
      SELECT COUNT(*)::int AS n FROM auth_failures
      WHERE created_at > NOW() - make_interval(mins => ${WINDOW_MINUTES})
    `;
    failures = rows[0].n;
  } catch {
    // table not migrated yet
  }
  if (failures >= MAX_FAILURES) return 'locked';

  const expected = process.env.APP_PIN;
  if (expected && safeEqual(pin ?? '', expected)) return 'ok';

  await sql`INSERT INTO auth_failures DEFAULT VALUES`.catch(() => {});
  return 'wrong';
}

/** Creates a device token. Only its hash is stored; the raw value goes to the device once. */
export async function issueDeviceToken(deviceName: string) {
  const token = randomBytes(32).toString('base64url');
  await sql`
    INSERT INTO device_tokens (token_hash, device_name)
    VALUES (${sha256(token)}, ${deviceName.slice(0, 100)})
  `;
  return token;
}

export const pinFailureResponse = (result: Exclude<PinCheck, 'ok'>) =>
  result === 'locked'
    ? NextResponse.json({ error: 'Too many attempts. Try again in 15 minutes.' }, { status: 429 })
    : NextResponse.json({ error: 'Wrong PIN', valid: false }, { status: 401 });
