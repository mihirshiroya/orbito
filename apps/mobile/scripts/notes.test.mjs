import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createApi } from '../src/api.ts'
const api = createApi(
  'http://127.0.0.1:' + Number(process.env.TEST_API_PORT || 5000),
  true,
)
test('native note changes preserve section identity and markdown', async () => {
  const { accessToken: t, refreshToken } = await api.login(
    {
      firstName: 'Local',
      lastName: 'Mobile',
      email: randomUUID() + '@example.com',
      password: randomUUID() + 'Za1!',
    },
    true,
  )
  const { folder } = await api.newFolder(t, 'Journal')
  const topic = await api.topic(t, folder.id, 'Week 1')
  const section = await api.section(t, topic.id, 'Monday')
  const block = await api.addMarkdown(t, section.id, '# Journal')
  await api.updateBlock(t, block.id, '# Journal\nHello')
  await assert.rejects(api.updateBlock(t, block.id, 'Stale', '# Journal'), {
    status: 409,
  })
  assert.equal((await api.folders(t))[0].id, folder.id)
  const saved = (await api.folder(t, folder.id)).doc.topics[0].subtopics[0]
  assert.equal(saved.id, section.id)
  assert.equal(saved.content[0].content, '# Journal\nHello')
  assert.equal(saved.content[0].language, 'markdown')
  await api.logout(refreshToken)
})
