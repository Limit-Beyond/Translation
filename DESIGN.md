# AI 翻译助手 — 项目设计说明文档

> 本文档基于 `principle.md` 的系统性拆解框架，从架构、代码、数据流、协作、部署等维度对当前代码（Phase 1 + Phase 2）进行全面梳理。
> 当前版本：v0.2.0（Phase 2 Web MVP）

---

## 一、全局视图：项目是干什么的，怎么跑起来的

### 1.1 核心业务与角色

**一句话定义**：一个基于大语言模型（LLM）的 AI 翻译助手，支持命令行交互和 Web 界面，核心能力是通过精心设计的 Prompt 调用 LLM API 完成高质量文本翻译。

**用户角色**：
- **终端用户**：普通使用者，通过 CLI 或 Web UI 输入文本获取翻译结果。
- **开发者/维护者**：需要配置 API Key、部署服务、扩展功能。

**核心业务流程**：
```
用户输入原文 + 选择语言对
  → 前端/CLI 发送请求到后端
    → 后端组装 System Prompt + User Prompt
      → 调用 DeepSeek API (stream=True/False)
        → LLM 返回翻译结果
          → 后端通过 SSE 流式推送 / 直接返回完整文本
            → 前端渲染打字机效果 / CLI 打印译文
```

### 1.2 项目边界

**包含子系统**：
- CLI 翻译工具（Phase 1，保留作为独立入口）
- FastAPI Web 后端（Phase 2）
- React SPA 前端（Phase 2）

**外部依赖**：
- DeepSeek API（LLM 翻译引擎，兼容 OpenAI 接口）

**Phase 2 刻意不做的**（避免分散注意力）：
- 不引入数据库（Phase 3 加入 SQLite）
- 不做用户鉴权（Phase 5 加入 JWT）
- 不做限流/缓存（Phase 3/5 引入 Redis）
- 不做文档翻译（Phase 4 引入）

### 1.3 本地运行步骤

**环境准备**：
```bash
# 1. 克隆项目后，创建 Python 虚拟环境
python -m venv venv

# 2. 安装依赖
venv/Scripts/pip.exe install -r requirements.txt

# 3. 配置 API Key
cp .env.example .env
# 编辑 .env，填入 DEEPSEEK_API_KEY
```

**运行方式**：

| 模式 | 命令 | 访问地址 |
|------|------|----------|
| CLI | `venv/Scripts/python.exe backend/cli.py "Hello" --to 中文` | 终端 |
| Web 后端 | `venv/Scripts/python.exe -m uvicorn backend.main:app --reload --port 8000` | http://localhost:8000 |
| Web 前端 | `cd frontend && npm run dev` | http://localhost:5173 |

### 1.4 环境区分

当前只有开发环境配置，通过 `.env` 文件管理：
- `.env` — 真实配置（已加入 `.gitignore`，不提交）
- `.env.example` — 模板文件（提交到仓库，仅含变量名）

Phase 5 计划引入多环境配置（`.env.dev` / `.env.prod`）。

---

## 二、拆解项目骨架：前后端技术栈与目录结构

### 2.1 后端（Python / FastAPI）

**框架选择**：FastAPI
- **原因**：原生支持 `async/await`，与 SSE 流式输出配合自然；自动生成 OpenAPI/Swagger 文档；Python LLM 生态成熟。

**核心目录结构**：

```
backend/
├── main.py              # FastAPI 应用入口：创建 app、挂载中间件、注册路由
├── routers/
│   └── translate.py     # API 路由层：/api/translate (POST)，SSE 流式响应
├── services/
│   └── translator.py    # 业务编排层：组装 prompt，调用 llm_client
├── llm_client.py        # 基础设施层：封装 OpenAI SDK，管理 API Key、超时、异常
├── prompts.py           # Prompt 模板层：集中管理所有 system/user prompt
└── cli.py               # CLI 入口：Phase 1 保留，复用 llm_client + prompts
```

**分层职责说明**：

| 层级 | 文件 | 职责 | 设计意图 |
|------|------|------|----------|
| 路由层 | `routers/translate.py` | 接收 HTTP 请求，校验参数，返回 `StreamingResponse` | 薄层，不处理业务逻辑 |
| 业务层 | `services/translator.py` | 组装 prompt，编排调用链 | 为 Phase 3/4 的术语注入、多引擎切换预留扩展点 |
| 基础设施 | `llm_client.py` | 封装 OpenAI SDK，管理连接、重试、异常 | 屏蔽提供商差异，支持 DeepSeek/OpenAI 切换 |
| 模板层 | `prompts.py` | 所有 prompt 文本集中管理 | 便于 A/B 测试、多场景化（Phase 4） |

