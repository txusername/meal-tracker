import { sql } from '../../../lib/db';
import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '../../../lib/auth';

export async function GET(req: NextRequest) {
  const denied = await requireAuth(req);
  if (denied) return denied;
  try {
    const rows = await sql`SELECT * FROM meals WHERE one_off IS NOT TRUE ORDER BY category, name`;
    return NextResponse.json(rows);
  } catch (e) {
    return NextResponse.json({ error: 'Failed to fetch meals' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const denied = await requireAuth(req);
  if (denied) return denied;
  try {
    const { name, category, calories, protein, carbs, fiber, fat, notes, one_off } = await req.json();
    const rows = await sql`
      INSERT INTO meals (name, category, calories, protein, carbs, fiber, fat, notes, one_off)
      VALUES (${name}, ${category}, ${calories}, ${protein}, ${carbs}, ${fiber}, ${fat}, ${notes}, ${one_off || false})
      RETURNING *
    `;
    return NextResponse.json(rows[0]);
  } catch (e) {
    return NextResponse.json({ error: 'Failed to create meal' }, { status: 500 });
  }
}
