# swarm-pilot

A tiny notes app (Node, no dependencies) that the swarm's agents work on during the workflow pilot (plan E0). Issues here are the pilot's tasks; the owner reviews and merges every PR.

```bash
npm test
npm start   # http://localhost:3000
```

## Tags

Notes can carry tags.

**Add tags** when creating a note (`tags` is optional; omitted means no tags):

```bash
curl -X POST localhost:3000/api/notes -H 'content-type: application/json' -d '{"text":"buy milk","tags":["Home","errands"]}'
# 201 {"note":{"id":1,"text":"buy milk","tags":["home","errands"],"createdAt":"2026-01-01T00:00:00.000Z"}}
```

**Read one note** with `GET /api/notes/<id>`. It returns `{"note":{...}}` with its tags (200). An id that names no note, including one that isn't a whole number like `abc` or `1.5`, gives 404 `{"error":"not found"}`.

```bash
curl localhost:3000/api/notes/1
```

**Edit a note's text** with `PATCH /api/notes/<id>` and a body like `{"text":"..."}`. The text is trimmed and replaces the old text; tags and `createdAt` stay. It returns `{"note":{...}}` (200). Empty or missing text gives 400 `{"error":"text is required"}`; an unknown id gives 404 `{"error":"not found"}`.

```
curl -X PATCH localhost:3000/api/notes/1 -H 'content-type: application/json' -d '{"text":"buy oat milk"}'
```

**Delete a note** with `DELETE /api/notes/<id>`. It returns 204 with no body, and the note leaves the list, `GET /api/notes/<id>` and the tag counts. An id that names no note (including one that isn't a whole number) gives 404 `{"error":"not found"}`, so deleting twice gives 404 the second time.

```bash
curl -X DELETE localhost:3000/api/notes/1
# 204
```

**Restore a deleted note** with `POST /api/notes/<id>/restore`. It brings the note back with its id, text, tags and createdAt and returns `{"note":{...}}` (200). A note that isn't deleted, or an id that never existed, gives 404 `{"error":"not found"}`, so restoring twice gives 404 the second time.

```bash
curl -X POST localhost:3000/api/notes/1/restore
# 200 {"note":{...}}
```

**Drafts (opt-in).** Create a note with `"draft": true` on `POST /api/notes` (it must be a boolean, else 400 `{"error":"draft must be a boolean"}`) and it is created with `published: false`. Notes created without `draft` get `published: true` and are listed as before. A draft is hidden from `GET /api/notes` (with or without `?tag=`), from the `GET /api/tags` counts, and from the HTML page at `/` (and `/?tag=<tag>`), until `POST /api/notes/<id>/publish`. `GET /api/notes/<id>` still returns it.

```bash
curl -X POST localhost:3000/api/notes -H 'content-type: application/json' -d '{"text":"later","draft":true}'
# 201 {"note":{"id":2,...,"published":false}}
```

**Publish a note** with `POST /api/notes/<id>/publish`. Each note has a `published` flag; new notes are created with `published: true`, and drafts stay hidden until published. Publish sets the flag and returns `{"note":{...}}` (200); publishing an already published note is idempotent and also returns 200. An unknown id, one that isn't a whole number, or a deleted note gives 404 `{"error":"not found"}`.

```bash
curl -X POST localhost:3000/api/notes/1/publish
# 200 {"note":{"id":1,...,"published":true}}
```

**Replace a note's tags** with `PUT /api/notes/<id>/tags` (404 if the note doesn't exist):

```bash
curl -X PUT localhost:3000/api/notes/1/tags -H 'content-type: application/json' -d '{"tags":["home"]}'
# 200 {"note":{...}}
```

**Filter** the HTML notes list by tag with `GET /?tag=<tag>`. The match is exact (the tag is not normalized), and an unknown tag gives an empty list:

```bash
curl 'localhost:3000/?tag=home'
# 200 text/html: only the notes that have the tag "home"
```

**Filter the API** with `GET /api/notes?tag=<tag>`. The tag is trimmed and lowercased first, so `?tag=Home` finds notes tagged `home`. The response is `{"notes":[...]}` with only the notes that have the tag; a tag no note has gives `{"notes":[]}`. An invalid tag (including an empty `?tag=`) gives 400 `{"error":"invalid tag"}`. Without `tag`, it returns every note.

```bash
curl 'localhost:3000/api/notes?tag=Home'
# 200 {"notes":[{"id":1,"text":"buy milk","tags":["home","errands"],"createdAt":"..."}]}
curl 'localhost:3000/api/notes?tag=-bad'
# 400 {"error":"invalid tag"}
```

**Tag counts**, most used first, ties broken alphabetically:

```bash
curl localhost:3000/api/tags
# 200 {"tags":[{"tag":"errands","count":1},{"tag":"home","count":1}]}
```

### Tag rules

- `tags` must be an array of strings.
- Each tag is trimmed and lowercased.
- A tag matches `^[a-z0-9][a-z0-9-]{0,29}$`: letters, digits and dashes, not starting with a dash, at most 30 characters; empty is rejected.
- Duplicates are dropped.
- At most 10 tags per note.
- A violation returns 400 with `{"error":"<message>"}`.
