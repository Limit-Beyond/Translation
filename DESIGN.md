# AI 翻译助手 —— 项目设计说明文档

> 基于 `principle.md` 系统性拆解框架，从架构、代码、数据流、安全、部署等维度对当前代码（Phase 3）进行全面梳理。
> 当前版本：v0.3.0（Phase 3 体验打磨）

---

## 一、全局视图：项目定位与运行方式

### 1.1 核心业务

AI 翻译助手是一个前后端分离的 Web 应用，核心解决"调用 LLM 进行高质量翻译"的工程和体验问题。Phase 3 在 Phase 2 的 SSE 流式翻译基础上，引入了持久化、术语控制、防抖、限流、批量翻译等工程能力，使产品从"能跑"向"能用"演进。

**核心价值维度**：

| 维度 | Phase 3 交付 | 工程意义 |
|------|-------------|----------|
| 流式体验 | SSE 逐字推送，打字机效果 | 2~8 秒翻译过程有实时反馈 |
| 格式保护 | Prompt 约束 + 术语库注入 | "React" 不会被译成 "反应" |
| 成本与可靠性 | 限流（60s/30次）、字符上限（3000）、AbortController | API 额度不被刷爆，请求可取消 |
| 记忆能力 | SQLite 持久化历史记录 + 术语库 | 用户可回溯、可控制翻译行为 |
| 批量效率 | 多行并发翻译（Semaphore 3 并发） | 一次性处理多条文本 |

### 1.2 项目边界与架构图

```
┌─────────────────────────────────────────────────────────────┐
│                        Browser                               │
│   React 18 + TypeScript + Vite + Tailwind CSS               │
│   ├─ 双栏翻译界面（原文/译文）                               │
│   ├─ 历史记录侧边栏（点击查看/删除/回填）                    │
│   ├─ 术语库侧边栏（增删查，注入 Prompt）                     │
│   ├─ 实时翻译开关（防抖 800ms）                              │
│   ├─ 批量翻译开关（多行并发）                                │
│   └─ 复制译文 / Web Speech API 朗读                         │
│                         │ HTTP (SSE / REST)                  │
│                         ▼                                    │
│   ┌────────────────────────────────────────────────────┐   │
│   │   Vite Dev Server (Proxy) / Nginx (prod)           │   │
│   │   /api/*  →  FastAPI @ localhost:8000              │   │
│   └────────────────────────────────────────────────────┘   │
│                         │                                    │
│   ┌────────────────────────────────────────────────────┐   │
│   │   FastAPI (Python)                                 │   │
│   │   ├─ /api/translate  → SSE 流式翻译 + 批量翻译      │   │
│   │   ├─ /api/history    → 历史记录 CRUD               │   │
│   │   ├─ /api/glossary   → 术语库 CRUD                 │   │
│   │   ├─ /healthz        → 健康检查                    │   │
│   │   ├─ 限流（内存 dict：IP → 时间戳列表）             │   │
│   │   └─ 字符校验（≤3000）                             │   │
│   └────────────────────────────────────────────────────┘   │
│                         │                                    │
│   ┌────────────────────────────────────────────────────┐   │
│   │   SQLite (aiosqlite async)                         │   │
│   │   ├─ translations 表（历史记录，最近 20 条查询）     │   │
│   │   └─ glossary 表（术语词典，翻译前读取注入 Prompt）  │   │
│   └────────────────────────────────────────────────────┘   │
│                         │                                    │
│   ┌────────────────────────────────────────────────────┐   │
│   │   DeepSeek API (OpenAI-compatible)                 │   │
│   │   model: deepseek-chat                             │   │
│   │   timeout: 30s                                     │   │
│   └────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
```

### 1.3 本地运行步骤

