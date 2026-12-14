import { sql } from './db';

/**
 * Weigh-ins the Android app copies over from Health Connect, so Briggs and the
 * coaching panel can read them. Renpho shares only weight and body fat there,
 * so lean mass (everything that isn't fat) is worked out from the two.
 */
export type Measurement = { measured_at: string; weight_kg: number | null; body_fat_pct: number | null };

const LIMITS = { weight_kg: [20, 400], body_fat_pct: [1, 75] } as const;

/** Returns an error message for bad input, or the cleaned rows. */
export function parseMeasurements(input: unknown): string | Measurement[] {
  if (!Array.isArray(input) || !input.length || input.length > 1000) return 'Send 1 to 1000 measurements';
  const byTime = new Map<string, Measurement>();
  for (const raw of input) {
    const at = new Date(raw?.measured_at);
    if (Number.isNaN(at.getTime())) return 'measured_at must be a date and time';
    const row: Measurement = { measured_at: at.toISOString(), weight_kg: null, body_fat_pct: null };
    for (const f of ['weight_kg', 'body_fat_pct'] as const) {
      const v = raw[f];
      if (v === null || v === undefined) continue;
      const [min, max] = LIMITS[f];
      if (typeof v !== 'number' || !(v >= min && v <= max)) return `${f} must be a number from ${min} to ${max}`;
      row[f] = v;
    }
    if (row.weight_kg === null && row.body_fat_pct === null) return 'Each measurement needs a weight or body fat';
    byTime.set(row.measured_at, row);
  }
  return Array.from(byTime.values());
}

/** Safe to repeat: the same weigh-in updates its row, and a missing value never erases a saved one. */
export async function saveMeasurements(rows: Measurement[]) {
  await sql`
    INSERT INTO body_measurements AS b (measured_at, weight_kg, body_fat_pct)
    SELECT measured_at, weight_kg, body_fat_pct
    FROM jsonb_to_recordset(${JSON.stringify(rows)}::jsonb)
      AS x(measured_at timestamptz, weight_kg numeric, body_fat_pct numeric)
    ON CONFLICT (measured_at) DO UPDATE SET
      weight_kg = COALESCE(EXCLUDED.weight_kg, b.weight_kg),
      body_fat_pct = COALESCE(EXCLUDED.body_fat_pct, b.body_fat_pct)
  `;
}

/** Newest first. */
export async function getMeasurements(days: number) {
  const rows = await sql`
    SELECT measured_at, weight_kg, body_fat_pct FROM body_measurements
    WHERE measured_at > NOW() - make_interval(days => ${days})
    ORDER BY measured_at DESC
  `;
  return rows.map(r => {
    const weight = r.weight_kg === null ? null : Number(r.weight_kg);
    const fat = r.body_fat_pct === null ? null : Number(r.body_fat_pct);
    return {
      measured_at: new Date(r.measured_at).toISOString(),
      weight_kg: weight,
      body_fat_pct: fat,
      lean_mass_kg: weight === null || fat === null ? null : Math.round(weight * (100 - fat)) / 100,
    };
  });
}

export const clampDays = (v: unknown, fallback: number) =>
  Math.min(3650, Math.max(1, Math.round(Number(v)) || fallback));
