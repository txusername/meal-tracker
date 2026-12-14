import { NextRequest, NextResponse } from 'next/server';
import { checkPin, issueDeviceToken, pinFailureResponse } from '../../../../lib/auth';

/** Android app sign-in: trades the PIN for a device token, once per install. */
export async function POST(req: NextRequest) {
  const { pin, device_name } = await req.json().catch(() => ({}));
  const result = await checkPin(pin);
  if (result !== 'ok') return pinFailureResponse(result);

  try {
    const token = await issueDeviceToken(typeof device_name === 'string' ? device_name : 'Android app');
    return NextResponse.json({ token });
  } catch {
    return NextResponse.json({ error: 'Sign-in is not set up yet (run /api/db-migrate)' }, { status: 503 });
  }
}