```bash
# 1. 安装后端依赖
pip install -r requirements.txt

# 2. 配置 API Key
cp .env.example .env
# 编辑 .env，填入 DEEPSEEK_API_KEY=sk-...

# 3. 启动后端（从 backend 目录）
cd backend && uvicorn main:app --reload --port 8000

# 4. 启动前端（新终端）
cd frontend
npm install
npm run dev          # Vite 默认端口 5173，已配置 proxy 到 8000

# 5. 访问 http://localhost:5173
```

### 1.4 环境管理

| 文件 | 用途 | 是否提交 |
|------|------|----------|
| `.env` | 本地开发配置（含真实 API Key） | ❌ `.gitignore` |
| `.env.example` | 模板，仅变量名 | ✅ |

当前仅有 `dev` 环境。Phase 5 将引入 `.env.prod`、Docker 多阶段构建和多环境配置管理。

---

## 二、项目骨架：技术栈与目录结构

### 2.1 后端（Python / FastAPI）

**框架选择**：FastAPI + Uvicorn
- 原生 `async/await` 支持，与 SSE 流式输出配合自然
- 自动 OpenAPI / Swagger 文档生成
- SQLAlchemy 2.0 async ORM 成熟生态

**分层架构**：

| 层级 | 文件/目录 | 职责 |
|------|----------|------|
| **入口** | `main.py` | FastAPI App 创建、CORS、lifespan（启动时 `init_db()`）、路由注册 |
| **路由层** | `routers/translate.py` | `/api/translate` SSE 流式翻译：字符校验、限流、术语读取、批量/单条分发 |
| | `routers/history.py` | `/api/history` 历史记录：GET 最近 20 条、DELETE 单条 |
| | `routers/glossary.py` | `/api/glossary` 术语库：GET 全部、POST 添加、DELETE 单条 |
| **业务层** | `services/translator.py` | 翻译编排：根据术语库动态组装 System Prompt，调用 LLM 流式输出 |
| **数据层** | `database.py` | SQLAlchemy async 引擎（`sqlite+aiosqlite`）、会话工厂、`get_db` Dependency |
| | `models.py` | ORM 模型：`Translation`（历史）、`Glossary`（术语） |
| **基础设施** | `llm_client.py` | OpenAI SDK 封装 DeepSeek 接口；`translate`（同步，批量用）、`translate_stream`（异步，SSE 用） |
| | `prompts.py` | Prompt 模板集中管理：`build_system_prompt`、`build_system_prompt_with_glossary` |

**后端目录树**：

```
backend/
├── main.py                  # FastAPI 入口、CORS、lifespan、路由注册
├── database.py              # SQLAlchemy async engine + AsyncSession + init_db
├── models.py                # ORM: Translation, Glossary
├── llm_client.py            # OpenAI client wrapper (DeepSeek API)
├── prompts.py               # Prompt template builder（支持术语注入）
├── cli.py                   # Phase 1 CLI 入口（保留，复用 llm_client + prompts）
├── routers/
│   ├── translate.py         # /api/translate (SSE, 限流, 批量, 断开检测)
│   ├── history.py           # /api/history (CRUD, 最近 20 条)
│   └── glossary.py          # /api/glossary (CRUD, 查重校验)
└── services/
    └── translator.py        # 翻译编排：Prompt 组装 → LLM 调用（含术语注入）
```

### 2.2 前端（React 18 + TypeScript + Vite + Tailwind CSS）