**依赖清单**（`requirements.txt`）：

| 包 | 用途 |
|----|------|
| `openai>=1.0.0` | 兼容 OpenAI 接口的 LLM 客户端（支持 DeepSeek） |
| `python-dotenv>=1.0.0` | 从 `.env` 加载环境变量 |
| `fastapi>=0.110.0` | Web 框架 |
| `uvicorn[standard]>=0.27.0` | ASGI 服务器（含 watchfiles、websockets 等） |

### 2.2 前端（React 18 + TypeScript + Vite + Tailwind CSS）

**框架选择**：
- **React 18**：成熟的组件生态，`useState` / `useRef` / `useCallback` 足够当前需求。
- **TypeScript**：类型安全，便于维护。
- **Vite**：快速热更新，配置简单，内置代理解决跨域。
- **Tailwind CSS**：原子化 CSS，无需维护大量样式文件。

**核心目录结构**：

```
frontend/
├── vite.config.ts              # Vite 配置：端口、代理
├── tailwind.config.js          # Tailwind 配置
├── postcss.config.js           # PostCSS 配置
├── index.html                  # HTML 入口
└── src/
    ├── main.tsx                # React 应用挂载点
    ├── App.tsx                 # 根组件：仅渲染 TranslateBox
    ├── index.css               # Tailwind 指令 + 全局样式
    ├── constants.ts            # 常量：语言列表 LANGUAGES
    ├── vite-env.d.ts           # Vite 客户端类型声明
    ├── components/
    │   ├── TranslateBox.tsx    # 核心组件：双栏布局 + 交互逻辑
    │   └── LanguageSelect.tsx  # 语言选择器下拉框
    └── hooks/
        └── useTranslate.ts     # 自定义 Hook：SSE fetch + AbortController
```

**状态管理方式**：
- **无全局状态库**：当前 Phase 2 功能简单，仅用 React 内置 `useState` 管理组件级状态。
- **useTranslate Hook**：封装了翻译相关的所有状态（`result`, `loading`, `error`）和副作用（SSE 连接、取消逻辑）。
- **Phase 3 规划**：引入翻译历史后，如需跨组件共享状态，再考虑 Zustand 或 Context。

**组件拆分粒度**：

| 组件 | 类型 | 职责 |
|------|------|------|
| `App` | 布局 | 根容器，挂载 TranslateBox |
| `TranslateBox` | 业务 | 核心翻译界面：双栏、按钮、错误提示 |
| `LanguageSelect` | 通用 | 下拉选择器，复用于源/目标语言 |

---

## 三、深挖通信管道：前后端如何连接

### 3.1 API 风格与规范

- **风格**：RESTful + SSE（Server-Sent Events）
- **唯一业务接口**：`POST /api/translate`
- **健康检查**：`GET /healthz`

### 3.2 接口详情

#### `POST /api/translate` — 流式翻译

**请求体**（JSON）：
```json
{
  "text": "Hello world",
  "source_lang": "英文",
  "target_lang": "中文"
}
```

**响应**（SSE `text/event-stream`）：
```
data: {"type": "chunk", "content": "你好"}

data: {"type": "chunk", "content": "，"}

data: {"type": "chunk", "content": "世界"}

data: {"type": "done"}
```

**错误响应**（SSE 内）：
```
data: {"type": "error", "message": "网络超时或连接失败"}
```

**设计要点**：
- SSE 格式统一使用 JSON 包裹，包含 `type` 字段区分事件类型（`chunk`/`done`/`error`）。
- 禁用 Nginx 缓冲（`X-Accel-Buffering: no`），确保流实时到达客户端。
- 不使用传统 `{ code, data, message }` 格式，因为 SSE 是持续推送，不适合一次性响应体。

### 3.3 跨域处理

**后端 CORS 配置**（`main.py`）：
```python
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],  # 精确配置，非 *（安全原则）
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
```

**前端代理**（`vite.config.ts`）：
```javascript
proxy: {
  '/api': {
    target: 'http://localhost:8000',
    changeOrigin: true,
  },
}
```

**决策说明**：开发阶段使用 Vite proxy，生产阶段由 Nginx 统一代理（Phase 5）。CORS 白名单精确到 `localhost:5173`，不开放通配符 `*`。

### 3.4 前端请求封装

`useTranslate.ts` 封装了完整的 SSE 请求生命周期：

