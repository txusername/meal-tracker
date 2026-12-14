import webPush from 'web-push';
import { sql } from './db';

type Counts = { sent: number; failed: number };

async function sendWebPush(title: string, body: string): Promise<Counts> {
  const subject = process.env.VAPID_SUBJECT;
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!subject || !publicKey || !privateKey) return { sent: 0, failed: 0 };
  webPush.setVapidDetails(subject, publicKey, privateKey);

  const subs = await sql`SELECT subscription FROM push_subscriptions`;
  const payload = JSON.stringify({ title, body });
  const results = await Promise.allSettled(
    subs.map((row: any) => webPush.sendNotification(row.subscription as webPush.PushSubscription, payload))
  );
  return {
    sent: results.filter(r => r.status === 'fulfilled').length,
    failed: results.filter(r => r.status === 'rejected').length,
  };
}

/** Android app, through Expo's push service. Tokens for uninstalled apps are dropped. */
async function sendAppPush(title: string, body: string): Promise<Counts> {
  const tokens = (await sql`SELECT token FROM app_push_tokens`).map(r => r.token as string);
  if (!tokens.length) return { sent: 0, failed: 0 };

  const res = await fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(
      tokens.map(to => ({ to, title, body, priority: 'high', channelId: 'briggs', data: { url: '/briggs' } }))
    ),
  });
  if (!res.ok) throw new Error(`Expo push service returned ${res.status}`);

  const { data } = (await res.json()) as {
    data: { status: 'ok' | 'error'; message?: string; details?: { error?: string } }[];
  };
  let sent = 0;
  for (const [i, ticket] of Array.from(data.entries())) {
    if (ticket.status === 'ok') sent++;
    else {
      console.error(`[push] app notification refused: ${ticket.details?.error ?? ticket.message}`);
      if (ticket.details?.error === 'DeviceNotRegistered') {
        await sql`DELETE FROM app_push_tokens WHERE token = ${tokens[i]}`;
      }
    }
  }
  return { sent, failed: data.length - sent };
}

/** Notifies the website and the app. One channel failing never blocks the other. */
export async function sendPushToAll(title: string, body: string) {
  const results = await Promise.allSettled([sendWebPush(title, body), sendAppPush(title, body)]);
  const total = { sent: 0, failed: 0 };
  for (const r of results) {
    if (r.status === 'fulfilled') {
      total.sent += r.value.sent;
      total.failed += r.value.failed;
    } else {
      console.error('[push]', r.reason);
      total.failed++;
    }
  }
  return total;
}
