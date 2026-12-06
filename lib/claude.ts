import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { parseResume } from "./render";

const client = new Anthropic();
const MODEL = "claude-opus-5-5";

const TailorResult = z.object({
  company: z.string().describe("Hiring company name, or empty string if unknown"),
  title: z.string().describe("Job title from the listing, or empty string if unknown"),
  resume_yaml: z.string().describe("The complete tailored resume, as YAML with exactly the same structure and keys as the base resume"),
  notes: z.array(z.string()).describe("Short notes for Aaron: what changed, gaps between the listing and his resume, and anything he should confirm"),
});
export type TailorResult = z.infer<typeof TailorResult>;

const SYSTEM = `You tailor Aaron Harlow's resume to a specific job listing.

The resume is a YAML file rendered into a one-page, two-column designed PDF and a single-column ATS PDF. You return the complete edited YAML. Keep exactly the same keys and structure as the input (name, tagline, contact, summary, experience[].dates/company/title/points, skills.primary, skills.secondary, education, references). Comments may be dropped. Text in *asterisks* renders as italics.

Length matters: the designed version must fit one page, so keep the summary, bullet counts and skill counts close to the base resume's.

Follow Aaron's standing rules below exactly. They override anything the listing seems to want.`;

async function run(user: string, rules: string): Promise<TailorResult> {
  const response = await client.beta.messages.parse({
    model: MODEL,
    max_tokens: 16000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "high", format: zodOutputFormat(TailorResult) },
    system: `${SYSTEM}\n\n<standing_rules>\n${rules}\n</standing_rules>`,
    messages: [{ role: "user", content: user }],
  });
  if (response.stop_reason === "refusal") throw new Error("Claude declined this request.");
  if (response.stop_reason === "max_tokens") throw new Error("Claude's answer was cut off. Try again.");
  const out = response.parsed_output;
  if (!out) throw new Error("Claude returned an answer that could not be read.");
  parseResume(out.resume_yaml); // throws if the YAML is broken
  return out;
}

export function tailor(baseYaml: string, listing: string, rules: string) {
  return run(
    `<job_listing>\n${listing}\n</job_listing>\n\n<base_resume_yaml>\n${baseYaml}\n</base_resume_yaml>\n\nTailor the resume to this listing. Also return the company and job title.`,
    rules,
  );
}

export function revise(currentYaml: string, instruction: string, listing: string, rules: string) {
  return run(
    `<job_listing>\n${listing || "(none)"}\n</job_listing>\n\n<current_resume_yaml>\n${currentYaml}\n</current_resume_yaml>\n\n<requested_change>\n${instruction}\n</requested_change>\n\nApply the requested change to the current resume and change nothing else. Notes should say briefly what you changed.`,
    rules,
  );
}

/** Pull the listing text out of a job page. Plain fetch first; Claude's web fetch if the page is thin. */
export async function fetchListing(url: string): Promise<string> {
  try {
    const res = await fetch(url, { headers: { "user-agent": "Mozilla/5.0 (resume-tailor)" }, signal: AbortSignal.timeout(15000) });
    if (res.ok) {
      const text = htmlToText(await res.text());
      if (text.length > 1500) return text.slice(0, 60000);
    }
  } catch {}
  const response = await client.beta.messages.create({
    model: MODEL,
    max_tokens: 16000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "low" },
    tools: [{ type: "web_fetch_20260318", name: "web_fetch", max_uses: 3 }],
    messages: [{ role: "user", content: `Fetch ${url} and return the full job listing text (company, title, location, pay, responsibilities, requirements). Return only the listing text.` }],
  });
  const text = response.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("\n").trim();
  if (!text) throw new Error("Could not read the job page. Paste the listing text instead.");
  return text;
}

function htmlToText(html: string) {
  return html
    .replace(/<(script|style|noscript|svg|head)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<(br|\/p|\/div|\/li|\/h\d)>/gi, "\n")
    .replace(/<li[^>]*>/gi, "\n- ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#39;|&rsquo;/g, "'").replace(/&quot;/g, '"')
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n+/g, "\n\n")
    .trim();
}
