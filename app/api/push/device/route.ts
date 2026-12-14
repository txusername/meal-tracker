import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '../../../../lib/auth';
import { sql } from '../../../../lib/db';

const EXPO_TOKEN = /^Expo(nent)?PushToken\[[^\]]+\]$/;

/** The Android app registers here for Briggs' notifications, and again whenever its token changes. */
export async function POST(req: NextRequest) {
  const denied = await requireAuth(req);
  if (denied) return denied;
  try {
    const { token } = await req.json();
    if (typeof token !== 'string' || !EXPO_TOKEN.test(token)) {
      return NextResponse.json({ error: 'Invalid push token' }, { status: 400 });
    }
    await sql`INSERT INTO app_push_tokens (token) VALUES (${token}) ON CONFLICT (token) DO NOTHING`;
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'Failed to register for notifications' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const denied = await requireAuth(req);
  if (denied) return denied;
  try {
    const { token } = await req.json();
    await sql`DELETE FROM app_push_tokens WHERE token = ${String(token)}`;
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'Failed to turn off notifications' }, { status: 500 });
  }
}
