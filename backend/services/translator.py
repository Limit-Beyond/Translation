"""
翻译编排逻辑：从 llm_client 升级而来，支持流式翻译
"""
from typing import AsyncGenerator, List, Dict

from llm_client import translate_stream
from prompts import build_system_prompt, build_system_prompt_with_glossary, build_user_prompt


async def translate_text_stream(
    text: str, source_lang: str, target_lang: str,
    glossary_terms: List[Dict[str, str]] = None
) -> AsyncGenerator[str, None]:
    """
    流式翻译编排

    Args:
        text: 待翻译文本
        source_lang: 源语言
        target_lang: 目标语言
        glossary_terms: 可选的术语列表，每项为 {"term": ..., "translation": ...}

    Yields:
        逐字/逐句的翻译结果
    """
    if glossary_terms:
        system_prompt = build_system_prompt_with_glossary(
            source_lang, target_lang, glossary_terms
        )
    else:
        system_prompt = build_system_prompt(source_lang, target_lang)

    user_message = build_user_prompt(text)

    async for chunk in translate_stream(system_prompt, user_message):
        yield chunk
