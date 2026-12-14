import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '../../../lib/auth';
import { fetchHevyWorkouts, HevyError } from '../../../lib/hevy';

/** ?page=1 — ten workouts a page, trimmed to what the app shows. */
export async function GET(req: NextRequest) {
  const denied = await requireAuth(req);
  if (denied) return denied;

  const page = Number(req.nextUrl.searchParams.get('page') ?? 1);
  if (!Number.isInteger(page) || page < 1) {
    return NextResponse.json({ error: 'page must be a positive whole number' }, { status: 400 });
  }
  try {
    const data = await fetchHevyWorkouts(page, 10);
    return NextResponse.json({
      page,
      page_count: data.page_count ?? page,
      workouts: (data.workouts ?? []).map((w: any) => ({
        id: w.id,
        title: w.title,
        notes: w.description || null,
        start_time: w.start_time,
        end_time: w.end_time,
        exercises: (w.exercises ?? []).map((e: any) => ({
          title: e.title,
          notes: e.notes || null,
          sets: (e.sets ?? []).map((s: any) => ({
            type: s.type,
            weight_kg: s.weight_kg ?? null,
            reps: s.reps ?? null,
            distance_meters: s.distance_meters ?? null,
            duration_seconds: s.duration_seconds ?? null,
            rpe: s.rpe ?? null,
          })),
        })),
      })),
    });
  } catch (e) {
    if (e instanceof HevyError) return NextResponse.json({ error: e.message }, { status: e.status });
    return NextResponse.json({ error: 'Failed to fetch workouts' }, { status: 502 });
  }
}
