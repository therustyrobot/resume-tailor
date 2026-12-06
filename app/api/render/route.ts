import { isLoggedIn } from "@/lib/auth";
import { renderHtml, YamlError, type Kind } from "@/lib/render";

/** POST {yaml, kind} -> HTML for the live preview. */
export async function POST(req: Request) {
  if (!(await isLoggedIn())) return new Response("unauthorized", { status: 401 });
  const { yaml, kind } = await req.json();
  try {
    return new Response(renderHtml(yaml, (kind === "ats" ? "ats" : "designed") as Kind), { headers: { "content-type": "text/html; charset=utf-8" } });
  } catch (e) {
    const msg = e instanceof YamlError ? e.message : (e as Error).message;
    return new Response(`<pre style="color:#b00;font:13px monospace;padding:16px;white-space:pre-wrap">${msg.replace(/</g, "&lt;")}</pre>`, { status: 400, headers: { "content-type": "text/html; charset=utf-8" } });
  }
}
