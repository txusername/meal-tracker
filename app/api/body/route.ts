import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '../../../lib/auth';
import { clampDays, getMeasurements, parseMeasurements, saveMeasurements } from '../../../lib/body';

/** ?days=90 — weigh-ins, newest first. */
export async function GET(req: NextRequest) {
  const denied = await requireAuth(req);
  if (denied) return denied;
  try {
    return NextResponse.json(await getMeasurements(clampDays(req.nextUrl.searchParams.get('days'), 90)));
  } catch {
    return NextResponse.json({ error: 'Failed to fetch body measurements' }, { status: 500 });
  }
}

/** The app sends what it read from Health Connect: { measurements: [...] }. */
export async function POST(req: NextRequest) {
  const denied = await requireAuth(req);
  if (denied) return denied;
  try {
    const body = await req.json().catch(() => null);
    const rows = parseMeasurements(body?.measurements);
    if (typeof rows === 'string') return NextResponse.json({ error: rows }, { status: 400 });
    await saveMeasurements(rows);
    return NextResponse.json({ saved: rows.length });
  } catch {
    return NextResponse.json({ error: 'Failed to save body measurements' }, { status: 500 });
  }
}
