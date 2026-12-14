import { neon } from '@neondatabase/serverless';

export const sql = neon(process.env.DATABASE_URL!);

export interface Meal {
  id: number; name: string; category: string;
  calories: number; protein: number; carbs: number; fiber: number; fat: number; notes?: string;
}

export const MEAL_SLOTS = [
  { key: 'breakfast', label: 'Breakfast', emoji: '🌅' },
  { key: 'pre_workout', label: 'Pre-Workout', emoji: '⚡' },
  { key: 'post_workout', label: 'Post-Workout', emoji: '💪' },
  { key: 'lunch', label: 'Lunch', emoji: '☀️' },
  { key: 'dinner', label: 'Dinner', emoji: '🌙' },
  { key: 'snack', label: 'Snack', emoji: '🥜' },
];

// Macro targets live in the macro_targets table (see lib/targets.ts), not in code.
