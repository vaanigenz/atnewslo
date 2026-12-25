import { z } from "zod";
import { getSupabaseAdmin } from "./supabase";
import { sendNotification } from "web-push";

const enabledProviders = new Set([
  "fcm.googleapis.com",
  "updates.push.services.mozilla.com",
  "web.push.apple.com",
  "wns.notify.windows.com",
]);
export const subscription = z.object({
  endpoint: z
    .string()
    .url()
    .max(2048)
    .refine((value) => {
      try {
        const u = new URL(value);
        return (
          u.protocol === "https:" && !u.port && !u.username && !u.password && enabledProviders.has(u.hostname)
        );
      } catch {
        return false;
      }
    }),
  keys: z.object({ auth: z.string().regex(/^[\w-]{22}$/), p256dh: z.string().regex(/^[\w-]{87}$/) }),
});
export function vapid() {
  const publicKey = process.env.NEXT_PUBLIC_WEB_PUSH_KEY,
    privateKey = process.env.WEB_PUSH_PRIVATE_KEY,
    subject = process.env.WEB_PUSH_CONTACT;
  return publicKey && privateKey && subject ? { publicKey, privateKey, subject } : null;
}
export async function notifyWeb(
  db: NonNullable<ReturnType<typeof getSupabaseAdmin>>,
  mandal: string,
  message: string,
) {
  const vapidDetails = vapid();
  let attempted = 0,
    accepted = 0,
    after = "";
  if (!vapidDetails) return { attempted, accepted };
  for (;;) {
    let query = db.from("browser_alerts").select("id,endpoint,keys").order("id").limit(50);
    if (after) query = query.gt("id", after);
    if (mandal !== "all") query = query.in("mandal_id", ["all", mandal]);
    const { data, error } = await query;
    if (error) throw Error("Browser alert storage unavailable");
    if (!data?.length) break;
    after = data[data.length - 1].id;
    await Promise.all(
      data.map(async (row) => {
        const checked = subscription.safeParse(row);
        if (!checked.success) return;
        attempted++;
        try {
          await sendNotification(checked.data, message, { vapidDetails, TTL: 3600, timeout: 7000 });
          accepted++;
        } catch (e) {
          if ([410, 404].includes((e as { statusCode: number }).statusCode))
            await db.from("browser_alerts").delete().eq("id", row.id);
        }
      }),
    );
    if (data.length < 50) break;
  }
  return { attempted, accepted };
}
