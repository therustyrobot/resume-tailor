import { after, NextResponse } from "next/server";
import { checkWebhookToken } from "@/lib/auth";
import { newJob, processJob, appUrl } from "@/lib/pipeline";
import { saveJob } from "@/lib/store";

export const maxDuration = 300;

/**
 * POST /api/webhook  (Authorization: Bearer <WEBHOOK_SECRET>, or ?token=)
 * Body: JSON {url?, text?}, form data with the same fields, or plain text
 * (a bare URL is treated as a url, anything else as listing text).
 */
export async function POST(req: Request) {
  const u = new URL(req.url);
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? u.searchParams.get("token");
  if (!checkWebhookToken(token)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  let url: string | undefined, text: string | undefined;
  const type = req.headers.get("content-type") || "";
  if (type.includes("application/json")) {
    const b = await req.json();
    url = b.url; text = b.text ?? b.listing ?? b.body;
  } else if (type.includes("multipart/form-data")) {
    const f = await req.formData();
    url = (f.get("url") as string) || undefined; text = (f.get("text") as string) || undefined;
  } else {
    const raw = (await req.text()).trim();
    const form = type.includes("urlencoded") ? new URLSearchParams(raw) : null;
    if (form && (form.has("url") || form.has("text"))) {
      url = form.get("url") || undefined; text = form.get("text") || undefined;
    } else if (/^https?:\/\/\S+$/.test(raw)) url = raw;
    else text = raw;
  }
  if (!url && text) {
    const m = text.match(/^https?:\/\/\S+$/);
    if (m) { url = text; text = undefined; }
  }
  if (!url && !text) return NextResponse.json({ error: "send a url or text" }, { status: 400 });

  const job = await saveJob(newJob({ url, text }));
  after(() => processJob(job));
  return NextResponse.json({ id: job.id, status: job.status, link: `${appUrl()}/jobs/${job.id}` }, { status: 202 });
}
