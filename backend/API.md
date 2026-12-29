# Memoword Backend API v1

> 本地 Node.js 后端接口说明。前端只访问同源 `/api`，不请求外网。实现文件位于 `backend/server.js`、`backend/routes/`、`backend/lib/`。

## 1. 通用约定

| 项 | 约定 |
|---|---|
| Base URL | `/api`（与前端同源，默认 `http://localhost:4173`） |
| 字符编码 | UTF-8 |
| 请求格式 | `PUT` / `POST` 使用 `Content-Type: application/json` |
| 成功响应 | JSON：`{ "ok": true, "data": ... }` |
| 失败响应 | JSON：`{ "ok": false, "error": { "code": "...", "message": "..." } }` |
| 音频响应 | 二进制流，**不走上面的 JSON 信封** |
| 认证 | 无；仅本机 / 局域网访问 |
| CORS | 不需要，前后端同源；开发时由 Vite 代理 `/api` |
| 路径安全 | 文件类接口只允许访问 `backend/words/` 与 `backend/audio/`，拒绝 `..`、绝对路径与目录穿越 |

常用状态码：

| 状态码 | 含义 |
|---|---|
| `200` | 请求成功 |
| `206` | 音频分段返回（`Partial Content`） |
| `400` | 参数错误或 JSON 解析失败 |
| `403` | 路径被拒绝 |
| `404` | 资源不存在 |
| `405` | 方法不允许 |
| `416` | Range 无法满足 |
| `500` | 服务端内部错误 |

错误码：

| code | 说明 |
|---|---|
| `BAD_REQUEST` | 参数缺失或格式错误 |
| `INVALID_JSON` | 请求体不是合法 JSON |
| `PATH_FORBIDDEN` | 路径越界或含非法字符 |
| `NOT_FOUND` | 词表 / 音频 / 数据文件不存在 |
| `METHOD_NOT_ALLOWED` | 不支持的 HTTP 方法 |
| `RANGE_NOT_SATISFIABLE` | Range 超出文件大小 |
| `INTERNAL_ERROR` | 未预期错误 |

## 2. 接口总览

| 方法 | 路径 | 说明 |
|---|---|---|
| `GET` | `/api/health` | 健康检查 |
| `GET` | `/api/words` | 词表清单 |
| `GET` | `/api/words/:level` | 单个级别词表 |
| `GET` | `/api/audio/index` | 音频索引 |
| `GET` | `/api/audio/*` | 音频文件，支持 Range |
| `GET` | `/api/familiar` | 读取已熟悉词库 |
| `PUT` | `/api/familiar` | 整份写回已熟悉词库 |
| `GET` | `/api/settings` | 读取配置 |
| `PUT` | `/api/settings` | 整份写回配置 |
| `GET` | `/api/progress` | 读取学习进度 |
| `PUT` | `/api/progress` | 整份写回学习进度 |
| `GET` | `/api/history` | 读取训练历史 |
| `POST` | `/api/history` | 追加一轮训练记录 |
| `GET` | `/api/mistakes` | 读取错题本 |
| `PUT` | `/api/mistakes` | 整份写回错题本 |
| `GET` | `/api/custom-words` | 读取自定义词库 |
| `PUT` | `/api/custom-words` | 整份写回自定义词库 |

## 3. 系统接口

### GET /api/health

检查后端是否存活。

**响应**

```json
{
  "ok": true,
  "data": {
    "status": "ok",
    "port": 4173,
    "dist": "frontend/dist",
    "time": "2026-12-04T16:28:00+08:00"
  }
}
```

## 4. 词表接口

### GET /api/words

读取 `backend/words/_manifest.json`，返回所有可用级别。

**响应**

```json
{
  "ok": true,
  "data": {
    "version": 1,
    "levels": [
      { "key": "primary", "name": "小学", "count": 2116, "file": "words/primary.json" },
      { "key": "cet4", "name": "四级", "count": 6484, "file": "words/cet4.json" }
    ]
  }
}
```

> `key`、`file` 的实际取值以 `backend/words/_manifest.json` 为准，前端不要硬编码。

### GET /api/words/:level

读取单个级别词表。`:level` 需 URL 编码，例如 `encodeURIComponent('四级')`。

**响应**

