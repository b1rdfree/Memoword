# Memoword

本地离线的英语单词学习网页项目。

## 当前状态

- ✅ 词库数据已在本地准备好（见下方「数据」）
- ✅ 前后端代码已实现（配置 / 背诵 / 已熟悉词库 / 听写 / 结果录入 / 词库与错题 / 统计 / 打印）
- ⬜ 前端依赖尚未安装、尚未构建；由用户手动执行

本仓库只保存**代码和 README**；整个 `wordbank-data/` 目录（含词表、音频、SQLite、原始数据和构建脚本）体积很大，不入库，由本地自行保存。克隆仓库后需要按下面的说明把数据放到本地，程序才能运行。

## 程序结构

工作区的程序目录固定为三个：

- `frontend/`：React + Vite 源码与构建产物。在 `frontend/` 内执行 `pnpm build`，只产出逻辑层到 `frontend/dist/`，不打包词表、音频或学习数据。
- `backend/`：Node.js 脚本集合，零第三方依赖；负责 JSON API、长期记忆（`backend/data/*.json`）和音频流式读取。用户手动把词表放进 `backend/words/`、音频放进 `backend/audio/`。接口文档见 `backend/API.md`。
- `script/`：`start.js` 是生产启动脚本，`dev.js` 是开发模式后端脚本。`node script/start.js` 同时启动后端 API 与前端静态服务，默认 `http://localhost:4173`；开发时用 `node script/dev.js` 只启动 API，前端由 Vite 提供。

交付 = 这三个文件夹。`wordbank-data/` 是本地素材库，不属于程序运行目录。手机 / 平板 / 电脑权重相同，使用同一套页面与功能。详细约定见 `docs/tech-architecture.md`。

## 快速启动

```bash
# 1) 前端依赖由用户手动安装
cd frontend && pnpm install

# 2) 构建前端逻辑层（只产出 frontend/dist）
pnpm build

# 3) 回到项目根，把本地素材放入后端目录（一次性）
cd ..
cp -R wordbank-data/words/. backend/words/
cp -R wordbank-data/audio/. backend/audio/

# 4) 启动前后端
node script/start.js
```

本机访问 `http://localhost:4173`；局域网设备访问 `http://<本机IP>:4173`。后端接口文档见 `backend/API.md`。

## 开发模式

开发模式不需要 `pnpm build`，但需要先把词表和音频放进 `backend/words/`、`backend/audio/`（同上第 3 步）。

```bash
# 终端 A：只启动后端 API（4173，不检查 frontend/dist）
node /Users/nonight/private/Memoword/script/dev.js

# 终端 B：Vite 开发服务器（5173，/api 自动代理到 4173）
cd /Users/nonight/private/Memoword/frontend
pnpm dev
```

浏览器打开 `http://localhost:5173`。生产启动仍用 `node script/start.js`，访问 4173。

## 数据目录

本地完整数据位于项目根目录下的 `wordbank-data/`（已被 `.gitignore` 排除）：

```
wordbank-data/
├── words/          # 11 个级别的词表 JSON（30 MB）
├── audio/          # 英美中文释义音频，64,560 个文件（约 5.4 GB）
├── source/         # 构建时的原始下载文件（86 MB）
├── tools/          # 数据构建、清理与补音脚本
└── README.md       # 数据说明
```

只保留这四项加说明文档。`full/`（SQLite 全量词典）和各备份目录已移到废纸篓；需要时 `build_data.py` 会自动重建 `full/`。从废纸篓恢复时，把对应目录拖回 `wordbank-data/` 即可。

以上全部内容均不入库。数据本身的处理细节、字段定义、授权信息写在该目录内的 `README.md` 中。

### 分级与词数

词表已清理：只保留**有中文释义的单个单词**，已删除词组、无释义词条、带数字词条和英文释义字段。合计 95,949 词。

| 级别 | 词数 | 级别 | 词数 |
|---|---:|---|---:|
| 小学 | 2,116 | 六级 | 10,560 |
| 初中 | 4,159 | 专四 | 6,965 |
| 高中 | 9,307 | 专八 | 10,840 |
| 四级 | 6,484 | 考研 | 12,317 |

另有雅思 12,565 / 托福 11,351 / GRE 9,285。

### 数据来源

- [DictionaryData](https://github.com/LinXueyuanStdio/DictionaryData)（Apache-2.0）：分级、英美双音标
- [ECDICT](https://github.com/skywind3000/ECDICT)（MIT）：中文释义、英文释义、词频、词形变化

两者均可商用。音频由有道公开发音接口慢速补充 + macOS 本机语音合成生成，`audio/index.json` 记录每个单词对应的本地音频路径，优先真人 MP3。

词表清理规则写在 `wordbank-data/tools/clean_words.py`，音频清理规则写在 `clean_audio.py`；需要重建时先跑 `build_data.py`（已内置同样的过滤），再依次跑两个清理脚本兜底。清理前的备份已移到废纸篓（`~/.Trash/Memoword-*`，含原始词表、31,085 个被清音频与旧 backend 副本），需要回滚时拖回即可。`backend/audio` 与 `wordbank-data/audio` 是硬链接副本，音频只读，不额外占空间。

## 本地复现数据

如果你需要在另一台机器上重建数据（脚本随 `wordbank-data/` 一起保存在本地，不随仓库分发）：

```bash
cd wordbank-data
python3 tools/build_data.py              # 从 source/ 重建词表与 SQLite
python3 tools/generate_local_audio.py --accent both --workers 24
python3 tools/fetch_audio.py --accent us --limit 2000 --workers 3
python3 tools/build_audio_index.py
```

脚本仅依赖 Python 标准库。`fetch_audio.py` 已做慢速分批、随机间隔和退避处理，避免被目标站点判定为扫描器。

## 开发约定

- 功能分支按当时约定执行；本次实现直接在当前分支完成
- `.workbuddy/` 下的会话缓存、笔记、日志不入库
- 数据文件不入库；仓库体积保持轻量
