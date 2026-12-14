import { NextRequest, NextResponse } from 'next/server';
import { checkPin, issueDeviceToken, pinFailureResponse, SESSION_COOKIE } from '../../../lib/auth';

/**
 * PWA sign-in. A correct PIN sets an httpOnly session cookie backed by a
 * device token, so the browser is authenticated on every API call.
 */
async function signIn(pin: string | null) {
  const result = await checkPin(pin);
  if (result !== 'ok') return pinFailureResponse(result);

  const res = NextResponse.json({ valid: true });
  try {
    const token = await issueDeviceToken('PWA');
    res.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true,
      secure: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 365,
    });
  } catch {
    // device_tokens not migrated yet: PIN is still valid for the UI gate.
  }
  return res;
}

export async function POST(req: NextRequest) {
  const { pin } = await req.json().catch(() => ({ pin: null }));
  return signIn(pin);
}

/** Kept so an older cached PWA still unlocks. New code POSTs, keeping the PIN out of URLs and logs. */
export async function GET(req: NextRequest) {
  return signIn(new URL(req.url).searchParams.get('pin'));
}