| 层级 | 文件/目录 | 职责 |
|------|----------|------|
| **入口** | `main.tsx` / `App.tsx` | React 挂载根组件，页面级布局 |
| **组件层** | `components/TranslateBox.tsx` | 核心双栏翻译界面：语言选择、工具栏（实时/批量开关）、历史/术语按钮、复制/朗读、字符计数 |
| | `components/LanguageSelect.tsx` | 语言下拉选择器（复用于源/目标语言） |
| | `components/HistoryPanel.tsx` | 历史记录侧边栏：加载列表、点击回填输入框、删除单条 |
| | `components/GlossaryPanel.tsx` | 术语库侧边栏：添加表单（原文/译法/备注）、列表展示、删除 |
| **Hooks** | `hooks/useTranslate.ts` | SSE fetch 封装：AbortController 管理、流式数据解析（chunk / batch_line / batch_start / done / error）、状态机 |
| | `hooks/useDebounce.ts` | 通用防抖 Hook（800ms） |
| | `hooks/useHistory.ts` | 历史记录 API 封装：GET `/api/history`、DELETE `/api/history/{id}`、乐观删除 |
| | `hooks/useGlossary.ts` | 术语库 API 封装：GET `/api/glossary`、POST `/api/glossary`、DELETE `/api/glossary/{id}`、乐观更新 |
| **常量** | `constants.ts` | 语言列表硬编码（中/英/日/韩/法） |

**前端目录树**：

```
frontend/
├── vite.config.ts           # Vite 配置：端口 5173、proxy /api → localhost:8000
├── tailwind.config.js       # Tailwind CSS 内容扫描路径
├── postcss.config.js        # PostCSS 插件（tailwind + autoprefixer）
├── package.json             # React 18 + Vite + Tailwind
├── index.html               # HTML 入口
└── src/
    ├── main.tsx             # React DOM 挂载
    ├── App.tsx              # 根组件（仅渲染 TranslateBox）
    ├── index.css            # @tailwind directives + body 样式
    ├── constants.ts         # LANGUAGES 数组
    ├── components/
    │   ├── TranslateBox.tsx     # 核心翻译界面（双栏 + 工具栏 + 侧边栏控制）
    │   ├── LanguageSelect.tsx   # 语言选择下拉
    │   ├── HistoryPanel.tsx     # 历史记录侧边栏
    │   └── GlossaryPanel.tsx    # 术语库侧边栏
    └── hooks/
        ├── useTranslate.ts      # SSE 流式请求 Hook（含批量模式）
        ├── useDebounce.ts       # 防抖 Hook
        ├── useHistory.ts        # 历史记录 API Hook
        └── useGlossary.ts       # 术语库 API Hook
```

### 2.3 依赖清单

**后端（`requirements.txt`）**：

| 包 | 版本 | 用途 |
|----|------|------|
| `fastapi` | ≥0.110.0 | Web 框架 |
| `uvicorn[standard]` | ≥0.27.0 | ASGI 服务器 |
| `sqlalchemy` | ≥2.0.0 | ORM |
| `aiosqlite` | ≥0.19.0 | SQLite 异步驱动 |
| `openai` | ≥1.0.0 | LLM API 客户端（兼容 DeepSeek） |
| `python-dotenv` | ≥1.0.0 | 环境变量加载 |
| `pydantic` | FastAPI 自带 | 请求体验证 |

**前端（`package.json`）**：

| 包 | 版本 | 用途 |
|----|------|------|
| `react` / `react-dom` | ^18.3.0 | UI 框架 |
| `typescript` | ^5.4.0 | 类型系统 |
| `vite` | ^5.4.0 | 构建工具 |
| `@vitejs/plugin-react` | ^4.3.0 | React HMR |
| `tailwindcss` | ^3.4.0 | 原子化 CSS |
| `postcss` / `autoprefixer` | ^8.4 / ^10.4 | CSS 处理 |

---

## 三、通信管道：前后端连接方式

### 3.1 API 风格

采用 **RESTful + SSE（Server-Sent Events）** 混合风格：

| 端点 | 方法 | 功能 | 响应类型 |
|------|------|------|----------|
| `/api/translate` | POST | 翻译（单条流式 / 批量并发） | SSE `text/event-stream` |
| `/api/history` | GET | 获取最近 20 条历史 | JSON |
| `/api/history/{id}` | DELETE | 删除单条历史 | JSON |
| `/api/glossary` | GET | 获取全部术语 | JSON |
| `/api/glossary` | POST | 添加术语（409 查重） | JSON |
| `/api/glossary/{id}` | DELETE | 删除术语 | JSON |
| `/healthz` | GET | 健康检查 | JSON `{"status": "ok"}` |

