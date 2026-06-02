🌐 AI 翻译助手 —— 分阶段需求分析与设计文档

目标读者：想通过一个完整项目系统学习「LLM 应用开发」的同学

核心理念：每一期都能独立跑起来、有可见成果；同时代码结构为下一期留好扩展空间，避免后期推倒重来

0. 先统一认知：我们要做的不是"套壳"，而是有工程价值的翻译应用

一个 AI 翻译助手 的核心价值不在"调一下 GPT 接口把中文变英文"，而在于：

维度 为什么重要

流式体验 翻译可能耗时 2~8s，不等完整返回就逐字出现的体验差距巨大

格式保护 用户贴 Markdown/代码/专有名词进来，"别把 React 翻译成 反应"

可控的成本与可靠性 API Key 泄漏、429 限流、单点故障——这些是"能跑"和"能用"的分界线

渐进增强 从纯文本 → 文档 → 术语库 → 多引擎，每一步都是真实业务场景

1. 推荐技术栈（经过主流项目验证的组合）


┌─────────────────────────────────────────────────────┐
│                    Frontend                           │
│  React 18 + TypeScript + Vite + Tailwind CSS         │
│  或 Next.js（App Router）走全栈省一层，二选一       │
├─────────────────────────────────────────────────────┤
│         SSE / Fetch Stream（流式中转，API Key 护在后端）│
├─────────────────────────────────────────────────────┤
│                    Backend                             │
│  FastAPI（Python）+ Uvicorn                           │
│  · 统一 LLM Client（OpenAI SDK，兼容 DeepSeek/豆包）  │
│  · 翻译引擎层（可插拔 Provider）                      │
│  · SQLite（开发）→ PostgreSQL（生产）                 │
├─────────────────────────────────────────────────────┤
│  Optional: Redis（限流/缓存）、Docker Compose（编排） │
└─────────────────────────────────────────────────────┘


为什么后端选 Python/FastAPI 而非 Node？
• LLM 生态（LangChain、tokenizers、文档解析库）在 Python 侧更成熟

• FastAPI 原生 async + 自动生成 OpenAPI 文档，跟 SSE 配合很舒服

• 如果你更熟 Node.js 全栈，Next.js Route Handler 也能走通，只是文档解析那块要多找 JS 库

2. 总览：五期路线图

期数 代号 你能学到什么 产出物

Phase 1 🟢 Hello LLM — 脚本级 MVP LLM API 调用、Prompt 设计、System Message 一个 .py 脚本 → 命令行翻译

Phase 2 🟡 Web MVP — 第一个能给人看的界面 前后端分离、SSE 流式输出、CORS/环境变量/错误处理 完整 Web App，文本翻译 + 语言选择

Phase 3 🔵 体验打磨 — "像个正经产品" 防抖、翻译历史（DB）、术语词典、并发锁/限流、AbortController 带历史记录 + 术语库 + 批量翻译

Phase 4 🟠 能力扩展 — 文档翻译 & 多引擎 文档解析（PDF/DOCX/MD）、文本分块策略、多 Provider 可切换、Prompt 场景化 上传文件 → 逐段翻译 → 导出

Phase 5 🔴 生产就绪 — 上线级工程化 用户鉴权、用量统计/计费感知、Redis 缓存、降级兜底、Docker 部署、可观测性 能挂到自己域名、有基本运维能力

⚠️ 关键原则：每一期都在前一期代码基础上增量改，目录结构提前留好（services/、providers/、prompts/），就不会变成"每期重写"。

══════════════════════════════════════

Phase 1 🟢 Hello LLM — 命令行 MVP

学习目标：理解「翻译的本质 = 精心设计的 Prompt + LLM 调用」

1.1 功能需求（粒度很细，照着写就行）

ID 需求 验收标准

REQ-1.1 读取 .env 中的 OPENAI_API_KEY（或 DeepSeek 等兼容接口） Key 缺失时报错提示，不 crash 无信息

REQ-1.2 提供一个函数 translate(text, source_lang, target_lang) 调用 LLM Chat Completions API，stream=False 先跑通非流式

