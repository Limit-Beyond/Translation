# AI 翻译助手 — Phase 1: Hello LLM

一个基于 DeepSeek API 的命令行翻译工具。

## 快速开始

### 1. 创建虚拟环境并安装依赖

```bash
cd ai-translator
python -m venv venv

# Windows
venv\Scripts\activate

# macOS/Linux
source venv/bin/activate

pip install -r requirements.txt
```

### 2. 配置 API Key

复制 `.env.example` 为 `.env`，填入你的 DeepSeek API Key：

```bash
cp .env.example .env
```

`.env` 内容：

```
DEEPSEEK_API_KEY=sk-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
```

### 3. 运行翻译

**交互式模式：**

```bash
cd backend
python cli.py
```

**单条翻译（命令行参数）：**

```bash
cd backend
python cli.py "Hello world" --to 中文
python cli.py "你好世界" --from 中文 --to 英文
```

## 项目结构

```
ai-translator/
├── .env                  # API Key（不提交到 git）
├── .env.example          # 变量模板
├── requirements.txt      # 依赖
├── backend/
│   ├── llm_client.py     # LLM 调用封装
│   ├── prompts.py        # Prompt 模板
│   └── cli.py            # 命令行入口
└── README.md
```

## Phase 2: Web MVP

### 运行 Web 应用

**终端 1：启动后端**

```bash
cd backend
python -m uvicorn main:app --reload --port 8000
```

**终端 2：启动前端**

```bash
cd frontend
npm run dev
```

打开浏览器访问 http://localhost:5173

### Phase 2 功能清单

- [x] REQ-2.1: FastAPI 后端 POST /api/translate，SSE 流式输出
- [x] REQ-2.2: 前端打字机效果，逐 chunk 渲染
- [x] REQ-2.3: 左右双栏 UI，语言选择器（中/英/日/韩/法）
- [x] REQ-2.4: 翻译按钮 + loading 态 + spinner
- [x] REQ-2.5: 错误边界，后端 429/超时/空返回 → 前端 toast 提示
- [x] REQ-2.6: 一键交换源↔目标语言，清空按钮
- [x] REQ-2.7: Vite proxy 配置，前后端一键启动

## 项目结构

```
ai-translator/
├── .env                  # API Key（不提交到 git）
├── .env.example          # 变量模板
├── .gitignore            # 排除 .env / venv / node_modules
├── requirements.txt      # Python 依赖
├── backend/
│   ├── main.py              # FastAPI 应用入口
│   ├── routers/
│   │   └── translate.py      # /api/translate (SSE)
│   ├── services/
│   │   └── translator.py     # 翻译编排逻辑
│   ├── llm_client.py        # LLM 底层调用（支持 stream=True）
│   ├── prompts.py           # Prompt 模板
│   └── cli.py               # CLI 入口（Phase 1 保留）
└── frontend/                 # Vite + React + TS + Tailwind
    ├── package.json
    ├── vite.config.ts
    ├── tailwind.config.js
    └── src/
        ├── main.tsx
        ├── App.tsx
        ├── index.css
        ├── constants.ts
        ├── components/
        │   ├── TranslateBox.tsx
        │   └── LanguageSelect.tsx
        └── hooks/
            └── useTranslate.ts
```

## Phase 1 功能清单

- [x] REQ-1.1: 从 `.env` 读取 API Key，缺失时报错提示
- [x] REQ-1.2: `translate(text, source_lang, target_lang)` 函数，非流式调用
- [x] REQ-1.3: System Prompt 明确角色与约束
- [x] REQ-1.4: CLI 入口，支持交互式和命令行参数两种模式
- [x] REQ-1.5: 三种异常处理（网络超时、API 返回空内容、Key 无效）
