"""
封装 LLM 调用（DeepSeek 兼容 OpenAI 接口）
"""
import os
import sys
from typing import AsyncGenerator

from dotenv import load_dotenv
from openai import OpenAI, AuthenticationError, APITimeoutError, APIConnectionError

# 加载 .env 文件
load_dotenv()

# 检查 API Key
API_KEY = os.getenv("DEEPSEEK_API_KEY")
if not API_KEY:
    print("[错误] 未找到 DEEPSEEK_API_KEY，请在 .env 文件中配置。", file=sys.stderr)
    sys.exit(1)

# DeepSeek 兼容 OpenAI 接口
DEEPSEEK_BASE_URL = "https://api.deepseek.com/v1"
MODEL_NAME = "deepseek-chat"

client = OpenAI(
    api_key=API_KEY,
    base_url=DEEPSEEK_BASE_URL,
    timeout=30.0,
)


def translate(text: str, source_lang: str, target_lang: str) -> str:
    """
    调用 LLM Chat Completions API 进行翻译（非流式）

    Args:
        text: 待翻译文本
        source_lang: 源语言
        target_lang: 目标语言

    Returns:
        翻译后的文本

    Raises:
        Exception: 网络超时、API 返回空内容、Key 无效等
    """
    from prompts import build_system_prompt, build_user_prompt

    try:
        response = client.chat.completions.create(
            model=MODEL_NAME,
            messages=[
                {
                    "role": "system",
                    "content": build_system_prompt(source_lang, target_lang),
                },
                {
                    "role": "user",
                    "content": build_user_prompt(text),
                },
            ],
            stream=False,
            max_tokens=4096,
        )

        content = response.choices[0].message.content
        if content is None or content.strip() == "":
            raise ValueError("API 返回空内容，请重试")

        return content.strip()

    except AuthenticationError:
        raise RuntimeError("API Key 无效或已过期，请检查 .env 中的 DEEPSEEK_API_KEY")

    except (APITimeoutError, APIConnectionError):
        raise RuntimeError("网络超时或连接失败，请检查网络后重试")

    except Exception as e:
        raise RuntimeError(f"翻译请求失败: {e}")


async def translate_stream(system_prompt: str, user_message: str) -> AsyncGenerator[str, None]:
    """
    流式调用 LLM Chat Completions API

    Yields:
        逐字/逐句的翻译结果 chunk
    """
    try:
        stream = client.chat.completions.create(
            model=MODEL_NAME,
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_message},
            ],
            stream=True,
            max_tokens=4096,
        )

        for chunk in stream:
            delta = chunk.choices[0].delta.content
            if delta:
                yield delta

    except AuthenticationError:
        raise RuntimeError("API Key 无效或已过期，请检查 .env 中的 DEEPSEEK_API_KEY")

    except (APITimeoutError, APIConnectionError):
        raise RuntimeError("网络超时或连接失败，请检查网络后重试")

    except Exception as e:
        raise RuntimeError(f"翻译请求失败: {e}")