### 3.2 SSE 流式通信协议

前后端约定 SSE 消息格式（JSON 内嵌）：

```
# 单条翻译流
data: {"type": "chunk", "content": "你好"}
data: {"type": "chunk", "content": "世界"}
data: {"type": "done"}

# 批量翻译流
data: {"type": "batch_start", "total": 3}
data: {"type": "batch_line", "index": 0, "content": "译文1"}
data: {"type": "batch_line", "index": 1, "content": "译文2"}
data: {"type": "done"}

# 错误（流内）
data: {"type": "error", "message": "网络超时，请检查网络后重试"}
```

**前端解析**（`useTranslate.ts`）：
- `ReadableStream.getReader()` 逐字节读取
- `TextDecoder` 解码为 UTF-8
- 按 `\n` 拆行，识别 `data:` 前缀
- `JSON.parse` 后根据 `type` 字段分发状态更新

**后端 SSE 响应头**：
```python
headers={
    "Cache-Control": "no-cache",
    "Connection": "keep-alive",
    "X-Accel-Buffering": "no",  # 禁用 Nginx 缓冲
}
```

### 3.3 跨域处理

- **开发环境**：Vite `vite.config.ts` 配置 `proxy: {'/api': 'http://localhost:8000'}`，前端请求走代理，无跨域
- **后端 CORS**：`main.py` 精确允许 `http://localhost:5173`，`allow_credentials=True`，非 `*`

### 3.4 前端请求封装策略

**未使用 axios**，全部原生 `fetch`：

- `useTranslate.ts`：封装 SSE fetch，内部管理 `AbortController`，支持请求取消
- `useHistory.ts` / `useGlossary.ts`：封装普通 REST API，独立处理 loading / error / 乐观更新

**无全局请求拦截器**，每个 Hook 独立处理错误。Phase 5 如需统一 Token 附加、重试逻辑，可引入 axios 或封装 `apiClient.ts`。

---

## 四、数据库与数据模型

### 4.1 数据库选型

**SQLite**（开发阶段），通过 `aiosqlite` 驱动配合 SQLAlchemy 2.0 async ORM。

Phase 5 计划迁移至 PostgreSQL，只需替换 `create_async_engine` 中的连接字符串，ORM 层零改动。

### 4.2 表结构

```sql
-- translations（翻译历史）
CREATE TABLE translations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  source_text TEXT NOT NULL,       -- 原文
  result_text TEXT NOT NULL,       -- 译文
  source_lang VARCHAR(50) NOT NULL,-- 源语言
  target_lang VARCHAR(50) NOT NULL,-- 目标语言
  model VARCHAR(100) DEFAULT 'deepseek-chat',
  tokens_used INTEGER,             -- Token 用量（预留）
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- glossary（术语词典）
CREATE TABLE glossary (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  term VARCHAR(255) NOT NULL,      -- 原文术语
  translation VARCHAR(255) NOT NULL,-- 目标译法
  note TEXT,                       -- 备注
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

两表无关联关系，相互独立。`glossary.term` 和 `translation` 加了 `index=True` 便于查询。

### 4.3 ORM 使用方式

- **声明式基类**：`Base = declarative_base()`（`database.py`）
- **模型定义**：`models.py` 中使用 `Column()` 定义字段
- **异步会话**：`AsyncSessionLocal` + `get_db()` Dependency 注入路由
- **查询风格**：SQLAlchemy 2.0 `select()` + `async` / `await`
- **启动初始化**：`lifespan` 中 `await init_db()` → `Base.metadata.create_all()`

### 4.4 缓存

当前 **无 Redis**。限流使用内存字典：

```python
_rate_limit_store: dict[str, list[float]] = {}
# 键：客户端 IP，值：最近请求时间戳列表（仅保留 60 秒内）
```

Phase 5 将引入 Redis，用于：
- 分布式限流（替代内存 dict）
- 翻译结果缓存（`key = hash(text+src+tgt+model+glossary_hash)`）
- Session 存储（JWT 黑名单）

---

## 五、安全与认证

### 5.1 认证方式

**Phase 3 无用户认证**，所有 API 均为匿名可访问。Phase 5 计划引入 JWT。

### 5.2 已实施的安全措施

| 措施 | 实现位置 | 说明 |
|------|----------|------|
| API Key 隔离 | `llm_client.py` | Key 仅存在于后端 `.env`，前端不可见；缺失则 `sys.exit(1)` |
| 输入长度校验 | `routers/translate.py:208` | 单次文本 ≤ 3000 字符，超长返回 HTTP 400 |
| 请求频率限制 | `routers/translate.py:34` | 同 IP 60s 内 ≤ 30 次请求，超限返回 HTTP 429 |
| CORS 白名单 | `main.py:36` | 仅允许 `http://localhost:5173`，非 `*` |
| 异常信息脱敏 | `llm_client.py` | API Key 无效、超时等转换为可读提示，不暴露原始异常栈 |
| 术语查重 | `routers/glossary.py:55` | 添加重复术语返回 HTTP 409 |