```json
{
  "ok": true,
  "data": {
    "level": "cet4",
    "name": "四级",
    "total": 6484,
    "words": [
      {
        "word": "abacus",
        "ipaUk": "/ˈæbəkəs/",
        "ipaUs": "/ˈæbəkəs/",
        "cn": "n. 算盘",
        "pos": "n",
        "collins": 0,
        "oxford": 0,
        "bnc": 0,
        "frq": 0,
        "exchange": "",
        "levels": ["cet4"],
        "isPhrase": false
      }
    ]
  }
}
```

错误：`404 NOT_FOUND`（词表文件不存在）。

## 5. 音频接口

### GET /api/audio/index

读取 `backend/audio/index.json`。

**响应**

```json
{
  "ok": true,
  "data": {
    "abacus": {
      "us": "us/abacus.mp3",
      "uk": "uk/abacus.m4a",
      "zh": "zh/abacus.m4a"
    }
  }
}
```

路径相对于 `backend/audio/`。实际 `backend/audio/index.json` 中的条目若已包含前导 `audio/` 前缀（如 `"audio/us/abacus.mp3"`），后端 `/api/audio/*` 会自动兼容剥离一次前导 `audio/`。前端播放时拼接为 `/api/audio/${path}`。

### GET /api/audio/*

流式返回音频文件。支持 HTTP Range，便于拖动进度与音频定位。

**请求示例**

```http
GET /api/audio/us/abacus.mp3 HTTP/1.1
Range: bytes=0-1023
```

**响应示例**

```http
HTTP/1.1 206 Partial Content
Content-Type: audio/mpeg
Accept-Ranges: bytes
Content-Range: bytes 0-1023/45678
Content-Length: 1024
```

| 情况 | 响应 |
|---|---|
| 带合法 `Range` | `206`，返回指定字节段 |
| 不带 `Range` | `200`，返回完整文件，仍带 `Accept-Ranges: bytes` |
| Range 越界 | `416`，`Content-Range: bytes */<size>` |
| 文件不存在 | `404 NOT_FOUND` |

MIME：`.mp3` → `audio/mpeg`，`.m4a` → `audio/mp4`。

> 路径校验：先 `decodeURIComponent`，再拒绝 `..`、绝对路径与目录穿越；`resolve` 后必须仍位于 `backend/audio/` 内，否则返回 `403 PATH_FORBIDDEN`。

## 6. 数据接口

所有 `PUT` 都是**整份替换**，不是 patch。前端应先 `GET`、修改后再 `PUT`；后端用内存写队列 + 临时文件 + `rename` 原子写，避免并发与中断损坏文件。

### 已熟悉词库

#### GET /api/familiar

```json
{
  "ok": true,
  "data": {
    "version": 1,
    "updatedAt": "2026-12-04T16:00:00+08:00",
    "words": [
      {
        "word": "abacus",
        "level": "cet4",
        "markedAt": "2026-12-03T20:08:00+08:00",
        "sourceRound": "2026-12-03-01",
        "markCount": 1,
        "note": ""
      }
    ]
  }
}
```

#### PUT /api/familiar

请求体即上面的 `data` 对象。

**响应**

```json
{ "ok": true, "data": { "updatedAt": "2026-12-04T16:30:00+08:00" } }
```

### 配置

#### GET /api/settings

```json
{
  "ok": true,
  "data": {
    "version": 1,
    "updatedAt": "2026-12-04T16:00:00+08:00",
    "config": {
      "level": "cet4",
      "mode": "listenEnWriteBoth",
      "strategy": "newOnly",
      "familiarOption": "skip",
      "accent": "us",
      "autoPlay": true,
      "replayCount": 1,
      "rate": 1,
      "showIpa": false,
      "targetCount": 20
    }
  }
}
```

`mode` 取值：`listenEnWriteBoth` / `listenZhWriteEn` / `readZhWriteEn` / `readEnWriteZh`。

`strategy` 取值：`newOnly` / `wrongAndNew` / `randomAll`。

`familiarOption` 取值：`skip` / `include` / `onlyFamiliar`。

#### PUT /api/settings

请求体即上面的 `data` 对象，返回 `{ "ok": true, "data": { "updatedAt": "..." } }`。

### 学习进度

#### GET /api/progress

```json
{
  "ok": true,
  "data": {
    "version": 1,
    "updatedAt": "2026-12-04T16:00:00+08:00",
    "levels": {
      "cet4": {
        "seen": ["abacus", "ability"],
        "lastAt": "2026-12-04T15:50:00+08:00"
      }
    }
  }
}
```

#### PUT /api/progress

请求体即上面的 `data` 对象，返回 `{ "ok": true, "data": { "updatedAt": "..." } }`。

### 训练历史

