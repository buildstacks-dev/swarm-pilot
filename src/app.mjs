// A tiny notes app: the pilot's agents add features here through issues and PRs.
const TAG_RE = /^[a-z0-9][a-z0-9-]{0,29}$/;

// Returns { tags } or { error }.
export function normalizeTags(input) {
  if (!Array.isArray(input)) return { error: 'tags must be an array of strings' };
  const out = [];
  for (const t of input) {
    if (typeof t !== 'string') return { error: 'tags must be an array of strings' };
    const tag = t.trim().toLowerCase();
    if (!tag) return { error: 'tag is empty' };
    if (tag.length > 30) return { error: 'tag is longer than 30 characters' };
    if (!TAG_RE.test(tag)) return { error: 'tag may only have letters, digits and dashes, and not start with a dash' };
    if (!out.includes(tag)) out.push(tag);
  }
  if (out.length > 10) return { error: 'at most 10 tags per note' };
  return { tags: out };
}

export function createApp() {
  const notes = [];
  return async function handle(req) {
    const url = new URL(req.url);
    if (url.pathname === '/api/health') return Response.json({ ok: true });
    if (url.pathname === '/api/notes' && req.method === 'GET') {
      if (!url.searchParams.has('tag')) return Response.json({ notes });
      const norm = normalizeTags([url.searchParams.get('tag')]);
      if (norm.error) return Response.json({ error: 'invalid tag' }, { status: 400 });
      return Response.json({ notes: notes.filter((n) => n.tags.includes(norm.tags[0])) });
    }
    if (url.pathname === '/api/notes' && req.method === 'POST') {
      const { text, tags } = await req.json().catch(() => ({}));
      if (typeof text !== 'string' || !text.trim()) return Response.json({ error: 'text is required' }, { status: 400 });
      const norm = tags === undefined ? { tags: [] } : normalizeTags(tags);
      if (norm.error) return Response.json({ error: norm.error }, { status: 400 });
      const note = { id: notes.length + 1, text: text.trim(), tags: norm.tags, createdAt: new Date().toISOString() };
      notes.push(note);
      return Response.json({ note }, { status: 201 });
    }
    const m = url.pathname.match(/^\/api\/notes\/([^/]+)\/tags$/);
    if (m && req.method === 'PUT') {
      const note = notes.find((n) => String(n.id) === m[1]);
      if (!note) return Response.json({ error: 'not found' }, { status: 404 });
      const { tags } = await req.json().catch(() => ({}));
      const norm = normalizeTags(tags);
      if (norm.error) return Response.json({ error: norm.error }, { status: 400 });
      note.tags = norm.tags;
      return Response.json({ note });
    }
    if (url.pathname === '/') return new Response('<!doctype html><title>Notes</title><h1>Notes</h1>', { headers: { 'content-type': 'text/html' } });
    return Response.json({ error: 'not found' }, { status: 404 });
  };
}
