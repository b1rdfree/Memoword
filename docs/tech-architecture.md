# Memoword 技术架构与依赖清单

> 结论：**Vite + React 前端 + Node.js 后端 + 启动脚本**。工作区的程序目录固定为三个：`script/`、`backend/`、`frontend/`。`pnpm build` 只产出前端逻辑层到 `frontend/dist/`；词表和音频由用户手动放进 `backend/words/` 与 `backend/audio/`。运行 `node script/start.js` 单进程同时启动后端 API 与前端静态服务，局域网用 `http://<本机IP>:4173` 访问。

## 1. 关键约束与对应做法

| 约束 | 做法 |
|---|---|
| 纯本地离线 | 运行时零外网；前端只请求本机后端 `/api`，后端只读本机文件 |
| 三个程序目录 | `script/` 放启动脚本，`backend/` 放 Node 服务与数据，`frontend/` 放前端源码与 `frontend/dist/`；根目录只保留 README、`.gitignore`、`docs/` 等说明文件 |
| 构建边界 | `pnpm build` 在 `frontend/` 内执行，只产出逻辑层：`frontend/dist/index.html` + `frontend/dist/assets/`；词表、音频、学习数据都不进 bundle |
| 资源放置 | 资源**不放入 `frontend/dist/`**，而是放入 `backend/words/` 与 `backend/audio/`。这样 `frontend/dist/` 可以随时重建、覆盖、删除，数据不受影响 |
| 词表 49 MB、音频 5.4 GB | 后端按请求流式读取，不整体加载；音频接口支持 HTTP Range；前端不整包拉取 |
| 长期记忆 | 后端把状态写入 `backend/data/*.json`（已熟悉词、设置、进度、历史、错题、自定义词库），原子写 + 内存写队列；前端不再用 File System Access API / IndexedDB |
| 跨端等权 | **手机 / 平板 / 电脑权重相同**。断点只决定排布（单列 / 双列 / 表格），不决定功能与体验优先级；三端功能完全一致 |
| 多页面 | `react-router-dom` 的 **HashRouter**，后端静态服务只需把未知路径回落到 `index.html` |
| 定高虚拟滚动 | `ahooks` 的 `useVirtualList`，固定行高由**容器宽度**决定，不是按设备分优先级 |
| 音频播放 | 原生 `<audio>` / `Audio`，`.mp3` 与 `.m4a` 均可，后端补 Range；`playbackRate` 做倍速，不引播放器库 |
| 打印听写纸 | 浏览器原生 `window.print()` + `@media print`，不引 html2canvas / jsPDF |
| 依赖管理 | 前端用 **pnpm**，锁文件放在 `frontend/pnpm-lock.yaml`；后端**零第三方依赖**，只用 Node 内置模块，不执行自动安装 |

## 2. 推荐技术栈

**前端**

- 构建：Vite 7 + `@vitejs/plugin-react` 5 + TypeScript 5.9
- 框架：React 19 + React DOM 19
- 路由：`react-router-dom` 7，HashRouter
- UI：`antd-mobile` 5（只当交互组件底座：Select / Dialog / Toast / Picker；视觉由统一 CSS 变量覆盖，**不按移动端优先设计**）
- Hooks / 虚拟滚动：`ahooks` 3.11 的 `useVirtualList`（`antd-mobile` 已传递依赖，直接声明用于去重）
- 状态：`zustand` 5（设置、本轮队列、历史摘要、已熟悉索引；写操作走后端 API）
- 图标：`lucide-react`（tree-shakeable）
- 样式：原生 CSS 变量 + 媒体查询，浅紫主题、深/浅双主题

**后端**

- Node.js ≥ 20.19，ES Module，零第三方依赖
- 内置模块：`http` / `fs` / `fs/promises` / `path` / `url`
- 一个进程同时提供：静态前端 + JSON API + 音频流式读取

**启动脚本**

- `script/start.js`：只做启动编排，加载 `backend/server.js`，传入 `PORT` / `HOST`
- 不装任何依赖，不参与前端构建

## 3. 目录结构

工作区 `Memoword/` 的程序部分就是这三个文件夹：

