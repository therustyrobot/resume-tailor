import { after, NextResponse } from "next/server";
import { isLoggedIn } from "@/lib/auth";
import { processJob } from "@/lib/pipeline";
import { parseResume, YamlError } from "@/lib/render";
import { deleteJob, getJob, saveJob } from "@/lib/store";

export const maxDuration = 300;
type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  if (!(await isLoggedIn())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const job = await getJob((await params).id);
  return job ? NextResponse.json(job) : NextResponse.json({ error: "not found" }, { status: 404 });
}

/** Save edits: {yaml} */
export async function PUT(req: Request, { params }: Ctx) {
  if (!(await isLoggedIn())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const job = await getJob((await params).id);
  if (!job) return NextResponse.json({ error: "not found" }, { status: 404 });
  const { yaml } = await req.json();
  try { parseResume(yaml); } catch (e) {
    if (e instanceof YamlError) return NextResponse.json({ error: e.message }, { status: 400 });
    throw e;
  }
  if (job.yaml && job.yaml !== yaml) job.history = [...(job.history ?? []), { at: new Date().toISOString(), prompt: "(manual edit)", yaml: job.yaml }].slice(-30);
  job.yaml = yaml;
  await saveJob(job);
  return NextResponse.json({ ok: true, updatedAt: job.updatedAt });
}

/** Re-run tailoring from scratch. */
export async function POST(_req: Request, { params }: Ctx) {
  if (!(await isLoggedIn())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const job = await getJob((await params).id);
  if (!job) return NextResponse.json({ error: "not found" }, { status: 404 });
  if (job.yaml) job.history = [...(job.history ?? []), { at: new Date().toISOString(), prompt: "(before re-tailor)", yaml: job.yaml }].slice(-30);
  job.status = "queued";
  await saveJob(job);
  after(() => processJob(job));
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: Request, { params }: Ctx) {
  if (!(await isLoggedIn())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  await deleteJob((await params).id);
  return NextResponse.json({ ok: true });
}
