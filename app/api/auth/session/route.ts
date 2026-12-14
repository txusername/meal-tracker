import { NextRequest, NextResponse } from 'next/server';
import { identify } from '../../../../lib/auth';

/** Lets the PWA find out whether its session cookie is still good. */
export async function GET(req: NextRequest) {
  return NextResponse.json({ authenticated: (await identify(req)) !== null });
}