### 5.3 待完善（Phase 5）

- JWT / Session 用户认证
- 翻译结果 XSS 过滤（译文直接渲染到 DOM）
- HTTPS 强制
- 文件上传类型校验（Phase 4 引入文档翻译时）
- 日限额配置（费用护栏）

---

## 六、关键业务流程：端到端链路

### 6.1 流程一：单条流式翻译 + 历史保存

```
用户在前端输入文本 → 点击"开始翻译"
  │
  ▼
useTranslate.translate()
  ├─ abort() 取消旧请求（AbortController）
  ├─ fetch('/api/translate', {body: {...}, signal: abortController.signal})
  ▼
FastAPI: POST /api/translate
  ├─ 字符长度校验（≤3000）→ 不通过则 400
  ├─ 限流检查（_check_rate_limit）→ 超限则 429
  ├─ _get_glossary_terms() 从 DB 读取全部术语
  ├─ is_batch=false → sse_generator()
  ▼
sse_generator()
  ├─ translate_text_stream(text, source, target, glossary_terms)
  │   ├─ build_system_prompt_with_glossary() ← prompts.py
  │   │   └─ 拼接："以下术语请原样保留或按用户提供译法：term → translation"
  │   └─ llm_client.translate_stream(system_prompt, user_message)
  │       └─ OpenAI client.chat.completions.create(stream=True)
  │           └─ DeepSeek API → 逐 chunk 返回
  │
  ├─ 每收到 chunk → yield SSE "data: {type: chunk, content: ...}"
  ├─ 检测 await request.is_disconnected() → 断开则 break
  ├─ 流结束 → yield SSE "data: {type: done}"
  └─ 异步保存到 translations 表（_save_translation，失败不影响翻译结果）
  ▼
前端 reader.read() 逐行解析
  ├─ type=chunk → result += content → setState({result})
  ├─ type=done → setState({loading: false})
  └─ 触发 useEffect[loading] → fetchHistory() 刷新历史侧边栏
```

### 6.2 流程二：防抖自动翻译

```
用户在前端输入框打字
  │
  ▼
onChange → setText() → 触发 re-render
  │
  ▼
useDebounce(text, 800) → 800ms 内无新输入才更新 debouncedText
  │
  ▼
useEffect[debouncedText]
  ├─ 检查 autoTranslate === true（从 localStorage 读取默认值）
  ├─ 检查 debouncedText.trim() 非空
  ├─ 检查 !loading（避免重叠请求）
  └─ 满足条件 → translate(debouncedText, sourceLang, targetLang)
  ▼
后续流程同 6.1
```

**关键设计点**：
- 防抖延迟 800ms，打字频繁时不刷 API
- `autoTranslate` 状态持久化到 `localStorage`
- `loading` 状态互锁：翻译中防抖不触发新请求

