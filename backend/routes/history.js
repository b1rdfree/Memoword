import { fail, ok, readJsonBody } from '../lib/http.js'
import { updateJson } from '../lib/store.js'
import { getDocument } from './data.js'

export const getHistory = getDocument('history.json')

export async function postHistory(req, res) {
  let round
  try {
    round = await readJsonBody(req)
  } catch (error) {
    fail(res, error.status || 400, error.code || 'BAD_REQUEST', error.message)
    return
  }

  if (!round || typeof round !== 'object' || Array.isArray(round)) {
    fail(res, 400, 'BAD_REQUEST', '请求体必须是单轮记录对象')
    return
  }
  if (!round.roundId) {
    fail(res, 400, 'BAD_REQUEST', '缺少 roundId')
    return
  }
  if (round.items !== undefined && !Array.isArray(round.items)) {
    fail(res, 400, 'BAD_REQUEST', 'items 必须是数组')
    return
  }

  const next = updateJson('history.json', (doc) => {
    const index = doc.rounds.findIndex((item) => item.roundId === round.roundId)
    if (index >= 0) doc.rounds[index] = round
    else doc.rounds.push(round)
    return doc
  })

  ok(res, { roundId: round.roundId, updatedAt: next.updatedAt })
}
