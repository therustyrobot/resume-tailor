import { NextResponse } from "next/server";
import { isLoggedIn } from "@/lib/auth";
import { parseResume } from "@/lib/render";
import { getBaseResume, getRules, saveBaseResume, saveRules } from "@/lib/store";

export async function GET() {
  if (!(await isLoggedIn())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  return NextResponse.json({ yaml: await getBaseResume(), rules: await getRules() });
}

export async function PUT(req: Request) {
  if (!(await isLoggedIn())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { yaml, rules } = await req.json();
  if (typeof yaml === "string") {
    try { parseResume(yaml); } catch (e) { return NextResponse.json({ error: (e as Error).message }, { status: 400 }); }
    await saveBaseResume(yaml);
  }
  if (typeof rules === "string") await saveRules(rules);
  return NextResponse.json({ ok: true });
}