REQ-1.3 System Prompt 明确角色与约束 System message 内容："你是专业翻译引擎。将用户输入从 {source} 译为 {target}，仅输出译文，不额外解释"

REQ-1.4 CLI 入口：用户在终端输入文本 + 选择语言对 → 打印译文 python cli.py → 交互式循环 或 python cli.py "Hello" --to zh

REQ-1.5 处理三种最小异常 ①网络超时 ②API 返回空内容 ③Key 无效 → 分别打印可读错误信息

1.2 这一阶段的项目骨架


ai-translator/
├── .env.example          # 只写变量名，不提交真值
├── requirements.txt      # openai, python-dotenv, tiktoken(可选)
├── backend/
│   ├── llm_client.py     # 封装 LLM 调用（REQ-1.2）
│   ├── prompts.py        # 所有 prompt 模板集中管理（REQ-1.3）
│   └── cli.py            # 命令行入口（REQ-1.4）
└── README.md             # 记录怎么拿 API Key、怎么跑


1.3 这个阶段刻意不做的（避免分散注意力）

• ❌ 不搭 Web 服务

• ❌ 不引入数据库

• ❌ 不做流式

• ❌ 不装前端框架

Phase 1 做完你应该有的感受："哦，所谓 AI 翻译，就是组织好一段 system+user 的消息发给 LLM，拿回文本。" 祛魅了，后面全是工程。

══════════════════════════════════════

Phase 2 🟡 Web MVP — 第一个能演示的 Web App

学习目标：前后端分离、API Key 永远不过浏览器、SSE 流式输出

2.1 新增功能需求

ID 需求 验收标准

REQ-2.1 FastAPI 后端：POST /api/translate 端点 接收 {text, source_lang, target_lang}，返回译文；API Key 只在后端

REQ-2.2 流式输出：后端用 SSE（text/event-stream），逐 chunk 推给前端 前端打字机效果，能看到字一个个出来

REQ-2.3 前端最小 UI：左右双栏（原文 / 译文），语言选择器（中/英/日/韩/法至少 5 种） 能选源语言和目标语言，默认自动检测或固定中↔英

REQ-2.4 翻译按钮 + loading 态 翻译中按钮 disabled + spinner；完成后显示译文

REQ-2.5 错误边界 后端 429 / 超时 / 空返回 → 前端 toast 提示"服务繁忙，请稍后重试"

REQ-2.6 清空 / 交换语言 一键交换源↔目标语言，清空按钮

REQ-2.7 .env 与启动脚本 docker-compose.yml（可选 Phase2 就引入也可以）or 两个终端分别跑

2.2 项目骨架演进


ai-translator/
├── backend/
│   ├── main.py              # FastAPI app, CORS, lifespan
│   ├── routers/
│   │   └── translate.py      # /api/translate (SSE)
│   ├── services/
│   │   └── translator.py     # 翻译编排逻辑（从 llm_client 升级而来）
│   ├── llm_client.py        # LLM 底层调用（现在要支持 stream=True）
│   └── prompts.py           # Prompt 模板
├── frontend/                 # Vite + React + TS
│   ├── src/
│   │   ├── components/
│   │   │   ├── TranslateBox.tsx   # 双栏核心组件
│   │   │   └── LanguageSelect.tsx
│   │   ├── hooks/
│   │   │   └── useTranslate.ts    # 封装 SSE fetch + AbortController
│   │   └── App.tsx
├── .env.example
└── docker-compose.yml        # 可选 Phase2 末或 Phase3 初加


2.3 关键技术决策点（写进文档让你思考）

决策 选项 建议

流式用 SSE 还是 WebSocket？ SSE 更简单（单向推）；WS 更灵活 MVP 用 SSE，翻译是单向流，不需要双向

前端直接 Fetch 还是封装 Hook？ 建议封装 useTranslate hook，内部管理 AbortController 为 Phase3 的防抖/取消打基础

语言列表硬编码还是 i18n 库？ 硬编码一个 LANGUAGES 数组足够 Phase2 不要引入 i18n 复杂度

2.4 Phase 2 数据流（你要理解的骨架）