1. **AbortController**：新请求发出前 `abort()` 旧请求，避免竞态。
2. **ReadableStream**：通过 `response.body.getReader()` 逐字节读取 SSE 流。
3. **TextDecoder**：将字节流解码为 UTF-8 字符串。
4. **SSE 解析**：按行拆分，解析 `data:` 前缀的 JSON 数据。
5. **状态更新**：逐 chunk 追加到 `result`，实现打字机效果。
6. **错误分类**：
   - `AbortError` → 用户主动取消，静默处理。
   - `HTTP 非 200` → 服务繁忙提示。
   - 其他 → 通用错误提示。

### 3.5 实时通信方案对比

| 方案 | 选择 | 理由 |
|------|------|------|
| SSE | ✅ 采用 | 单向流式推送，实现简单；翻译场景不需要客户端向服务端推送 |
| WebSocket | ❌ 未采用 | 双向通信，复杂度更高；当前场景不需要 |
| 轮询 | ❌ 未采用 | 延迟高，不符合"AI 感"体验要求 |

---

## 四、理解数据生命线：数据库与缓存

### 4.1 当前状态（Phase 2）

- **无数据库**：当前为纯 LLM 代理服务，翻译结果不持久化。
- **无缓存**：每次请求直接透传到 DeepSeek API。

### 4.2 Phase 3 规划（SQLite）

```sql
-- translations 表（翻译历史）
CREATE TABLE translations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  source_text TEXT NOT NULL,
  result_text TEXT NOT NULL,
  source_lang VARCHAR(10),
  target_lang VARCHAR(10),
  model VARCHAR(50),
  tokens_used INTEGER,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- glossary 表（术语词典）
CREATE TABLE glossaries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  term TEXT NOT NULL,
  translation TEXT NOT NULL,
  note VARCHAR(100),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

### 4.3 Phase 5 规划（Redis）

- **缓存**：`key = hash(text+src+tgt+model+glossary_hash)`，命中直接返回，减少 API 调用成本。
- **限流**：基于 Redis 的滑动窗口限流，防止 429。
- **Session**：JWT Token 黑名单存储。

---

## 五、攻克安全与认证

### 5.1 当前状态（Phase 2）

- **无用户系统**：匿名使用。
- **API Key 保护**：`.env` 文件存储，**仅后端持有**，前端不接触。
- **CORS 白名单**：精确到 `http://localhost:5173`，非通配符。

### 5.2 安全措施

| 措施 | 实现 | 文件 |
|------|------|------|
| API Key 隔离 | 后端 `.env` 读取，前端不可见 | `llm_client.py` |
| .env 防泄漏 | 已加入 `.gitignore` | `.gitignore` |
| 输入校验 | Pydantic `BaseModel` 自动校验请求体 | `routers/translate.py` |
| CORS 精确配置 | 白名单模式 | `main.py` |

### 5.3 Phase 5 规划

- **JWT 认证**：`Authorization: Bearer <token>` 头部校验。
- **输入长度校验**：后端校验单次文本 ≤ 3000 字符。
- **费用护栏**：日限额配置，超限返回 403 `QuotaExceeded`。
- **密码加密**：bcrypt（如引入用户注册）。

---

## 六、梳理关键业务流程：翻译请求的完整链路

以 Web 界面的翻译请求为例，端到端走读：

### 6.1 用户点击"开始翻译"按钮

**文件**：`TranslateBox.tsx:11`
```typescript
const handleTranslate = () => {
  if (!text.trim()) return;
  translate(text, sourceLang, targetLang);  // 调用 useTranslate hook
};
```

### 6.2 进入 useTranslate Hook，发送 SSE 请求

**文件**：`useTranslate.ts:19`
```typescript
const response = await fetch('/api/translate', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ text, source_lang: sourceLang, target_lang: targetLang }),
  signal: abortController.signal,
});
```

### 6.3 Vite Proxy 转发到后端

**配置**：`vite.config.ts:10`
```javascript
proxy: {
  '/api': { target: 'http://localhost:8000' }
}
```

### 6.4 FastAPI 路由匹配

**文件**：`routers/translate.py:42`
```python
@router.post("")
async def translate(req: TranslateRequest):
    return StreamingResponse(
        sse_generator(req.text, req.source_lang, req.target_lang),
        media_type="text/event-stream",
        ...
    )
```

### 6.5 进入业务编排层