#### GET /api/history

```json
{
  "ok": true,
  "data": {
    "version": 1,
    "updatedAt": "2026-12-04T16:00:00+08:00",
    "rounds": [
      {
        "roundId": "2026-12-04-01",
        "startedAt": "2026-12-04T15:30:00+08:00",
        "finishedAt": "2026-12-04T15:45:00+08:00",
        "level": "cet4",
        "mode": "listenEnWriteBoth",
        "source": "screen",
        "total": 10,
        "answered": 10,
        "correct": 8,
        "itemTotal": 20,
        "itemCorrect": 16,
        "items": [
          { "word": "abacus", "correct": true, "correctEn": true, "correctCn": true }
        ]
      }
    ]
  }
}
```

#### POST /api/history

请求体为**单轮记录对象**，后端追加到 `rounds` 末尾并写回。

```json
{
  "roundId": "2026-12-04-02",
  "startedAt": "2026-12-04T16:00:00+08:00",
  "finishedAt": "2026-12-04T16:10:00+08:00",
  "level": "cet4",
  "mode": "readEnWriteZh",
  "label": "12-04 四级听写",
  "source": "paper",
  "total": 10,
  "answered": 10,
  "correct": 7,
  "itemTotal": 10,
  "itemCorrect": 7,
  "items": []
}
```

返回：

```json
{ "ok": true, "data": { "roundId": "2026-12-04-02", "updatedAt": "2026-12-04T16:10:00+08:00" } }
```

字段说明：

- `source: "paper"` 表示纸质听写纸批次，"screen" 表示屏幕练习；`label` 用于批次命名。
- `itemTotal` / `itemCorrect` 是按答题项统计的正确率分母 / 分子；`listenEnWriteBoth` 每题算 2 项，其余模式每题算 1 项。旧记录没有这两个字段时，前端回退到 `answered` / `correct`。

### 错题本

#### GET /api/mistakes

```json
{
  "ok": true,
  "data": {
    "version": 1,
    "updatedAt": "2026-12-04T16:00:00+08:00",
    "words": [
      { "word": "abacus", "level": "cet4", "wrongCount": 2, "lastAt": "2026-12-04T15:45:00+08:00", "note": "" }
    ]
  }
}
```

#### PUT /api/mistakes

请求体即上面的 `data` 对象，返回 `{ "ok": true, "data": { "updatedAt": "..." } }`。

### 自定义词库

#### GET /api/custom-words

```json
{
  "ok": true,
  "data": {
    "version": 1,
    "updatedAt": "2026-12-04T16:00:00+08:00",
    "words": [
      {
        "word": "myword",
        "ipaUk": "",
        "ipaUs": "",
        "cn": "自定义释义",
        "en": "",
        "pos": "n",
        "collins": 0,
        "oxford": 0,
        "bnc": 0,
        "frq": 0,
        "exchange": "",
        "levels": ["custom"],
        "isPhrase": false
      }
    ]
  }
}
```

#### PUT /api/custom-words

请求体即上面的 `data` 对象，返回 `{ "ok": true, "data": { "updatedAt": "..." } }`。

## 7. 前端调用约定

```ts
const API = '/api'

async function apiGet<T>(path: string): Promise<T> {
  const res = await fetch(`${API}${path}`)
  const json = await res.json()
  if (!json.ok) throw new Error(json.error.message)
  return json.data as T
}

async function apiPut<T>(path: string, data: unknown): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  })
  const json = await res.json()
  if (!json.ok) throw new Error(json.error.message)
  return json.data as T
}
```

音频不走上述封装：

```ts
const src = `${API}/audio/${audioPath}` // audioPath 来自 /api/audio/index
new Audio(src).play()
```

## 8. 数据文件位置

| 接口 | 对应文件 |
|---|---|
| `/api/words` | `backend/words/_manifest.json` |
| `/api/words/:level` | `backend/words/<level>.json` |
| `/api/audio/index` | `backend/audio/index.json` |
| `/api/audio/*` | `backend/audio/*` |
| `/api/familiar` | `backend/data/familiar.json` |
| `/api/settings` | `backend/data/settings.json` |
| `/api/progress` | `backend/data/progress.json` |
| `/api/history` | `backend/data/history.json` |
| `/api/mistakes` | `backend/data/mistakes.json` |
| `/api/custom-words` | `backend/data/custom-words.json` |

这些文件都不入库；`.gitignore` 已忽略 `backend/data/`、`backend/words/`、`backend/audio/`。
