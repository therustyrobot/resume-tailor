import { NextResponse } from "next/server";
import { isLoggedIn } from "@/lib/auth";
import { revise } from "@/lib/claude";
import { getBaseResume, getJob, getRules, saveJob } from "@/lib/store";

export const maxDuration = 300;

/** {instruction, yaml}: ask Claude for a change to the current (possibly unsaved) text. Saves the result. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isLoggedIn())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const id = (await params).id;
  const { instruction, yaml } = await req.json();
  const job = id === "base" ? null : await getJob(id);
  if (id !== "base" && !job) return NextResponse.json({ error: "not found" }, { status: 404 });
  const current = yaml || job?.yaml || (await getBaseResume());
  try {
    const out = await revise(current, instruction, job?.listing ?? "", await getRules());
    if (job) {
      job.history = [...(job.history ?? []), { at: new Date().toISOString(), prompt: instruction, yaml: current }].slice(-30);
      job.yaml = out.resume_yaml;
      await saveJob(job);
    }
    return NextResponse.json({ yaml: out.resume_yaml, notes: out.notes });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
