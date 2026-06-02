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

## Phase 1 功能清单

- [x] REQ-1.1: 从 `.env` 读取 API Key，缺失时报错提示
- [x] REQ-1.2: `translate(text, source_lang, target_lang)` 函数，非流式调用
- [x] REQ-1.3: System Prompt 明确角色与约束
- [x] REQ-1.4: CLI 入口，支持交互式和命令行参数两种模式
- [x] REQ-1.5: 三种异常处理（网络超时、API 返回空内容、Key 无效）
