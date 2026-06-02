"""
翻译编排逻辑：从 llm_client 升级而来，支持流式翻译
"""
from typing import AsyncGenerator

from llm_client import translate_stream
from prompts import build_system_prompt, build_user_prompt


async def translate_text_stream(
    text: str, source_lang: str, target_lang: str
) -> AsyncGenerator[str, None]:
    """
    流式翻译编排

    Yields:
        逐字/逐句的翻译结果
    """
    system_prompt = build_system_prompt(source_lang, target_lang)
    user_message = build_user_prompt(text)

    async for chunk in translate_stream(system_prompt, user_message):
        yield chunk
