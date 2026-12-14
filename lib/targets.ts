import { sql } from './db';

export interface MacroTargets {
  calories: number;
  protein: number;
  carbs: number;
  fiber: number;
  fat: number;
}

const FIELDS = ['calories', 'protein', 'carbs', 'fiber', 'fat'] as const;

/**
 * The one shared copy of Drew's daily targets, edited from the app, the PWA,
 * or the coaching panel via MCP. Returns null until targets have been set.
 */
export async function getTargets(): Promise<(MacroTargets & { updated_at: string; updated_by: string | null }) | null> {
  const rows = await sql`SELECT calories, protein, carbs, fiber, fat, updated_at, updated_by FROM macro_targets WHERE id = 1`;
  if (!rows.length) return null;
  const r = rows[0];
  return {
    calories: Number(r.calories), protein: Number(r.protein), carbs: Number(r.carbs),
    fiber: Number(r.fiber), fat: Number(r.fat), updated_at: r.updated_at, updated_by: r.updated_by,
  };
}

/** Validates and saves targets; returns an error message for bad input. */
export async function setTargets(input: Record<string, unknown>, updatedBy: string): Promise<string | null> {
  const t = {} as MacroTargets;
  for (const f of FIELDS) {
    const v = Number(input[f]);
    if (!Number.isFinite(v) || v < 0 || v > 20000) return `${f} must be a number between 0 and 20000`;
    t[f] = v;
  }
  await sql`
    INSERT INTO macro_targets (id, calories, protein, carbs, fiber, fat, updated_at, updated_by)
    VALUES (1, ${t.calories}, ${t.protein}, ${t.carbs}, ${t.fiber}, ${t.fat}, NOW(), ${updatedBy})
    ON CONFLICT (id) DO UPDATE SET
      calories = EXCLUDED.calories, protein = EXCLUDED.protein, carbs = EXCLUDED.carbs,
      fiber = EXCLUDED.fiber, fat = EXCLUDED.fat, updated_at = NOW(), updated_by = EXCLUDED.updated_by
  `;
  return null;
}
