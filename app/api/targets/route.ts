import { NextRequest, NextResponse } from 'next/server';
import { identify, requireAuth } from '../../../lib/auth';
import { getTargets, setTargets } from '../../../lib/targets';

/** 204 when no targets have been set yet, so clients can prompt for them. */
export async function GET(req: NextRequest) {
  const denied = await requireAuth(req);
  if (denied) return denied;
  try {
    const targets = await getTargets();
    return targets ? NextResponse.json(targets) : new NextResponse(null, { status: 204 });
  } catch {
    return NextResponse.json({ error: 'Failed to fetch targets' }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  const denied = await requireAuth(req);
  if (denied) return denied;
  try {
    const error = await setTargets(await req.json(), (await identify(req)) === 'mcp' ? 'coaching panel' : 'app');
    if (error) return NextResponse.json({ error }, { status: 400 });
    return NextResponse.json(await getTargets());
  } catch {
    return NextResponse.json({ error: 'Failed to save targets' }, { status: 500 });
  }
}