### 6.3 流程三：批量翻译

```
用户开启"批量翻译"开关，输入多行文本 → 点击"批量翻译"
  │
  ▼
FastAPI: POST /api/translate
  ├─ is_batch=true 且包含换行符 → batch_sse_generator()
  ▼
batch_sse_generator()
  ├─ 按 \n 切分，过滤空行 → lines[]
  ├─ yield batch_start（通知前端总条数）
  ├─ asyncio.Semaphore(3) 限制并发数
  ├─ 为每行创建 asyncio.Task：_translate_line()
  │   └─ asyncio.to_thread(translate, line, ...)  # 调用非流式 API
  ├─ asyncio.gather() 等待全部完成
  ├─ 每完成一行 → yield batch_line（含 index + content）
  ├─ yield done
  └─ 合并所有结果保存到 translations 表
```

**设计权衡**：
- 批量使用**非流式 API**（`llm_client.translate()`），避免多行 SSE 消息交织的复杂度
- 每行独立调用 LLM，通过 `asyncio.to_thread` 将同步阻塞调用放到线程池
- `Semaphore(3)` 控制并发，防止瞬间向 API 发送过多请求

### 6.4 流程四：术语库注入 Prompt

```
用户在 GlossaryPanel 添加术语：React → 不译
  │
  ▼
POST /api/glossary → 查重（409 保护）→ 存入 glossary 表
  │
  ▼
下次翻译时
  ├─ _get_glossary_terms() 查询全部术语
  ├─ 传给 translate_text_stream(glossary_terms=[{term, translation}, ...])
  ├─ prompts.build_system_prompt_with_glossary()
  │   └─ base + "以下术语请原样保留或按用户提供译法：React → 不译，CEO → 首席执行官"
  └─ 注入 LLM 的 system message
```

### 6.5 流程五：请求取消链路

```
用户点击"取消" / 发起新翻译 / 关闭页面
  │
  ▼
useTranslate.cancel() → abortController.abort()
  │
  ▼
fetch() 发送 AbortSignal → 浏览器关闭 TCP 连接
  │
  ▼
FastAPI: await request.is_disconnected() → True
  │
  ▼
sse_generator() / batch_sse_generator() break
  └─ 停止 yield，不再消费 LLM 流，节省 API 成本
```
部署
---

## 七、与运维

### 7.1 容器化

当前 **无 Dockerfile / docker-compose.yml**，Phase 5 将补充。

### 7.2 反向代理

开发环境通过 Vite proxy 解决前后端跨域。生产环境预计配置：

```nginx
server {
    listen 80;
    location /api/ {
        proxy_pass http://backend:8000/;
        proxy_buffering off;  # SSE 必须禁用缓冲
    }
    location / {
        root /var/www/frontend;
        try_files $uri $uri/ /index.html;  # SPA 路由回退
    }
}
```

### 7.3 健康检查

`GET /healthz` → `{"status": "ok"}`，可用于负载均衡健康探测和监控告警。

### 7.4 监控与日志

当前仅使用 `print()` 输出启动日志和错误信息。Phase 5 规划：
- 结构化日志（`loguru` / `structlog`）
- `request_id` 贯穿全链路
- 记录 tokens_used、latency_ms、provider 等metrics

---

## 八、测试与质量保障

### 8.1 当前状态

**无自动化测试**，项目处于快速迭代阶段，依赖手动验证。

### 8.2 代码质量工具

**未配置**。Phase 5 建议引入：
- 后端：`black`（格式化）、`ruff`（lint）、`mypy`（类型检查）
- 前端：`ESLint` + `Prettier`

### 8.3 Git 工作流

- 当前分支：`phase2`（代码已演进至 Phase 3 功能）
- 主分支：`main`
- 提交风格：中文简述（如 `phase-2 sse前后端分离`、`phase-1 llm调用-完成翻译功能`）

