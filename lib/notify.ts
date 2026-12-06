/** Push notification through ntfy (https://ntfy.sh). No-op when NTFY_TOPIC is unset. */
export async function notify(title: string, message: string, clickUrl?: string) {
  const topic = process.env.NTFY_TOPIC;
  if (!topic) return;
  const server = process.env.NTFY_SERVER || "https://ntfy.sh";
  const headers: Record<string, string> = { Title: title, Tags: "page_facing_up" };
  if (clickUrl) headers.Click = clickUrl;
  try {
    await fetch(`${server}/${encodeURIComponent(topic)}`, { method: "POST", body: message, headers });
  } catch (e) {
    console.error("ntfy failed", e);
  }
}
