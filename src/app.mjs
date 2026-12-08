// A tiny notes app: the pilot's agents add features here through issues and PRs.
export function createApp() {
  const notes = [];
  return async function handle(req) {
    const url = new URL(req.url);
    if (url.pathname === '/api/health') return Response.json({ ok: true });
    if (url.pathname === '/api/notes' && req.method === 'GET') return Response.json({ notes });
    if (url.pathname === '/api/notes' && req.method === 'POST') {
      const { text } = await req.json().catch(() => ({}));
      if (typeof text !== 'string' || !text.trim()) return Response.json({ error: 'text is required' }, { status: 400 });
      const note = { id: notes.length + 1, text: text.trim(), createdAt: new Date().toISOString() };
      notes.push(note);
      return Response.json({ note }, { status: 201 });
    }
    if (url.pathname === '/') return new Response('<!doctype html><title>Notes</title><h1>Notes</h1>', { headers: { 'content-type': 'text/html' } });
    return Response.json({ error: 'not found' }, { status: 404 });
  };
}
