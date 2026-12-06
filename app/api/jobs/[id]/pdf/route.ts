import { isLoggedIn } from "@/lib/auth";
import { htmlToPdf } from "@/lib/pdf";
import { renderHtml, type Kind } from "@/lib/render";
import { getBaseResume, getJob } from "@/lib/store";

export const maxDuration = 60;

/** GET /api/jobs/:id/pdf?kind=designed|ats  (id "base" = base resume) */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isLoggedIn())) return new Response("unauthorized", { status: 401 });
  const id = (await params).id;
  const kind = (new URL(req.url).searchParams.get("kind") === "ats" ? "ats" : "designed") as Kind;
  const job = id === "base" ? null : await getJob(id);
  const yaml = id === "base" ? await getBaseResume() : job?.yaml;
  if (!yaml) return new Response("not found", { status: 404 });
  const company = job?.company ? ` - ${job.company}` : "";
  const name = `Aaron Harlow - Resume${kind === "ats" ? " - ATS" : ""}${company}`.replace(/[^\w .,&-]/g, "");
  const { pdf, pages } = await htmlToPdf(renderHtml(yaml, kind, name));
  return new Response(Buffer.from(pdf), {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `attachment; filename="${name}.pdf"`,
      "x-page-count": String(pages),
    },
  });
}
