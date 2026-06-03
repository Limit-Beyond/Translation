"""
翻译路由：SSE 流式输出
支持单条翻译、批量翻译、限流、断开检测、历史保存
"""
import asyncio
import json
import time
from typing import Optional

from fastapi import APIRouter, Request, HTTPException, Depends
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from database import get_db
from llm_client import translate
from models import Translation, Glossary
from services.translator import translate_text_stream
from sqlalchemy.future import select

router = APIRouter(prefix="/api/translate", tags=["translate"])

# 内存限流存储: {ip: [timestamp, ...]}
_rate_limit_store: dict[str, list[float]] = {}


class TranslateRequest(BaseModel):
    text: str
    source_lang: str
    target_lang: str
    is_batch: bool = False


async def _check_rate_limit(client_ip: str):
    """检查请求频率：同 IP 60 秒内不超过 30 次"""
    now = time.time()
    _rate_limit_store[client_ip] = [
        ts for ts in _rate_limit_store.get(client_ip, [])
        if now - ts < 60
    ]
    if len(_rate_limit_store[client_ip]) >= 30:
        raise HTTPException(
            status_code=429, detail="请求过于频繁，请稍后再试"
        )
    _rate_limit_store[client_ip].append(now)


async def _save_translation(
    db: AsyncSession,
    source_text: str,
    result_text: str,
    source_lang: str,
    target_lang: str,
):
    """翻译完成后异步保存到数据库"""
    try:
        record = Translation(
            source_text=source_text,
            result_text=result_text,
            source_lang=source_lang,
            target_lang=target_lang,
            model="deepseek-chat",
        )
        db.add(record)
        await db.commit()
    except Exception as e:
        # 保存失败不影响翻译结果
        print(f"[历史保存失败] {e}")
        await db.rollback()


async def _get_glossary_terms(db: AsyncSession) -> list[dict]:
    """获取所有术语"""
    try:
        result = await db.execute(select(Glossary))
        items = result.scalars().all()
        return [
            {"term": item.term, "translation": item.translation}
            for item in items
        ]
    except Exception:
        return []


async def sse_generator(
    text: str,
    source_lang: str,
    target_lang: str,
    request: Request,
    db: AsyncSession,
    glossary_terms: Optional[list[dict]] = None,
):
    """单条翻译 SSE 流生成器"""
    result_text = ""
    try:
        async for chunk in translate_text_stream(
            text, source_lang, target_lang, glossary_terms=glossary_terms
        ):
            if await request.is_disconnected():
                break
            data = json.dumps(
                {"type": "chunk", "content": chunk}, ensure_ascii=False
            )
            yield f"data: {data}\n\n"
            result_text += chunk

        # 发送完成标记
        done = json.dumps({"type": "done"})
        yield f"data: {done}\n\n"

        # 保存历史记录
        await _save_translation(
            db, text, result_text, source_lang, target_lang
        )

    except RuntimeError as e:
        error = json.dumps({"type": "error", "message": str(e)})
        yield f"data: {error}\n\n"

    except Exception as e:
        error = json.dumps(
            {"type": "error", "message": f"服务内部错误: {e}"}
        )
        yield f"data: {error}\n\n"


async def batch_sse_generator(
    text: str,
    source_lang: str,
    target_lang: str,
    request: Request,
    db: AsyncSession,
    glossary_terms: Optional[list[dict]] = None,
):
    """批量翻译 SSE 流生成器：逐行并发翻译"""
    lines = [line.strip() for line in text.strip().split("\n") if line.strip()]
    total = len(lines)

    if total == 0:
        error = json.dumps({"type": "error", "message": "没有可翻译的内容"})
        yield f"data: {error}\n\n"
        return

    # 发送 batch_start
    start_data = json.dumps(
        {"type": "batch_start", "total": total}, ensure_ascii=False
    )
    yield f"data: {start_data}\n\n"

    semaphore = asyncio.Semaphore(3)

    async def _translate_line(line_text: str, index: int) -> tuple[int, str]:
        async with semaphore:
            if await request.is_disconnected():
                return index, ""
            try:
                result = await asyncio.to_thread(
                    translate, line_text, source_lang, target_lang
                )
                return index, result
            except Exception as e:
                return index, f"[翻译失败: {e}]"

    # 并发翻译所有行
    tasks = [
        _translate_line(line, i) for i, line in enumerate(lines)
    ]
    results = await asyncio.gather(*tasks, return_exceptions=True)

    all_results = []
    for res in results:
        if await request.is_disconnected():
            break
        if isinstance(res, Exception):
            continue
        index, translated = res
        all_results.append(translated)
        line_data = json.dumps(
            {"type": "batch_line", "index": index, "content": translated},
            ensure_ascii=False,
        )
        yield f"data: {line_data}\n\n"

    # 发送 done
    done = json.dumps({"type": "done"})
    yield f"data: {done}\n\n"

    # 保存历史（合并为一条记录）
    combined_source = "\n".join(lines)
    combined_result = "\n".join(all_results)
    await _save_translation(
        db, combined_source, combined_result, source_lang, target_lang
    )


@router.post("")
async def translate_endpoint(
    req: TranslateRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    """
    翻译接口：SSE 流式返回
    - 单条翻译：实时 SSE chunk
    - 批量翻译：多行输入，逐行并发翻译后逐行推送
    """
    # 字符长度校验
    if len(req.text) > 3000:
        raise HTTPException(
            status_code=400, detail="单次文本长度不能超过 3000 字符"
        )

    # 限流检查
    client_ip = request.client.host if request.client else "unknown"
    await _check_rate_limit(client_ip)

    # 获取术语库
    glossary_terms = await _get_glossary_terms(db)

    # 判断批量模式
    is_batch = req.is_batch and "\n" in req.text

    if is_batch:
        generator = batch_sse_generator(
            req.text,
            req.source_lang,
            req.target_lang,
            request,
            db,
            glossary_terms,
        )
    else:
        generator = sse_generator(
            req.text,
            req.source_lang,
            req.target_lang,
            request,
            db,
            glossary_terms,
        )

    return StreamingResponse(
        generator,
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )
