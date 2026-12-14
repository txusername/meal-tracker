import { sql } from '../../../lib/db';
import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '../../../lib/auth';

export async function GET(req: NextRequest) {
  const denied = await requireAuth(req);
  if (denied) return denied;
  const results: string[] = [];

  try {
    await sql`ALTER TABLE meals ADD COLUMN IF NOT EXISTS one_off BOOLEAN DEFAULT FALSE`;
    results.push('meals.one_off: ok');
  } catch (e: any) { results.push(`meals.one_off: ${e.message}`); }

  try {
    await sql`
      CREATE TABLE IF NOT EXISTS conversations (
        id SERIAL PRIMARY KEY,
        role VARCHAR(20) NOT NULL,
        content TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT NOW()
      )
    `;
    results.push('conversations: ok');
  } catch (e: any) { results.push(`conversations: ${e.message}`); }

  try {
    await sql`
      CREATE TABLE IF NOT EXISTS push_subscriptions (
        id SERIAL PRIMARY KEY,
        endpoint TEXT UNIQUE NOT NULL,
        subscription JSONB NOT NULL,
        created_at TIMESTAMP DEFAULT NOW()
      )
    `;
    results.push('push_subscriptions: ok');
  } catch (e: any) { results.push(`push_subscriptions: ${e.message}`); }

  try {
    await sql`ALTER TABLE meal_plan DROP CONSTRAINT IF EXISTS meal_plan_plan_date_meal_slot_key`;
    results.push('meal_plan unique constraint: dropped');
  } catch (e: any) { results.push(`meal_plan unique constraint: ${e.message}`); }

  // Android app: decimal calories (e.g. 717.5). Widening INT to NUMERIC keeps every existing value.
  try {
    await sql`ALTER TABLE meals ALTER COLUMN calories TYPE NUMERIC(7,1)`;
    results.push('meals.calories: numeric');
  } catch (e: any) { results.push(`meals.calories: ${e.message}`); }

  // Android app and PWA sign-in: one row per signed-in device. Only token hashes are stored.
  try {
    await sql`
      CREATE TABLE IF NOT EXISTS device_tokens (
        id SERIAL PRIMARY KEY,
        token_hash CHAR(64) UNIQUE NOT NULL,
        device_name VARCHAR(100),
        created_at TIMESTAMP DEFAULT NOW(),
        last_used_at TIMESTAMP,
        revoked_at TIMESTAMP
      )
    `;
    results.push('device_tokens: ok');
  } catch (e: any) { results.push(`device_tokens: ${e.message}`); }

  // Wrong-PIN attempts, for the 10-tries-per-15-minutes lockout.
  try {
    await sql`CREATE TABLE IF NOT EXISTS auth_failures (id SERIAL PRIMARY KEY, created_at TIMESTAMP DEFAULT NOW())`;
    results.push('auth_failures: ok');
  } catch (e: any) { results.push(`auth_failures: ${e.message}`); }

  // Shared daily targets (single row), editable from the app, PWA and coaching panel.
  try {
    await sql`
      CREATE TABLE IF NOT EXISTS macro_targets (
        id INT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
        calories NUMERIC(7,1) NOT NULL,
        protein NUMERIC(6,1) NOT NULL,
        carbs NUMERIC(6,1) NOT NULL,
        fiber NUMERIC(6,1) NOT NULL,
        fat NUMERIC(6,1) NOT NULL,
        updated_at TIMESTAMP DEFAULT NOW(),
        updated_by VARCHAR(50)
      )
    `;
    results.push('macro_targets: ok');
  } catch (e: any) { results.push(`macro_targets: ${e.message}`); }

  // Android app push tokens, for Briggs' notifications.
  try {
    await sql`
      CREATE TABLE IF NOT EXISTS app_push_tokens (
        token VARCHAR(200) PRIMARY KEY,
        created_at TIMESTAMP DEFAULT NOW()
      )
    `;
    results.push('app_push_tokens: ok');
  } catch (e: any) { results.push(`app_push_tokens: ${e.message}`); }

  // Weigh-ins synced from Health Connect by the Android app.
  try {
    await sql`
      CREATE TABLE IF NOT EXISTS body_measurements (
        measured_at TIMESTAMPTZ PRIMARY KEY,
        weight_kg NUMERIC(6,2),
        body_fat_pct NUMERIC(5,2),
        lean_mass_kg NUMERIC(6,2),
        water_kg NUMERIC(6,2),
        bone_kg NUMERIC(5,2)
      )
    `;
    results.push('body_measurements: ok');
  } catch (e: any) { results.push(`body_measurements: ${e.message}`); }

  return NextResponse.json({ success: true, results });
}