**文件**：`services/translator.py:10`
```python
async def translate_text_stream(text, source_lang, target_lang):
    system_prompt = build_system_prompt(source_lang, target_lang)
    user_message = build_user_prompt(text)
    async for chunk in translate_stream(system_prompt, user_message):
        yield chunk
```

### 6.6 调用 LLM 基础设施

**文件**：`llm_client.py:81`
```python
async def translate_stream(system_prompt: str, user_message: str):
    stream = client.chat.completions.create(
        model=MODEL_NAME,
        messages=[
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_message},
        ],
        stream=True,
        max_tokens=4096,
    )
    for chunk in stream:
        delta = chunk.choices[0].delta.content
        if delta:
            yield delta
```

### 6.7 Prompt 模板组装

**文件**：`prompts.py:6`
```python
def build_system_prompt(source_lang: str, target_lang: str) -> str:
    return (
        f"你是专业翻译引擎。"
        f"将用户输入从 {source_lang} 译为 {target_lang}，"
        f"仅输出译文，不额外解释。"
    )
```

### 6.8 SSE 流返回前端

**文件**：`routers/translate.py:21`
```python
async def sse_generator(text, source_lang, target_lang):
    async for chunk in translate_text_stream(text, source_lang, target_lang):
        data = json.dumps({"type": "chunk", "content": chunk}, ensure_ascii=False)
        yield f"data: {data}\n\n"
    done = json.dumps({"type": "done"})
    yield f"data: {done}\n\n"
```

### 6.9 前端逐 chunk 渲染

**文件**：`useTranslate.ts:71`
```typescript
if (data.type === 'chunk' && data.content) {
  resultText += data.content;
  setState((prev) => ({ ...prev, result: resultText }));
}
```

### 6.10 完整数据流图

```
用户点击
  → TranslateBox.tsx handleTranslate
    → useTranslate.ts translate()
      → fetch POST /api/translate
        → Vite Proxy → localhost:8000
          → main.py FastAPI 路由分发
            → routers/translate.py
              → services/translator.py 组装 prompt
                → prompts.py build_system_prompt()
                → llm_client.py translate_stream()
                  → DeepSeek API (stream=True)
                ← yield chunk（逐字）
              ← sse_generator() 包装 SSE 格式
            ← StreamingResponse text/event-stream
          ← SSE 流逐 chunk 推送
        ← 前端 ReadableStream 逐字节读取
      ← useTranslate.ts setState() 逐字更新
    ← TranslateBox.tsx 打字机渲染
  ← 用户看到译文逐字出现
```

---

## 七、部署与运维

### 7.1 当前部署方式

**开发环境**：双终端分别启动
```bash
# 终端 1：后端
venv/Scripts/python.exe -m uvicorn backend.main:app --reload --port 8000

# 终端 2：前端
cd frontend && npm run dev
```

### 7.2 Phase 5 规划（生产部署）

```
Browser (React SPA)
  │  HTTPS
  └──► Nginx
        ├── /api/* ──► proxy_pass http://fastapi:8000
        └── /* ──────► try_files $uri /index.html (SPA 路由)

FastAPI (Docker)
  └── Uvicorn workers
```

**容器化规划**：
- `docker-compose.prod.yml`：Nginx + FastAPI + PostgreSQL + Redis
- `Dockerfile`：多阶段构建，前端 `npm run build` 产物挂载到 Nginx

### 7.3 健康检查

已实现：`GET /healthz` → `{"status": "ok"}`

### 7.4 日志

当前输出到控制台。Phase 5 规划：
- 结构化日志（JSON 格式）
- `request_id` 贯穿全链路
- 集成 ELK 或类似方案

---

## 八、测试与质量保障

### 8.1 当前状态

- **无自动化测试**：Phase 1/2 为快速验证 MVP，暂未引入测试。
- **手动验证方式**：
  - CLI：`python cli.py "Hello" --to 中文`
  - API：`curl http://localhost:8000/healthz`
  - Web：浏览器访问 http://localhost:5173 进行端到端测试

### 8.2 Phase 3+ 规划

| 测试类型 | 工具 | 覆盖范围 |
|----------|------|----------|
| 单元测试 | pytest | `prompts.py`、`llm_client.py` 的纯函数 |
| 接口测试 | pytest + httpx | FastAPI 路由，模拟 SSE 响应 |
| 前端组件测试 | Vitest + React Testing Library | `LanguageSelect`、`TranslateBox` |
| E2E 测试 | Playwright | 完整翻译流程 |

### 8.3 代码质量工具（规划）

