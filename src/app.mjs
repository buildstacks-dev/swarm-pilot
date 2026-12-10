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

const ENT = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ENT[c]);

export function createApp() {
  const notes = [];
  const deleted = [];
  let nextId = 1;
  return async function handle(req) {
    const url = new URL(req.url);
    if (url.pathname === '/api/health') return Response.json({ ok: true });
    if (url.pathname === '/api/notes' && req.method === 'GET') {
      const visible = notes.filter((n) => n.published);
      if (!url.searchParams.has('tag')) return Response.json({ notes: visible });
      const norm = normalizeTags([url.searchParams.get('tag')]);
      if (norm.error) return Response.json({ error: 'invalid tag' }, { status: 400 });
      return Response.json({ notes: visible.filter((n) => n.tags.includes(norm.tags[0])) });
    }
    if (url.pathname === '/api/notes' && req.method === 'POST') {
      const { text, tags, draft } = await req.json().catch(() => ({}));
      if (typeof text !== 'string' || !text.trim()) return Response.json({ error: 'text is required' }, { status: 400 });
      const norm = tags === undefined ? { tags: [] } : normalizeTags(tags);
      if (norm.error) return Response.json({ error: norm.error }, { status: 400 });
      if (draft !== undefined && typeof draft !== 'boolean') return Response.json({ error: 'draft must be a boolean' }, { status: 400 });
      const note = { id: nextId++, text: text.trim(), tags: norm.tags, createdAt: new Date().toISOString(), published: draft !== true };
      notes.push(note);
      return Response.json({ note }, { status: 201 });
    }
    const one = url.pathname.match(/^\/api\/notes\/([^/]+)$/);
    if (one && req.method === 'GET') {
      const note = /^[0-9]+$/.test(one[1]) ? notes.find((n) => n.id === Number(one[1])) : undefined;
      if (!note) return Response.json({ error: 'not found' }, { status: 404 });
      return Response.json({ note });
    }
    if (one && req.method === 'PATCH') {
      const note = /^[0-9]+$/.test(one[1]) ? notes.find((n) => n.id === Number(one[1])) : undefined;
      if (!note) return Response.json({ error: 'not found' }, { status: 404 });
      const { text } = await req.json().catch(() => ({}));
      if (typeof text !== 'string' || !text.trim()) return Response.json({ error: 'text is required' }, { status: 400 });
      note.text = text.trim();
      return Response.json({ note });
    }
    if (one && req.method === 'DELETE') {
      const i = /^[0-9]+$/.test(one[1]) ? notes.findIndex((n) => n.id === Number(one[1])) : -1;
      if (i < 0) return Response.json({ error: 'not found' }, { status: 404 });
      deleted.push(...notes.splice(i, 1));
      return new Response(null, { status: 204 });
    }
    const rest = url.pathname.match(/^\/api\/notes\/([^/]+)\/restore$/);
    if (rest && req.method === 'POST') {
      const i = /^[0-9]+$/.test(rest[1]) ? deleted.findIndex((n) => n.id === Number(rest[1])) : -1;
      if (i < 0) return Response.json({ error: 'not found' }, { status: 404 });
      const [note] = deleted.splice(i, 1);
      const at = notes.findIndex((n) => n.id > note.id);
      notes.splice(at < 0 ? notes.length : at, 0, note);
      return Response.json({ note });
    }
    const pub = url.pathname.match(/^\/api\/notes\/([^/]+)\/publish$/);
    if (pub && req.method === 'POST') {
      const note = /^[0-9]+$/.test(pub[1]) ? notes.find((n) => n.id === Number(pub[1])) : undefined;
      if (!note) return Response.json({ error: 'not found' }, { status: 404 });
      note.published = true;
      return Response.json({ note });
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
    if (url.pathname === '/api/tags' && req.method === 'GET') {
      const counts = new Map();
      for (const n of notes) if (n.published) for (const t of n.tags) counts.set(t, (counts.get(t) || 0) + 1);
      const tags = [...counts].map(([tag, count]) => ({ tag, count }))
        .sort((a, b) => b.count - a.count || (a.tag < b.tag ? -1 : a.tag > b.tag ? 1 : 0));
      return Response.json({ tags });
    }
    if (url.pathname === '/') {
      const tag = url.searchParams.get('tag');
      const pubd = notes.filter((n) => n.published);
      const shown = tag ? pubd.filter((n) => n.tags.includes(tag)) : pubd;
      const items = shown.map((n) => `<li>${esc(n.text)} ${n.tags.map((t) => `<a href="/?tag=${encodeURIComponent(t)}">${esc(t)}</a>`).join(' ')}</li>`).join('');
      return new Response(`<!doctype html><title>Notes</title><h1>Notes</h1><ul>${items}</ul>`, { headers: { 'content-type': 'text/html' } });
    }
    return Response.json({ error: 'not found' }, { status: 404 });
  };
}
