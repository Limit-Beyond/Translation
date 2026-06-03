"""
FastAPI 应用入口
"""
import sys
from contextlib import asynccontextmanager
from pathlib import Path

# 确保从 backend 目录运行时能找到 routers
sys.path.insert(0, str(Path(__file__).parent))

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from database import init_db
from routers import translate, history, glossary


@asynccontextmanager
async def lifespan(app: FastAPI):
    """应用生命周期管理"""
    print("[FastAPI] 启动")
    await init_db()
    print("[FastAPI] 数据库初始化完成")
    yield
    print("[FastAPI] 关闭")


app = FastAPI(
    title="AI 翻译助手 API",
    description="Phase 3 - 体验打磨（持久化、术语库、限流、批量翻译）",
    version="0.3.0",
    lifespan=lifespan,
)

# CORS：允许前端访问
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],  # Vite 默认端口
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 注册路由
app.include_router(translate.router)
app.include_router(history.router)
app.include_router(glossary.router)


@app.get("/healthz")
async def healthz():
    return {"status": "ok"}