| 领域 | 工具 | 配置位置 |
|------|------|----------|
| 后端格式化 | `black` | `pyproject.toml` |
| 后端类型检查 | `mypy` | `pyproject.toml` |
| 后端代码风格 | `ruff` | `pyproject.toml` |
| 前端格式化 | `prettier` | `.prettierrc` |
| 前端代码风格 | `eslint` | `eslint.config.js` |

---

## 九、隐藏的"胶水部分"

### 9.1 环境变量

**`.env` 内容**：
```
DEEPSEEK_API_KEY=sk-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
```

**`.env.example` 内容**：
```
DEEPSEEK_API_KEY=
```

### 9.2 启动脚本

当前为手动命令，Phase 5 规划引入 `Makefile`：

```makefile
# 规划中
.PHONY: dev backend frontend test

dev:
	make backend & make frontend

backend:
	venv/Scripts/python.exe -m uvicorn backend.main:app --reload --port 8000

frontend:
	cd frontend && npm run dev

test:
	pytest backend/tests
	cd frontend && npm test
```

### 9.3 第三方服务集成

**DeepSeek API**：
- **SDK**：`openai>=1.0.0`（兼容 OpenAI 接口）
- **Base URL**：`https://api.deepseek.com/v1`
- **模型**：`deepseek-chat`
- **超时**：30 秒
- **错误处理**：
  - `AuthenticationError` → Key 无效
  - `APITimeoutError` / `APIConnectionError` → 网络超时
  - 空内容 → 返回 `ValueError`

---

## 附录：关键设计决策记录

### ADR-1：为什么用 SSE 而非 WebSocket？

| 维度 | SSE | WebSocket |
|------|-----|-----------|
| 方向 | 单向（服务端→客户端） | 双向 |
| 复杂度 | 低（HTTP 之上） | 高（需握手、心跳） |
| 场景匹配 | 翻译是单向流 | 过度设计 |
| 结论 | ✅ 采用 | ❌ 不采用 |

### ADR-2：为什么提前拆分 services/ 目录？

`translator.py` 当前逻辑简单，但提前拆分避免了：
- Phase 3 加入术语注入时直接在路由层写业务逻辑
- Phase 4 加入多引擎 Provider 时难以解耦

当前 `services/translator.py` 只有 23 行，但它是未来复杂逻辑的扩展点。

### ADR-3：为什么 Prompt 单独放在 prompts.py？

- **集中管理**：所有 prompt 文本一处修改，全局生效。
- **A/B 测试**：方便对比不同 prompt 的翻译质量。
- **多场景化**（Phase 4）：标题翻译、正文翻译、口语润色可共用同一入口。

### ADR-4：为什么前端用原生 fetch 而非 axios？

- **SSE 支持**：`fetch` 原生返回 `ReadableStream`，axios 对 SSE 支持不直接。
- **AbortController**：`fetch` 原生支持请求取消，与 axios 能力等价。
- **零依赖**：减少一个 npm 包，当前场景不需要 axios 的高级拦截器功能。

---

## 附录：目录演进路线图

```
Phase 1 (当前)
├── backend/
│   ├── llm_client.py
│   ├── prompts.py
│   └── cli.py

Phase 2 (当前)
├── backend/
│   ├── main.py
│   ├── routers/
│   │   └── translate.py
│   ├── services/
│   │   └── translator.py
│   ├── llm_client.py      # 新增 stream 支持
│   ├── prompts.py
│   └── cli.py
└── frontend/
    └── src/
        ├── components/
        └── hooks/

Phase 3 (规划)
├── backend/
│   ├── models/            # SQLAlchemy ORM 模型
│   ├── database.py        # 数据库连接
│   └── services/
│       ├── translator.py
│       └── history.py     # 历史记录服务

Phase 4 (规划)
├── backend/
│   ├── services/
│   │   ├── base.py        # BaseTranslatorProvider 抽象类
│   │   ├── translator.py
│   │   └── providers/
│   │       ├── openai_provider.py
│   │       ├── deepseek_provider.py
│   │       └── google_provider.py
│   └── parsers/           # PDF/DOCX/MD 解析器

Phase 5 (规划)
├── backend/
│   ├── middleware/
│   │   ├── auth.py        # JWT 校验
│   │   └── rate_limit.py  # 限流中间件
│   └── core/
│       ├── config.py      # 多环境配置
│       └── security.py    # 安全工具
├── docker-compose.prod.yml
└── nginx.conf
```

---

*文档版本：v0.2.0*
*最后更新：2026-06-02*
*对应代码：Phase 1 + Phase 2*