用户打字 → 点"翻译"
  → 前端 fetchEventSource('/api/translate', {text, source, target})
    → 后端 FastAPI
      → translator.translate_stream()
        → llm_client.stream_chunks(system_prompt, user_message)
          → OpenAI / DeepSeek API (stream=True)
            → yield chunk 逐行 → SSE "data:" 行
              → 前端 append chunk → 打字机渲染


══════════════════════════════════════

Phase 3 🔵 体验打磨 — "像个正经产品"

学习目标：状态管理、持久化、用户输入行为（防抖/限流）、简单的"记忆"能力

3.1 新增功能需求

ID 需求 验收标准

REQ-3.1 翻译历史（SQLite） 每次翻译完存一条 {id, source_text, result_text, source_lang, target_lang, created_at}；侧边栏/下拉可展开查看最近 20 条；点击回填输入框

REQ-3.2 防抖自动翻译（可选开关） 用户开"实时翻译"后，停止输入 800ms 自动触发翻译；打字频繁时不狂刷 API

REQ-3.3 取消上一次请求 新请求发出时 abort() 旧的 → 后端也要能 detect disconnect（FastAPI 的 disconnect event）

REQ-3.4 术语库 / 自定义词典（用户级别先做 LocalStorage 或 SQLite） 用户添加词条：React → 不译、CEO → 首席执行官；Prompt 拼接 "以下术语请原样保留或按用户提供译法：..."

REQ-3.5 字符/请求频率限制 单次文本 ≤ 3000 字符；同一 IP/session 60s 内 ≤ 30 次（内存 dict 起步，Redis 进阶）

REQ-3.6 批量文本翻译（textarea 每行一条） 输入多行 → 逐行并发翻译（带 semaphore 控制最多 3 并发）→ 结果逐行出现

REQ-3.7 复制到剪贴板 + 发音播放（bonus） 复制按钮；Web Speech API 朗读译文（enhance 项）

3.2 DB Schema（起步用 SQLite）

-- translations 表（历史）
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


3.3 这一阶段你工程的收益

• 第一次引入 数据库，理解了 ORM（SQLAlchemy）或 raw SQL 怎么嵌入 FastAPI

• 第一次认真做 前端状态：loading / abort / history / debounce 四者交织，比翻译本身更能练手

• 第一次让 Prompt 变成动态组装（术语注入、语气指令、格式约束）

══════════════════════════════════════

Phase 4 🟠 能力扩展 — 文档翻译 & 多引擎架构

学习目标：复杂输入处理、分块策略、可插拔 Provider 模式、格式保护

4.1 新增功能需求

ID 需求 验收标准

REQ-4.1 文件上传翻译：支持 .txt / .md / .pdf（先不做 DOCX 也行） 拖拽或点选上传 → 后端解析文本 → 分段翻译 → 逐段流式显示 → 可下载译文

REQ-4.2 文本分块策略（长文档核心） 按段落 \n\n 切分，每段 ≤ 800 tokens；段间保留空行；最终拼接还原结构

REQ-4.3 格式保护 Prompt System Prompt 增加："保留原文中的 Markdown 语法、代码块、链接地址不变，仅翻译自然语言部分"

REQ-4.4 多引擎 Provider 抽象 定义 BaseTranslator 接口 translate(text, src, tgt) → AsyncGenerator；下面挂 OpenAIProvider / DeepSeekProvider / GoogleFreeProvider（兜底）

REQ-4.5 场景化 Prompt 模板 标题翻译（简短、不增删）、正文翻译（保留格式）、口语润色（更自然）——三者用不同 prompt 配置

REQ-4.6 降级兜底 主引擎连续失败 N 次 → 自动切 Google 免费翻译兜底 → 标记 (自动降级)

4.2 Provider 抽象伪代码（这是 Phase 4 最重要的设计练习）

# backend/services/base.py
class BaseTranslatorProvider:
    name: str
    
    async def translate_stream(self, text, source, target) -> AsyncGenerator[str, None]:
        raise NotImplementedError

