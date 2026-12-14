/** Hevy is only ever called from the server, so the API key never reaches a phone or browser. */

export class HevyError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

export async function fetchHevyWorkouts(page: number, pageSize: number) {
  const key = process.env.HEVY_API_KEY;
  if (!key) throw new HevyError('Hevy API key not configured', 503);
  const res = await fetch(`https://api.hevyapp.com/v1/workouts?page=${page}&pageSize=${pageSize}`, {
    headers: { 'api-key': key },
    cache: 'no-store',
  });
  // Hevy answers 404 for a page past the last one.
  if (res.status === 404 && page > 1) return { page, page_count: page - 1, workouts: [] };
  if (!res.ok) throw new HevyError(`Hevy API error: ${res.status}`, 502);
  return res.json();
}
