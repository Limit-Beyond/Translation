"""
翻译路由：SSE 流式输出
"""
import json

from fastapi import APIRouter, Request
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

from services.translator import translate_text_stream

router = APIRouter(prefix="/api/translate", tags=["translate"])


class TranslateRequest(BaseModel):
    text: str
    source_lang: str
    target_lang: str


async def sse_generator(text: str, source_lang: str, target_lang: str):
    """SSE 流生成器"""
    try:
        async for chunk in translate_text_stream(text, source_lang, target_lang):
            # SSE 格式: data: {...}\n\n
            data = json.dumps({"type": "chunk", "content": chunk}, ensure_ascii=False)
            yield f"data: {data}\n\n"

        # 发送完成标记
        done = json.dumps({"type": "done"})
        yield f"data: {done}\n\n"

    except RuntimeError as e:
        error = json.dumps({"type": "error", "message": str(e)})
        yield f"data: {error}\n\n"

    except Exception as e:
        error = json.dumps({"type": "error", "message": f"服务内部错误: {e}"})
        yield f"data: {error}\n\n"


@router.post("")
async def translate(req: TranslateRequest):
    """
    翻译接口：SSE 流式返回
    """
    return StreamingResponse(
        sse_generator(req.text, req.source_lang, req.target_lang),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",  # 禁用 Nginx 缓冲
        },
    )
