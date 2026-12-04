import { readJsonBody, fail, ok } from '../lib/http.js'
import { readJson, updateJson } from '../lib/store.js'

export function getDocument(name) {
  return function get(req, res) {
    const data = readJson(name)
    if (!data) {
      fail(res, 500, 'INTERNAL_ERROR', `数据文件未初始化: ${name}`)
      return
    }
    ok(res, data)
  }
}

export function putDocument(name, validate) {
  return async function put(req, res) {
    let body
    try {
      body = await readJsonBody(req)
    } catch (error) {
      fail(res, error.status || 400, error.code || 'BAD_REQUEST', error.message)
      return
    }

    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      fail(res, 400, 'BAD_REQUEST', '请求体必须是 JSON 对象')
      return
    }

    const message = validate?.(body)
    if (message) {
      fail(res, 400, 'BAD_REQUEST', message)
      return
    }

    const next = updateJson(name, () => body)
    ok(res, { updatedAt: next.updatedAt })
  }
}

export function requireArray(body, field) {
  return Array.isArray(body[field]) ? null : `${field} 必须是数组`
}

export function requireObject(body, field) {
  return body[field] && typeof body[field] === 'object' && !Array.isArray(body[field])
    ? null
    : `${field} 必须是对象`
}
