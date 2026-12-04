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
- `script/`：`start.js` 启动脚本。`node script/start.js` 同时启动后端 API 与前端静态服务，默认 `http://localhost:4173`，局域网用 `http://<本机IP>:4173` 访问。

交付 = 这三个文件夹。`wordbank-data/` 是本地素材库，不属于程序运行目录。手机 / 平板 / 电脑权重相同，使用同一套页面与功能。详细约定见 `docs/tech-architecture.md`。

## 快速启动

```bash
# 1) 前端依赖由用户手动安装
cd frontend && pnpm install

# 2) 构建前端逻辑层（只产出 frontend/dist）
pnpm build

# 3) 回到项目根，把本地素材放入后端目录（一次性）
cd ..
cp -R wordbank-data/words backend/words
cp -R wordbank-data/audio backend/audio

# 4) 启动前后端
node script/start.js
```

本机访问 `http://localhost:4173`；局域网设备访问 `http://<本机IP>:4173`。后端接口文档见 `backend/API.md`。

## 数据目录

本地完整数据位于项目根目录下的 `wordbank-data/`（已被 `.gitignore` 排除）：

```
wordbank-data/
├── words/          # 11 个级别的词表 JSON（49 MB）
├── audio/          # 英美中文释义音频，99,886 个文件（约 7.3 GB）
├── full/           # 可选：77 万词条 SQLite，123 MB
├── source/         # 构建时的原始下载文件（86 MB）
├── tools/          # 数据构建与补音脚本
└── README.md       # 数据说明
```

以上全部内容均不入库。数据本身的处理细节、字段定义、授权信息写在该目录内的 `README.md` 中。

### 分级与词数

| 级别 | 词数 | 级别 | 词数 |
|---|---:|---|---:|
| 小学 | 3,496 | 六级 | 14,215 |
| 初中 | 6,346 | 专四 | 7,143 |
| 高中 | 13,183 | 专八 | 11,184 |
| 四级 | 8,955 | 考研 | 16,961 |

另有雅思 18,530 / 托福 13,849 / GRE 9,866。

### 数据来源

- [DictionaryData](https://github.com/LinXueyuanStdio/DictionaryData)（Apache-2.0）：分级、英美双音标
- [ECDICT](https://github.com/skywind3000/ECDICT)（MIT）：中文释义、英文释义、词频、词形变化

两者均可商用。音频由有道公开发音接口慢速补充 + macOS 本机语音合成生成，`audio/index.json` 记录每个单词对应的本地音频路径，优先真人 MP3。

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
