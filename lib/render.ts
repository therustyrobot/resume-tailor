import fs from "node:fs";
import path from "node:path";
import nunjucks from "nunjucks";
import YAML from "yaml";

const ROOT = process.cwd();
const RESUME_DIR = path.join(ROOT, "resume");
const ASSETS_DIR = path.join(RESUME_DIR, "assets");

export type Kind = "designed" | "ats";

let env: nunjucks.Environment | null = null;
let cssCache: string | null = null;

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

function getEnv() {
  if (env) return env;
  env = new nunjucks.Environment(new nunjucks.FileSystemLoader(RESUME_DIR), { autoescape: true });
  // *text* -> <i>text</i>, after escaping
  env.addFilter("em", (text: unknown) =>
    new nunjucks.runtime.SafeString(escapeHtml(String(text ?? "")).replace(/\*(.+?)\*/g, "<i>$1</i>")),
  );
  return env;
}

/** style.css with fonts inlined as data URIs, so the HTML is self-contained. */
function css() {
  if (cssCache) return cssCache;
  const raw = fs.readFileSync(path.join(RESUME_DIR, "style.css"), "utf8");
  cssCache = raw.replace(/url\(assets\/fonts\/([^)]+)\)/g, (_m, file: string) => {
    const data = fs.readFileSync(path.join(ASSETS_DIR, "fonts", file)).toString("base64");
    return `url(data:font/woff;base64,${data})`;
  });
  return cssCache;
}

function signature() {
  const data = fs.readFileSync(path.join(ASSETS_DIR, "signature.png")).toString("base64");
  return `data:image/png;base64,${data}`;
}

function icons() {
  const circle = (y: number, glyph: string) =>
    `<g transform="translate(0 ${y})"><circle cx="5" cy="5" r="4.7" fill="#231f20"/>${glyph}</g>`;
  const pin = '<path d="M5 8.1C3.6 6.2 2.9 5.2 2.9 4.1a2.1 2.1 0 0 1 4.2 0C7.1 5.2 6.4 6.2 5 8.1Z" fill="#fff"/><circle cx="5" cy="4.1" r=".8" fill="#231f20"/>';
  const phone = '<path d="M3.2 2.5l1.1-.2.7 1.6-.8.6c.4.9 1 1.5 1.9 1.9l.6-.8 1.5.8-.2 1.1c-.2.5-.8.7-1.5.5C4.7 7.4 2.9 5.6 2.6 3.7c-.1-.6.1-1 .6-1.2Z" fill="#fff"/>';
  const mail = '<rect x="2.3" y="3.1" width="5.4" height="3.8" fill="#fff"/><path d="M2.3 3.3L5 5.4l2.7-2.1" fill="none" stroke="#231f20" stroke-width=".6"/>';
  const web = '<g fill="none" stroke="#fff" stroke-width=".55"><circle cx="5" cy="5" r="2.8"/><ellipse cx="5" cy="5" rx="1.3" ry="2.8"/><path d="M2.2 5h5.6"/></g>';
  const body = circle(0, pin) + circle(33, phone) + circle(44, mail) + circle(55, web);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 66">${body}</svg>`;
}

export class YamlError extends Error {}

export function parseResume(yamlText: string) {
  let r: unknown;
  try {
    r = YAML.parse(yamlText);
  } catch (e) {
    throw new YamlError((e as Error).message);
  }
  if (!r || typeof r !== "object" || !("name" in r)) throw new YamlError("Resume YAML needs at least a `name` field.");
  return r as Record<string, any>;
}

export function renderHtml(yamlText: string, kind: Kind, title = "Resume", letterYaml?: string) {
  const r = parseResume(yamlText);
  const letter = letterYaml ? parseResume(`name: x\n${letterYaml}`) : null;
  const template = kind === "ats" ? "ats.html" : "templates.html";
  let html = getEnv().render(template, {
    r,
    letter,
    css: new nunjucks.runtime.SafeString(css()),
    icons: icons(),
    doc_title: title,
  });
  html = html.replace('src="assets/signature.png"', `src="${signature()}"`);
  return html;
}