```text
Memoword/
├── script/                   # ① 启动脚本
│   ├── start.js              # 生产入口：node script/start.js
│   └── dev.js                # 开发模式后端：node script/dev.js
├── backend/                  # ② Node.js 脚本集合 + 本地数据
│   ├── server.js             # HTTP 服务主文件
│   ├── lib/
│   │   ├── static.js         # 静态文件服务 + SPA fallback
│   │   ├── store.js          # JSON 原子读写 + 写队列
│   │   ├── http.js           # 响应信封 / JSON 读取 / 405
│   │   └── audio.js          # Range / MIME 处理
│   ├── routes/
│   │   ├── words.js
│   │   ├── audio.js
│   │   ├── familiar.js
│   │   ├── settings.js
│   │   ├── progress.js
│   │   ├── history.js
│   │   ├── data.js           # GET/PUT 文档通用处理器
│   │   ├── mistakes.js
│   │   └── custom-words.js
│   ├── data/                 # 长期记忆，自动生成，用户可整体备份
│   │   ├── familiar.json
│   │   ├── settings.json
│   │   ├── progress.json
│   │   ├── history.json
│   │   ├── mistakes.json
│   │   └── custom-words.json
│   ├── words/                # ★ 用户手动放入词表（words/*.json）
│   ├── audio/                # ★ 用户手动放入音频
│   │   ├── index.json
│   │   ├── us/
│   │   ├── uk/
│   │   └── zh/
│   └── package.json          # 仅声明 node 版本，零依赖
└── frontend/                 # ③ 前端源码 + 构建产物
    ├── index.html            # Vite 入口
    ├── src/
    │   ├── app/
    │   │   ├── router.tsx
    │   │   └── providers.tsx
    │   ├── pages/
    │   │   ├── ConfigPage.tsx
    │   │   ├── RecitePage.tsx
│   │   ├── FamiliarLibraryPage.tsx
│   │   ├── DictationPage.tsx
│   │   ├── ResultEntryPage.tsx
│   │   ├── WordsPage.tsx
│   │   ├── StatsPage.tsx
│   │   └── PrintPage.tsx
    │   ├── components/
    │   │   ├── AudioButton.tsx
    │   │   └── WordCard.tsx
    │   ├── api/
    │   │   └── client.ts      # 所有 /api 请求集中在这里
    │   ├── data/
│   │   ├── wordRepository.ts
│   │   ├── audioRepository.ts
│   │   ├── round.ts
│   │   └── types.ts
    │   ├── store/
    │   │   └── useAppStore.ts # zustand，写操作调 API
    │   └── styles/
    │       └── theme.css      # CSS 变量：浅紫 + 深/浅主题
    ├── dist/                 # ★ pnpm build 产物：纯逻辑层
    │   ├── index.html
    │   └── assets/           # JS / CSS
    ├── package.json
    ├── pnpm-lock.yaml
    ├── vite.config.ts
    └── tsconfig.json
```

说明：

- **`frontend/` 既放源码也放 `frontend/dist/`**。`frontend/dist/` 是构建产物，被 `.gitignore` 忽略，随时可以删掉重建。
- `wordbank-data/` 是本地素材库（原始数据 + 构建脚本），不属于程序运行目录，也不随交付分发；只把其中的 `words/` 和 `audio/` 复制到 `backend/` 即可。
- 交付 = 这三个文件夹；用户放入词表和音频后，运行 `node script/start.js`。

## 4. 运行链路

```text
node script/start.js
        │
        ├─► backend/server.js ──► 静态目录 frontend/dist/
        │                          GET / → frontend/dist/index.html
        │
        ├─► GET /api/words/四级 ─────────► backend/words/四级.json
        ├─► GET /api/audio/index ─────────► backend/audio/index.json
        ├─► GET /api/audio/us/x.mp3 (Range)► backend/audio/us/x.mp3
        └─► PUT /api/familiar ────────────► backend/data/familiar.json
```

前后端同源，`/api` 由 Node 服务直接处理，其余路径回落到 `frontend/dist/index.html`。因此不需要 CORS，也不需要 Vite preview。

`script/start.js` 用自身路径推导目标目录，避免受当前工作目录影响：

```js
const root = fileURLToPath(new URL('..', import.meta.url))
const distDir = resolve(root, 'frontend/dist')
const backendDir = resolve(root, 'backend')
```

## 5. 后端 API 约定

| 方法 | 路径 | 说明 |
|---|---|---|
| `GET` | `/api/health` | 健康检查，返回服务状态和端口 |
| `GET` | `/api/words` | 词表清单，读 `backend/words/_manifest.json` |
| `GET` | `/api/words/:level` | 读某个级别词表，如 `四级` |
| `GET` | `/api/audio/index` | 读 `backend/audio/index.json` |
| `GET` | `/api/audio/*` | 流式返回音频，**必须支持 Range**（拖动进度、音频定位） |
| `GET` | `/api/familiar` | 读已熟悉词库 |
| `PUT` | `/api/familiar` | 整份写回（原子写），前端做乐观更新 |
| `GET` / `PUT` | `/api/settings` | 配置页设置 |
| `GET` / `PUT` | `/api/progress` | 各级别 `seenWords` 与最近学习时间 |
| `GET` / `POST` | `/api/history` | 训练轮次摘要 / 追加一轮 |
| `GET` / `PUT` | `/api/mistakes` | 错题本 |
| `GET` / `PUT` | `/api/custom-words` | 自定义词库 |

