"""
Prompt 模板集中管理
"""
from typing import List, Dict


def build_system_prompt(source_lang: str, target_lang: str) -> str:
    """构建翻译系统提示词"""
    return (
        f"你是专业翻译引擎。"
        f"将用户输入从 {source_lang} 译为 {target_lang}，"
        f"仅输出译文，不额外解释。"
    )


def build_system_prompt_with_glossary(
    source_lang: str, target_lang: str, glossary_terms: List[Dict[str, str]]
) -> str:
    """构建带术语约束的翻译系统提示词"""
    base = build_system_prompt(source_lang, target_lang)
    if not glossary_terms:
        return base

    terms_str = "，".join(
        f"{g['term']} → {g['translation']}" for g in glossary_terms
    )
    return (
        f"{base}\n"
        f"以下术语请原样保留或按用户提供译法：{terms_str}"
    )


def build_user_prompt(text: str) -> str:
    """构建用户提示词"""
    return text
