import crypto from "node:crypto";
import { fetchListing, tailor } from "./claude";
import { notify } from "./notify";
import { getBaseResume, getRules, saveJob, type Job } from "./store";

export function newJob(source: { url?: string; text?: string }): Job {
  const now = new Date().toISOString();
  return { id: crypto.randomBytes(6).toString("hex"), createdAt: now, updatedAt: now, status: "queued", source };
}

export function appUrl() {
  return process.env.APP_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");
}

/** Fetch listing (if needed), tailor, save, notify. Never throws. */
export async function processJob(job: Job) {
  try {
    job.status = "tailoring";
    await saveJob(job);
    const listing = job.source.text?.trim() || (job.source.url ? await fetchListing(job.source.url) : "");
    if (!listing) throw new Error("No listing text or URL was given.");
    job.listing = job.source.text?.trim() && job.source.url ? `${listing}\n\nSource: ${job.source.url}` : listing;
    const out = await tailor(await getBaseResume(), job.listing, await getRules());
    Object.assign(job, { status: "ready", yaml: out.resume_yaml, notes: out.notes, company: out.company || undefined, title: out.title || undefined, error: undefined });
    await saveJob(job);
    await notify(`Resume ready: ${[job.company, job.title].filter(Boolean).join(" - ") || "new job"}`, "Tap to review and edit.", `${appUrl()}/jobs/${job.id}`);
  } catch (e) {
    job.status = "error";
    job.error = (e as Error).message;
    await saveJob(job);
    await notify("Resume tailoring failed", job.error, `${appUrl()}/jobs/${job.id}`);
  }
}