路径安全：只允许访问固定的 `backend/words` 与 `backend/audio` 根目录；先 `decodeURIComponent`，再拒绝 `..`、绝对路径和目录穿越，`resolve` 后校验仍位于允许根目录内。

完整字段、请求/响应示例、错误码与 Range 细节见 **`backend/API.md`**。除音频外，所有接口统一响应信封：成功 `{ "ok": true, "data": ... }`，失败 `{ "ok": false, "error": { "code", "message" } }`。

## 6. 前端调用方式

```ts
const API = '/api'

async function apiGet<T>(path: string): Promise<T> {
  const res = await fetch(`${API}${path}`)
  const json = await res.json()
  if (!json.ok) throw new Error(json.error.message)
  return json.data as T
}

apiGet(`/words/${encodeURIComponent(level)}`)
apiGet('/audio/index')

const src = `${API}/audio/${audioPath}` // audioPath 来自 index.json，如 us/abacus.mp3
new Audio(src).play() // 音频是二进制流，不走 JSON 信封
```

`audio/index.json` 保留原有相对路径格式（`us/xxx.mp3` / `uk/xxx.mp3` / `zh/xxx.m4a`），由后端统一加前缀，不需要前端再拼 `BASE_URL`。

前端不再有 `src/persistence/`：已熟悉词、设置、进度等的读写全部收敛到 `frontend/src/api/client.ts`，zustand action 里调用。

## 7. Vite 配置

配置文件放在 `frontend/vite.config.ts`，构建产物默认输出到 `frontend/dist/`，开发时把 `/api` 代理到后端：

```ts
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  base: './',
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    proxy: {
      '/api': 'http://localhost:4173',
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
})
```

`base: './'` 让静态资源按相对路径解析，`frontend/dist/` 放在任意子目录都能跑。

## 8. 构建、放数据与启动

```bash
# 1) 安装与构建（只在 frontend 内执行）
cd frontend
pnpm install     # 由你手动执行，不自动跑
pnpm build       # 输出 frontend/dist，不复制任何资源

# 2) 回到项目根，把资源放进后端目录（一次性操作，之后重建 dist 不用再做）
cd ..
cp -R wordbank-data/words/. backend/words/
cp -R wordbank-data/audio/. backend/audio/

# 3) 启动：一个进程同时起前后端
node script/start.js
```

开发时不需要 `pnpm build`，用 `dev.js` 只启动 API，静态页面交给 Vite：

```bash
node script/dev.js            # 后端 4173，不检查 frontend/dist
cd frontend && pnpm dev       # 前端 5173，/api 自动代理到 4173
```

`script/start.js` 读取 `PORT`（默认 `4173`）与 `HOST`（默认 `0.0.0.0`），启动前检查 `frontend/dist/index.html` 是否存在；缺失时给出明确提示，不静默失败。`script/dev.js` 读取同样的 `PORT` / `HOST`（默认 `127.0.0.1`），跳过 dist 检查，只启动 API。

开发模式访问：`http://localhost:5173`

生产模式本机访问：`http://localhost:4173`

局域网设备访问：先查本机 IP，再用 `http://<本机IP>:4173`。

```bash
# macOS 查局域网 IP
ipconfig getifaddr en0
```

手机 / 平板 / 电脑必须在同一 Wi-Fi 下；首次访问若被 macOS 防火墙拦截，需要在「系统设置 → 网络 → 防火墙」放行 Node 或对应端口。三端权重相同，不需要为某一端单独部署。

## 9. 后端实现要点

- **原子写**：先写 `xxx.json.tmp`，`flush` 后 `rename` 覆盖；同一文件用内存 Promise 队列串行化，避免并发写坏文件。
- **内存缓存**：启动时读入 `backend/data/*.json`，读请求直接返回内存对象；写成功后更新缓存。
- **Range**：解析 `Range: bytes=start-end`，返回 `206 Partial Content` + `Content-Range` + `Accept-Ranges: bytes`，并给出正确 MIME（`.mp3` / `.m4a` / `.json`）。
- **无外网**：不接 CDN、不转发外部请求、不做遥测。
- **零依赖**：不引入 express；Node 内置 `http` + `fs.createReadStream` 足够覆盖静态服务、JSON API 和音频流。

长期记忆文件结构示例：

```jsonc
// backend/data/familiar.json
{
  "version": 1,
  "updatedAt": "2026-12-04T12:00:00Z",
  "words": [
    { "word": "abacus", "level": "六级", "markedAt": "...", "sourceRound": "r-12", "markCount": 1 }
  ]
}
```

```jsonc
// backend/data/progress.json
{
  "version": 1,
  "levels": {
    "六级": { "seen": ["abacus", "ability"], "lastAt": "..." }
  }
}
```

## 10. 依赖清单

`frontend/package.json`（已去掉 `idb` 和 `@types/wicg-file-system-access`）：

