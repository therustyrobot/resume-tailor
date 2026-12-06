export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next, error } = await searchParams;
  return (
    <main style={{ maxWidth: 360 }}>
      <form className="card" method="post" action="/api/login" style={{ display: "grid", gap: 10 }}>
        <h2 style={{ margin: 0 }}>Sign in</h2>
        <input type="password" name="password" placeholder="Password" autoFocus />
        <input type="hidden" name="next" value={next || "/"} />
        {error && <div className="err">Wrong password.</div>}
        <button className="primary">Sign in</button>
      </form>
    </main>
  );
}
