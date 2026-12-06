import { after, NextResponse } from "next/server";
import { isLoggedIn } from "@/lib/auth";
import { newJob, processJob } from "@/lib/pipeline";
import { listJobs, saveJob } from "@/lib/store";

export const maxDuration = 300;

export async function GET() {
  if (!(await isLoggedIn())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const jobs = await listJobs();
  return NextResponse.json(jobs.map(({ id, createdAt, status, company, title, source, error }) => ({ id, createdAt, status, company, title, url: source.url, error })));
}

export async function POST(req: Request) {
  if (!(await isLoggedIn())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { url, text } = await req.json();
  if (!url && !text) return NextResponse.json({ error: "Paste a job URL or the listing text." }, { status: 400 });
  const job = await saveJob(newJob({ url: url || undefined, text: text || undefined }));
  after(() => processJob(job));
  return NextResponse.json({ id: job.id });
}