---

## 九、隐藏的"胶水部分"

### 9.1 环境变量

| 变量 | 位置 | 用途 | 缺失行为 |
|------|------|------|----------|
| `DEEPSEEK_API_KEY` | `.env` | DeepSeek API 密钥 | `llm_client.py` 启动时 `sys.exit(1)` |

### 9.2 前端状态持久化

- `autoTranslate` 开关 → `localStorage.setItem('autoTranslate', ...)`，刷新页面后保持用户偏好

### 9.3 同步/异步边界（关键技术债务）

`llm_client.py` 中的 `translate()` 是**同步阻塞**调用（OpenAI SDK 同步接口），`translate_stream()` 内部使用 `for chunk in stream` 同步迭代（包装在 `async def` 中）。这导致：

- 单条翻译：`async for chunk in translate_text_stream()` 可以正确 yield，但事件循环在 `for chunk in stream` 期间被阻塞
- 批量翻译：必须使用 `asyncio.to_thread(translate, ...)` 将同步调用包装为异步，否则阻塞事件循环

**Phase 4 优化方向**：引入 `openai.AsyncOpenAI`，将 `llm_client.py` 改为纯 async，彻底消除 `to_thread` 包装。

### 9.4 前端布局自适应

`TranslateBox.tsx` 中根据侧边栏开关状态动态调整网格：
- 侧边栏关闭：`grid-cols-1 md:grid-cols-2`（双栏并排）
- 侧边栏打开：`grid-cols-1 md:grid-cols-1 pr-82`（单栏堆叠，右侧留空间给侧边栏）

### 9.5 语言映射

前端语言显示名 → Web Speech API 语言代码：
```typescript
const langMap: Record<string, string> = {
  '中文': 'zh-CN',
  '英文': 'en-US',
  '日文': 'ja-JP',
  '韩文': 'ko-KR',
  '法文': 'fr-FR',
};
```

---

## 十、演进路线与当前阶段定位

| 阶段 | 状态 | 核心交付 |
|------|------|----------|
| Phase 1 | 已完成 | CLI 翻译脚本，Prompt + LLM 调用基础认知 |
| Phase 2 | 已完成 | Web MVP：前后端分离、SSE 流式、基础 UI |
| **Phase 3** | **当前** | **体验打磨：SQLite 历史/术语库、防抖、限流、批量翻译、复制/朗读** |
| Phase 4 | 待开发 | 文档翻译（PDF/MD/TXT）、多 Provider 可切换、分块策略、格式保护 |
| Phase 5 | 待开发 | 生产就绪：用户鉴权、Redis 缓存、Docker、监控、用量计费、HTTPS |

---

## 附录：关键文件速查表

| 功能 | 后端文件 | 前端文件 |
|------|----------|----------|
| 应用入口 | `backend/main.py` | `frontend/src/App.tsx` |
| 翻译接口 | `backend/routers/translate.py` | `frontend/src/hooks/useTranslate.ts` |
| 历史记录 | `backend/routers/history.py` | `frontend/src/hooks/useHistory.ts` + `HistoryPanel.tsx` |
| 术语库 | `backend/routers/glossary.py` | `frontend/src/hooks/useGlossary.ts` + `GlossaryPanel.tsx` |
| Prompt 组装 | `backend/prompts.py` | — |
| LLM 调用 | `backend/llm_client.py` | — |
| 翻译编排 | `backend/services/translator.py` | — |
| 数据模型 | `backend/models.py` | — |
| 数据库连接 | `backend/database.py` | — |
| 核心 UI | — | `frontend/src/components/TranslateBox.tsx` |
| 防抖 | — | `frontend/src/hooks/useDebounce.ts` |
| 语言列表 | — | `frontend/src/constants.ts` |
| 代理配置 | — | `frontend/vite.config.ts` |

---

*文档版本：v0.3.0*
*最后更新：2026-06-03*
*对应代码：Phase 3（体验打磨）*