```json
{
  "name": "memoword-frontend",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "packageManager": "pnpm@12.4.1",
  "engines": {
    "node": ">=20.19.0",
    "pnpm": ">=10.0.0"
  },
  "scripts": {
    "dev": "vite --host 0.0.0.0",
    "build": "tsc --noEmit && vite build",
    "typecheck": "tsc --noEmit"
  },
  "dependencies": {
    "ahooks": "^3.11.0",
    "antd-mobile": "^5.43.0",
    "lucide-react": "^1.87.0",
    "react": "^19.3.1",
    "react-dom": "^19.3.1",
    "react-router-dom": "^7.18.7",
    "zustand": "^5.1.0"
  },
  "devDependencies": {
    "@types/react": "^19.3.3",
    "@types/react-dom": "^19.3.0",
    "@vitejs/plugin-react": "^5.2.0",
    "typescript": "^5.9.3",
    "vite": "^7.3.8"
  }
}
```

`backend/package.json`（零依赖）：

```json
{
  "name": "memoword-backend",
  "private": true,
  "type": "module",
  "engines": {
    "node": ">=20.19.0"
  }
}
```

`script/` 不需要 `package.json`，只放 `start.js` 等脚本。

按你的习惯，**不自动执行安装**，确认后由你手动在 `frontend/` 里 `pnpm install`。后端和启动脚本不需要安装任何东西。

## 11. 依赖复杂度复核

| 项 | 判断 |
|---|---|
| 前端运行时依赖 7 个 | 比上一版少了 `idb`，因为持久化移到后端 |
| 后端依赖 0 个 | 只用 Node 内置模块，交付包不需要 `node_modules` |
| `antd-mobile` | 唯一偏重的库，省掉 Select / Dialog / Toast / Picker 自研成本；仅作交互底座，视觉由 CSS 变量控制 |
| `ahooks` | `antd-mobile` 已传递依赖，直接声明用于去重 |
| `lucide-react` | tree-shakeable，只打包用到的图标 |
| `zustand` | 小而稳，避免 Context + reducer 样板代码 |

结论：**前端简洁、后端零依赖**。交付 = `script/` + `backend/` + `frontend/`（其中 `frontend/dist/` 是前端产物），用户放入词表和音频后 `node script/start.js` 即可。

## 12. 没有引入这些包

| 包 | 不放的原因 |
|---|---|
| `express` / `koa` | Node 内置 `http` 已足够，后端保持零依赖 |
| `idb` | 长期记忆改由后端 JSON 文件保存，不再需要浏览器本地库 |
| `react-window` | 已被 `ahooks/useVirtualList` 覆盖 |
| `tailwindcss` | 变量不多，原生 CSS 变量即可；少一层构建配置 |
| `dayjs` / `date-fns` | 原生 `Date` / `Intl.DateTimeFormat` 够用 |
| `axios` | 原生 `fetch` 足够 |
| `html2canvas` / `jspdf` | 打印用浏览器原生打印样式即可 |
| 测试框架 | 首版先落地功能；需要时再单独加 Vitest + Testing Library |

## 13. 版本选择说明

- Vite 7.3.8 保守稳定，和 `@vitejs/plugin-react` 5.2.0 组合可靠。
- TypeScript 5.9.3，避免新编译器带来的类型生态兼容问题。
- React 19 与 `antd-mobile` 5.43、`react-router-dom` 7.18、`zustand` 5.1、`ahooks` 3.11 的 peer 均兼容。
- 本机环境：Node v22.22.2、pnpm 12.4.1，满足工具链要求；后端零依赖，换机器只要装有 Node ≥ 20 即可。

## 14. 实现状态与交付步骤

代码已按当前分支实现完毕，未新建 feature 分支，也未执行依赖安装 / 构建。

```bash
# 1) 手动安装前端依赖（用户操作）
cd frontend
pnpm install

# 2) 构建前端逻辑层
pnpm build

# 3) 把本地素材复制到后端目录（一次性；重建 dist 不用再做）
cd ..
cp -R wordbank-data/words/. backend/words/
cp -R wordbank-data/audio/. backend/audio/

# 4) 启动
node script/start.js
```

实现覆盖：

- 后端：`/api` 全部接口、`backend/data/*.json` 原子写、音频 Range、静态托管与 SPA fallback。
- 前端：配置 / 背诵 / 已熟悉词库 / 听写 / 结果录入 / 词库与错题 / 统计 / 打印 8 个页面。
- 规则：同轮无放回抽词、已熟悉原位补位与 10 秒撤销、纸笔作答、结果录入制、双项模式按答题项统计、纸质批次回录、A4 听写纸与独立答案页。
- 校验：后端与启动脚本 `node --check` 通过；前端相对导入 / 导出一致性检查通过。由于未安装依赖，尚未做 TypeScript 类型检查与实际构建。