# backend/services/providers/openai_provider.py
class OpenAIProvider(BaseTranslatorProvider):
    async def translate_stream(self, text, source, target):
        async for chunk in self._raw_stream(...):
            yield chunk

# backend/services/translation_engine.py
class TranslationEngine:
    def __init__(self):
        self.providers = [OpenAIProvider(), DeepSeekProvider()]
        self.fallback = GoogleFreeProvider()
    
    async def translate(self, text, src, tgt, scenario="body"):
        prompt = build_prompt(src, tgt, scenario)
        # 主引擎 → 失败 → fallback
        ...


4.3 文档翻译的流程理解


PDF/TXT/MD 上传
  → 解析器提取纯文本 + 结构标记（段落边界）
    → 按段落分块（chunk_size 由 token estimate 控制）
      → for each chunk: 调翻译引擎（带序号标识）
        → 前端收到 chunk_1_done / chunk_2_done ...
          → 最终拼接 → 生成可下载 txt/md


这一阶段最大的 learning：长文本翻译的质量 = 70% 分块策略 + Prompt 约束，不是换更强的模型

══════════════════════════════════════

Phase 5 🔴 生产就绪 — 上线级工程化

学习目标：这不是功能开发，是"让它活着跑在网上"

5.1 新增非功能需求

维度 做什么 为什么

用户系统 JWT / OAuth 登录（可选）或至少 session 级标识 把历史/术语库绑定到用户而非匿名

用量统计 每张翻译记 tokens_used、provider、latency_ms 回答"钱花哪了"和"哪里慢"

缓存 Redis：key = hash(text+src+tgt+model+glossary_hash) → 命中直接返 同一句重复翻不扣钱

并发节流 Semaphore 限制同时请求数；队列化防止 429 OpenAI 有 RPM/TPM 限额，裸调必炸

健康检查 & 可观测 /healthz 端点；request_id 贯穿日志；失败时 capture trace 上线后 debug 靠它

安全 .env 不进 git；后端校验所有输入长度；CORS 白名单不是 * 基本功

部署 docker-compose.prod.yml；Nginx 反代；HTTPS（Let's Encrypt） 别人能访问你的作品

费用护栏（重点） 日限额配置；超限返回 403 QuotaExceeded 一个忘关的脚本可以把额度烧光

5.2 最终架构俯视图


Browser (React)
  │  HTTPS
  │  Authorization: Bearer <token>  (Phase5)
  └──► Nginx ──► FastAPI
                  ├── /api/translate ──► TranslationEngine
                  │                        ├── providers/ (OpenAI / DeepSeek / Google)
                  │                        ├── cache (Redis)
                  │                        ├── rate_limiter (Redis)
                  │                        └── metrics (token_usage → DB)
                  ├── /api/history ──► SQLAlchemy ──► PostgreSQL
                  ├── /api/glossary
                  └── /healthz


3. 给你的「开工建议」优先级

顺序 动作 理由


① Phase 1 先跑通，确认你有可用的 API Key（OpenAI 或 DeepSeek 等兼容接口） 很多人卡在这一步还没开始就结束了

② Phase 2 的 SSE 流式输出是最核心的"AI 感"来源，值得多花时间把它写干净 后面一切功能都建在这个通道上

③ 从 Phase 2 → 3 时，先把 services/ 目录拆出来（translator service ≠ llm client ≠ prompt），后续才不会变成意大利面 架构意识比功能更重要

④ Phase 4 的 Provider 抽象是面试也能聊的设计点 可插拔 + 降级 = 工程成熟度标志

如果你告诉我两点信息，我可以把任意一期进一步拆成精确到文件级别的任务清单 + 关键代码片段骨架（基本上你照着填空就能跑起来）：

1. 你的主力语言：Python 系（FastAPI）还是 TS/JS 全栈（Next.js）？
2. 你能拿到的 API：OpenAI 付费 Key / DeepSeek / 豆包 / 只想走本地开源模型（Ollama）？

你倾向哪种组合，我就把 Phase 1 → 2 的目录结构、每个文件的职责、SSE 那段最关键的实现细节给你铺到"可抄写"的程度。