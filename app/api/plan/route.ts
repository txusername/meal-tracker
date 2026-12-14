import { sql } from '../../../lib/db';
import { requireAuth } from '../../../lib/auth';
import { NextRequest, NextResponse } from 'next/server';

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Sunday-to-Saturday week containing `date` (YYYY-MM-DD), computed in UTC so it never shifts a day. */
function sundayWeek(date: string): [string, string] {
  const d = new Date(`${date}T00:00:00Z`);
  const sunday = new Date(d);
  sunday.setUTCDate(d.getUTCDate() - d.getUTCDay());
  const saturday = new Date(sunday);
  saturday.setUTCDate(sunday.getUTCDate() + 6);
  return [sunday.toISOString().slice(0, 10), saturday.toISOString().slice(0, 10)];
}

/**
 * ?date=YYYY-MM-DD            one day
 * ?date=YYYY-MM-DD&week=true  the Sunday-to-Saturday week containing it
 * ?start=YYYY-MM-DD&end=...   any inclusive range
 */
export async function GET(req: NextRequest) {
  const denied = await requireAuth(req);
  if (denied) return denied;
  try {
    const { searchParams } = new URL(req.url);
    const date = searchParams.get('date') || new Date().toISOString().split('T')[0];

    let startDate = searchParams.get('start') || date;
    let endDate = searchParams.get('end') || startDate;
    if (searchParams.get('week') === 'true') [startDate, endDate] = sundayWeek(date);

    if (!DATE.test(startDate) || !DATE.test(endDate)) {
      return NextResponse.json({ error: 'Dates must be YYYY-MM-DD' }, { status: 400 });
    }

    const rows = await sql`
      SELECT mp.*,
        m.name, m.category, m.calories, m.protein, m.carbs, m.fiber, m.fat, m.notes
      FROM meal_plan mp
      JOIN meals m ON mp.meal_id = m.id
      WHERE mp.plan_date BETWEEN ${startDate} AND ${endDate}
      ORDER BY mp.plan_date, mp.meal_slot, mp.id
    `;
    return NextResponse.json(rows);
  } catch (e) {
    return NextResponse.json({ error: 'Failed to fetch plan' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const denied = await requireAuth(req);
  if (denied) return denied;
  try {
    const { plan_date, meal_slot, meal_id } = await req.json();
    const rows = await sql`
      INSERT INTO meal_plan (plan_date, meal_slot, meal_id)
      VALUES (${plan_date}, ${meal_slot}, ${meal_id})
      RETURNING *
    `;
    return NextResponse.json(rows[0]);
  } catch (e) {
    return NextResponse.json({ error: 'Failed to set meal plan' }, { status: 500 });
  }
}

/** Clears every item in a slot. To remove one item, DELETE /api/plan/{id}. */
export async function DELETE(req: NextRequest) {
  const denied = await requireAuth(req);
  if (denied) return denied;
  try {
    const { plan_date, meal_slot } = await req.json();
    await sql`DELETE FROM meal_plan WHERE plan_date = ${plan_date} AND meal_slot = ${meal_slot}`;
    return NextResponse.json({ success: true });
  } catch (e) {
    return NextResponse.json({ error: 'Failed to delete' }, { status: 500 });
  }
}
