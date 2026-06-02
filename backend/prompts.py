"""
Prompt 模板集中管理
"""


def build_system_prompt(source_lang: str, target_lang: str) -> str:
    """构建翻译系统提示词"""
    return (
        f"你是专业翻译引擎。"
        f"将用户输入从 {source_lang} 译为 {target_lang}，"
        f"仅输出译文，不额外解释。"
    )


def build_user_prompt(text: str) -> str:
    """构建用户提示词"""
    return text
