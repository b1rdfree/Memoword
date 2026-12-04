const JSON_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
}

export function sendJson(res, status, payload) {
  if (res.headersSent) return
  res.writeHead(status, JSON_HEADERS)
  res.end(JSON.stringify(payload))
}

export function ok(res, data, status = 200) {
  sendJson(res, status, { ok: true, data })
}

export function fail(res, status, code, message) {
  sendJson(res, status, { ok: false, error: { code, message } })
}

export function readJsonBody(req, limit = 10 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0

    req.on('data', (chunk) => {
      size += chunk.length
      if (size > limit) {
        reject(Object.assign(new Error('请求体过大'), { code: 'BAD_REQUEST', status: 413 }))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })

    req.on('end', () => {
      if (chunks.length === 0) {
        resolve({})
        return
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')))
      } catch {
        reject(Object.assign(new Error('请求体不是合法 JSON'), { code: 'INVALID_JSON', status: 400 }))
      }
    })

    req.on('error', reject)
  })
}

export function methodNotAllowed(res) {
  fail(res, 405, 'METHOD_NOT_ALLOWED', '不支持的 HTTP 方法')
}
