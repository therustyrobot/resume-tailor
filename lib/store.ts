import fs from "node:fs";
import path from "node:path";
import { Redis } from "@upstash/redis";

export type JobStatus = "queued" | "tailoring" | "ready" | "error";

export interface Job {
  id: string;
  createdAt: string;
  updatedAt: string;
  status: JobStatus;
  source: { url?: string; text?: string };
  listing?: string; // cleaned listing text used for tailoring
  company?: string;
  title?: string;
  yaml?: string; // current tailored resume
  notes?: string[]; // Claude's notes: what changed, gaps, things to confirm
  history?: { at: string; prompt: string; yaml: string }[]; // previous versions
  error?: string;
}

const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

// Falls back to an in-memory store for local dev without Redis.
const mem = new Map<string, unknown>();
const redis = url && token ? new Redis({ url, token }) : null;

async function get<T>(key: string): Promise<T | null> {
  if (redis) return (await redis.get<T>(key)) ?? null;
  return (mem.get(key) as T) ?? null;
}
async function set(key: string, value: unknown) {
  if (redis) await redis.set(key, value);
  else mem.set(key, value);
}

const JOBS = "jobs:index";

export async function saveJob(job: Job) {
  job.updatedAt = new Date().toISOString();
  await set(`job:${job.id}`, job);
  if (redis) await redis.zadd(JOBS, { score: Date.parse(job.createdAt), member: job.id });
  else {
    const ids = ((mem.get(JOBS) as string[]) ?? []).filter((i) => i !== job.id);
    mem.set(JOBS, [job.id, ...ids]);
  }
  return job;
}

export const getJob = (id: string) => get<Job>(`job:${id}`);

export async function listJobs(): Promise<Job[]> {
  const ids: string[] = redis
    ? await redis.zrange<string[]>(JOBS, 0, 99, { rev: true })
    : ((mem.get(JOBS) as string[]) ?? []);
  const jobs = await Promise.all(ids.map((id) => getJob(id)));
  return jobs.filter((j): j is Job => !!j);
}

export async function deleteJob(id: string) {
  if (redis) {
    await redis.del(`job:${id}`);
    await redis.zrem(JOBS, id);
  } else {
    mem.delete(`job:${id}`);
    mem.set(JOBS, ((mem.get(JOBS) as string[]) ?? []).filter((i) => i !== id));
  }
}

/** Base resume: the stored copy if edited in the app, else resume/resume.yaml from the repo. */
export async function getBaseResume(): Promise<string> {
  const stored = await get<string>("base:yaml");
  if (stored) return stored;
  return fs.readFileSync(path.join(process.cwd(), "resume", "resume.yaml"), "utf8");
}
export const saveBaseResume = (yaml: string) => set("base:yaml", yaml);

/** Standing tailoring rules, editable in the app. */
export async function getRules(): Promise<string> {
  const stored = await get<string>("base:rules");
  if (stored) return stored;
  return fs.readFileSync(path.join(process.cwd(), "resume", "rules.md"), "utf8");
}
export const saveRules = (rules: string) => set("base:rules", rules);
