import { sql } from '../../../../lib/db';
import { requireAuth } from '../../../../lib/auth';
import { NextRequest, NextResponse } from 'next/server';

/** Removes one item from the plan, leaving anything else in the same slot. */
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const denied = await requireAuth(req);
  if (denied) return denied;
  try {
    const { id } = await params;
    const rows = await sql`DELETE FROM meal_plan WHERE id = ${parseInt(id)} RETURNING id`;
    if (!rows.length) return NextResponse.json({ error: 'Plan item not found' }, { status: 404 });
    return NextResponse.json({ success: true });
  } catch (e) {
    return NextResponse.json({ error: 'Failed to delete' }, { status: 500 });
  }
}
