import { type App, type Row, type DB, clean, id, ok, fail } from './core'
const folders = `select n.id,n.title,n.tint,n.icon,(extract(epoch from n."updatedAt")*1000)::float8 as "updatedAt",(select count(*)::int from subtopics s join topics t on t.id=s."topicId" where t."noteId"=n.id) items from notes n where n."userId"=$1`
const joins = [
  'notes n',
  'join topics t on n.id=t."noteId"',
  'join subtopics s on t.id=s."topicId"',
  'join contents b on s.id=b."subtopicId"',
]
const names = ['Note', 'Topic', 'Subtopic', 'Content']
const tables = ['notes', 'topics', 'subtopics', 'contents']
function heading(text: string) {
  let fence = ''
  for (const line of text.split('\n')) {
    const marker = line.match(/^ {0,3}(`{3,}|~{3,})/)?.[1]
    if (marker) {
      if (!fence) fence = marker
      else if (marker.startsWith(fence)) fence = ''
      continue
    }
    const title =
      !fence &&
      line
        .match(/^ {0,3}#{1,6}[ \t]+(.+)$/)?.[1]
        .replace(/[ \t]+#+[ \t]*$/, '')
        .trim()
    if (title) return [...title].slice(0, 200).join('')
  }
  return 'Untitled note'
}
function normalize(b: Row) {
  const type = 'type' in b ? b.type : 'text',
    content = 'content' in b ? b.content : '',
    language = clean(b.language)
  if (!['text', 'code'].includes(type))
    fail(400, 'type must be one of: text, code')
  if (typeof content !== 'string') fail(400, 'content must be a string')
  if (b.language != null && typeof b.language !== 'string')
    fail(400, 'language must be a string or null')
  if (new TextEncoder().encode(content).length > 1048576)
    fail(400, 'content must be no larger than 1 MB')
  if (content.includes('\0'))
    fail(400, 'content must be valid UTF-8 without null bytes')
  if ([...language].length > 50)
    fail(400, 'language must be no longer than 50 characters')
  const markdown = type === 'text' && language === 'markdown'
  if (markdown && !content.trim()) fail(400, 'Markdown content cannot be empty')
  const title = markdown ? heading(content) : clean(b.title)
  if ([...title].length > 200)
    fail(400, 'title must be no longer than 200 characters')
  return { title, type, content, language: language || null, markdown }
}
async function block(
  db: DB,
  parent: string,
  b: Row,
  current?: Row,
  tree = false,
) {
  const v = normalize(
      tree
        ? {
            title: b.title,
            type: b.type === 'code' ? 'code' : 'text',
            content: typeof b.content === 'string' ? b.content : '',
            language: clean(b.language),
          }
        : { ...current, ...b },
    ),
    bid = current?.id || id()
  if ('expectedContent' in b && current) {
    if (typeof b.expectedContent !== 'string')
      fail(400, 'Expected content must be text')
    if (current.content !== b.expectedContent)
      fail(409, 'Note changed elsewhere. Copy your draft and reopen it.')
  }
  if (
    v.markdown &&
    (await db.one(
      `select id from contents where "subtopicId"=$1 and id<>$2 and type='text' and language='markdown'`,
      parent,
      bid,
    ))
  )
    fail(
      tree ? 400 : 409,
      'This section already has a Markdown document. Edit the existing document to add content.',
    )
  const args = [bid, v.title, v.type, v.content, v.language]
  if (current)
    await db.one(
      'update contents set title=$2,type=$3,content=$4,language=$5,"updatedAt"=now() where id=$1',
      ...args,
    )
  else
    await db.one(
      'insert into contents(id,title,type,content,language,"subtopicId",position,"updatedAt") values($1,$2,$3,$4,$5,$6,(select coalesce(max(position)+1,0) from contents where "subtopicId"=$6),now())',
      ...args,
      parent,
    )
  return {
    id: bid,
    title: v.title || undefined,
    type: v.type,
    content: v.content,
    language: v.language || undefined,
  }
}
async function document(db: DB, nid: string) {
  const rows = await db.all(
    `select t.id,t.title,s.id sid,s.title stitle,s.description,b.id bid,b.title btitle,b.type,b.language,b.content from topics t left join subtopics s on t.id=s."topicId" left join contents b on s.id=b."subtopicId" where t."noteId"=$1 order by t.position,t.id,s.position,s.id,b.position,b.id`,
    nid,
  )
  const topics: Row[] = []
  for (const r of rows) {
    if (topics.at(-1)?.id !== r.id)
      topics.push({ id: r.id, title: r.title, subtopics: [] })
    const subs = topics.at(-1)!.subtopics
    if (r.sid && subs.at(-1)?.id !== r.sid)
      subs.push({
        id: r.sid,
        title: r.stitle,
        description: r.description || undefined,
        content: [],
      })
    if (r.bid)
      subs
        .at(-1)
        .content.push({
          id: r.bid,
          title: r.btitle || undefined,
          type: r.type,
          language: r.language || undefined,
          content: r.content,
        })
  }
  return { topics }
}
async function insert(
  db: DB,
  level: number,
  parent: string,
  b: Row,
  tree = false,
): Promise<Row> {
  if (level === 3) return block(db, parent, b, undefined, tree)
  const title =
    clean(b.title) ||
    (tree
      ? 'Untitled ' + names[level].toLowerCase()
      : fail(400, 'Title is required'))
  const key = id(),
    description = clean(b.description) || undefined
  if (level === 1)
    await db.one(
      'insert into topics(id,title,"noteId",position,"updatedAt") values($1,$2,$3,(select coalesce(max(position)+1,0) from topics where "noteId"=$3),now())',
      key,
      title,
      parent,
    )
  else
    await db.one(
      'insert into subtopics(id,title,"topicId",description,position,"updatedAt") values($1,$2,$3,$4,(select coalesce(max(position)+1,0) from subtopics where "topicId"=$3),now())',
      key,
      title,
      parent,
      description,
    )
  const children = level === 1 ? 'subtopics' : 'content'
  if (tree && Array.isArray(b[children]))
    for (const child of b[children])
      await insert(db, level + 1, key, child || {}, true)
  return {
    id: key,
    title,
    description: level === 2 ? description : undefined,
    [children]: [],
  }
}
function appearance(b: Row) {
  for (const [k, list] of Object.entries({
    tint: 'blue violet pink amber emerald rose cyan lime',
    icon: 'folder doc image star work heart code music rocket camera',
  }))
    if (k in b && !list.split(' ').includes(b[k]))
      fail(400, k + ' must be one of: ' + list.split(' ').join(', '))
}
export function notes(app: App) {
  const root = '/api/notes'
  app.get(root, async (c) =>
    ok(c, {
      folders: await c.var.db.all(
        folders + ' order by n."updatedAt" desc',
        c.var.user.id,
      ),
    }),
  )
  app.post(root, async (c) => {
    const { db, user, body: b } = c.var,
      nid = id()
    if (!clean(b.title)) fail(400, 'Name is required')
    appearance(b)
    if ('topics' in b && !Array.isArray(b.topics))
      fail(400, 'topics must be an array')
    await db.one(
      'insert into notes(id,title,tint,icon,"userId","updatedAt") values($1,$2,$3,$4,$5,now())',
      nid,
      clean(b.title),
      b.tint || 'blue',
      b.icon || 'folder',
      user.id,
    )
    for (const t of b.topics || []) await insert(db, 1, nid, t || {}, true)
    return ok(
      c,
      {
        folder: await db.one(folders + ' and n.id=$2', user.id, nid),
        doc: await document(db, nid),
      },
      'Note created successfully',
      201,
    )
  })
  const paths = ['/:id', '/topics/:id', '/subtopics/:id', '/content/:id']
  for (const [level, path] of paths.entries()) {
    const alias = 'ntsb'[level],
      label = names[level]
    const lookup =
      'select n.id nid,' +
      alias +
      '.* from ' +
      joins.slice(0, level + 1).join(' ') +
      ' where n."userId"=$1 and ' +
      alias +
      '.id=$2'
    const folder = async (db: DB, user: string, nid: string) => {
      await db.one(
        'update notes set "updatedAt"=now() where id=$1 and "userId"=$2',
        nid,
        user,
      )
      return db.one(folders + ' and n.id=$2', user, nid)
    }
    if (level < 3)
      app.post(
        root + path + ['/topics', '/subtopics', '/content'][level],
        async (c) => {
          const { db, user, body } = c.var,
            key = c.req.param('id')
          const r = await db.one(lookup + ' for update', user.id, key)
          if (!r) fail(404, label + ' not found')
          const child = await insert(db, level + 1, key!, body)
          return ok(
            c,
            {
              folder: await folder(db, user.id, r.nid),
              [names[level + 1].toLowerCase()]: child,
            },
            names[level + 1] + ' added successfully',
            201,
          )
        },
      )
    app.on(['PATCH', 'DELETE'], root + path, async (c) => {
      const { db, user, body: b } = c.var,
        key = c.req.param('id')
      const r = await db.one(lookup + ' for update', user.id, key)
      if (!r) fail(404, label + ' not found')
      if (c.req.method === 'DELETE') {
        await db.one('delete from ' + tables[level] + ' where id=$1', key)
        return ok(
          c,
          level ? { folder: await folder(db, user.id, r.nid) } : undefined,
          label + ' deleted successfully',
        )
      }
      let extra: Row = {}
      const title = 'title' in b ? clean(b.title) : r.title
      if (level !== 3 && !title)
        fail(400, level ? 'Title cannot be empty' : 'name cannot be empty')
      if (
        ![
          ['title', 'icon', 'tint'],
          ['title'],
          ['title', 'description'],
          ['content', 'language', 'type', 'title'],
        ][level].some((k) => k in b)
      )
        fail(400, 'No valid fields to update')
      if (!level) {
        appearance(b)
        await db.one(
          'update notes set title=$2,tint=$3,icon=$4,"updatedAt"=now() where id=$1',
          key,
          title,
          b.tint ?? r.tint,
          b.icon ?? r.icon,
        )
      } else if (level === 3)
        extra.content = await block(db, r.subtopicId, b, r)
      else {
        const description =
          'description' in b ? clean(b.description) : r.description
        await db.one(
          'update ' +
            tables[level] +
            ' set title=$2,"updatedAt"=now()' +
            (level === 2 ? ',description=$3' : '') +
            ' where id=$1',
          key,
          title,
          ...(level === 2 ? [description || null] : []),
        )
        extra[label.toLowerCase()] = {
          id: key,
          title,
          description: level === 2 ? description || undefined : undefined,
        }
      }
      return ok(
        c,
        { folder: await folder(db, user.id, r.nid), ...extra },
        label + ' updated successfully',
      )
    })
  }
  app.get(root + '/:id', async (c) => {
    const { db, user } = c.var,
      nid = c.req.param('id')!,
      folder = await db.one(folders + ' and n.id=$2', user.id, nid)
    if (!folder) fail(404, 'Note not found')
    return ok(c, { folder, doc: await document(db, nid) })
  })
  app.put(root + '/:id/doc', async (c) => {
    const { db, user, body } = c.var,
      nid = c.req.param('id')!
    if (!Array.isArray(body.doc?.topics))
      fail(400, 'doc.topics must be an array')
    if (
      !(await db.one(
        'update notes set "updatedAt"=now() where "userId"=$1 and id=$2 returning id',
        user.id,
        nid,
      ))
    )
      fail(404, 'Note not found')
    await db.one('delete from topics where "noteId"=$1', nid)
    for (const t of body.doc.topics) await insert(db, 1, nid, t || {}, true)
    return ok(
      c,
      {
        folder: await db.one(folders + ' and n.id=$2', user.id, nid),
        doc: await document(db, nid),
      },
      'Doc saved successfully',
    )
  })
}
