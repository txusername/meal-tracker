import { sql } from './db';

/**
 * Weigh-ins the Android app copies over from Health Connect, so Briggs and the
 * coaching panel can read them. Health Connect has no muscle-mass type; lean
 * mass is the nearest it offers.
 */
const FIELDS = {
  weight_kg: [20, 400],
  body_fat_pct: [1, 75],
  lean_mass_kg: [10, 300],
  water_kg: [5, 250],
  bone_kg: [0.2, 20],
} as const;
type Field = keyof typeof FIELDS;
const NAMES = Object.keys(FIELDS) as Field[];

export type Measurement = { measured_at: string } & Record<Field, number | null>;

/** Returns an error message for bad input, or the cleaned rows. */
export function parseMeasurements(input: unknown): string | Measurement[] {
  if (!Array.isArray(input) || !input.length || input.length > 1000) return 'Send 1 to 1000 measurements';
  const byTime = new Map<string, Measurement>();
  for (const raw of input) {
    const at = new Date(raw?.measured_at);
    if (Number.isNaN(at.getTime())) return 'measured_at must be a date and time';
    const row = { measured_at: at.toISOString() } as Measurement;
    for (const f of NAMES) {
      const v = raw[f];
      if (v === null || v === undefined) {
        row[f] = null;
        continue;
      }
      const [min, max] = FIELDS[f];
      if (typeof v !== 'number' || !(v >= min && v <= max)) return `${f} must be a number from ${min} to ${max}`;
      row[f] = v;
    }
    if (NAMES.every(f => row[f] === null)) return 'Each measurement needs at least one value';
    byTime.set(row.measured_at, row);
  }
  return Array.from(byTime.values());
}

/** Safe to repeat: the same weigh-in updates its row, and a missing value never erases a saved one. */
export async function saveMeasurements(rows: Measurement[]) {
  await sql`
    INSERT INTO body_measurements AS b (measured_at, weight_kg, body_fat_pct, lean_mass_kg, water_kg, bone_kg)
    SELECT measured_at, weight_kg, body_fat_pct, lean_mass_kg, water_kg, bone_kg
    FROM jsonb_to_recordset(${JSON.stringify(rows)}::jsonb) AS x(
      measured_at timestamptz, weight_kg numeric, body_fat_pct numeric,
      lean_mass_kg numeric, water_kg numeric, bone_kg numeric
    )
    ON CONFLICT (measured_at) DO UPDATE SET
      weight_kg = COALESCE(EXCLUDED.weight_kg, b.weight_kg),
      body_fat_pct = COALESCE(EXCLUDED.body_fat_pct, b.body_fat_pct),
      lean_mass_kg = COALESCE(EXCLUDED.lean_mass_kg, b.lean_mass_kg),
      water_kg = COALESCE(EXCLUDED.water_kg, b.water_kg),
      bone_kg = COALESCE(EXCLUDED.bone_kg, b.bone_kg)
  `;
}

/** Newest first. */
export async function getMeasurements(days: number): Promise<Measurement[]> {
  const rows = await sql`
    SELECT measured_at, weight_kg, body_fat_pct, lean_mass_kg, water_kg, bone_kg
    FROM body_measurements
    WHERE measured_at > NOW() - make_interval(days => ${days})
    ORDER BY measured_at DESC
  `;
  return rows.map(r => ({
    measured_at: new Date(r.measured_at).toISOString(),
    ...(Object.fromEntries(NAMES.map(f => [f, r[f] === null ? null : Number(r[f])])) as Record<Field, number | null>),
  }));
}

export const clampDays = (v: unknown, fallback: number) =>
  Math.min(3650, Math.max(1, Math.round(Number(v)) || fallback));
