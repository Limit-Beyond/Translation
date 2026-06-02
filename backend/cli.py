#!/usr/bin/env python3
"""
命令行入口：交互式翻译工具
"""
import argparse
import io
import sys

# 强制 UTF-8 输出（解决 Windows 终端中文乱码）
if sys.stdout.encoding != "utf-8":
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")
if sys.stderr.encoding != "utf-8":
    sys.stderr = io.TextIOWrapper(sys.stderr.buffer, encoding="utf-8")

from llm_client import translate


def interactive_mode():
    """交互式模式：循环读取用户输入"""
    print("=" * 50)
    print("🌐 AI 翻译助手 (Phase 1 - CLI)")
    print("支持的源/目标语言: 中文、英文、日文、韩文、法文、德文、西班牙文")
    print("输入 'quit' 或 'exit' 退出")
    print("=" * 50)

    source_lang = input("请输入源语言 (默认: 中文): ").strip() or "中文"
    target_lang = input("请输入目标语言 (默认: 英文): ").strip() or "英文"

    print(f"\n语言对: {source_lang} → {target_lang}")
    print("-" * 50)

    while True:
        try:
            user_input = input("\n请输入要翻译的文本: ").strip()
        except (EOFError, KeyboardInterrupt):
            print("\n再见！")
            break

        if user_input.lower() in ("quit", "exit", "q"):
            print("再见！")
            break

        if not user_input:
            print("[提示] 输入为空，请重新输入")
            continue

        print("翻译中...", end="", flush=True)

        try:
            result = translate(user_input, source_lang, target_lang)
            print(f"\r译文: {result}")
        except RuntimeError as e:
            print(f"\r[错误] {e}")
        except Exception as e:
            print(f"\r[错误] 未知错误: {e}")


def single_mode(text: str, source_lang: str, target_lang: str):
    """单条翻译模式"""
    try:
        result = translate(text, source_lang, target_lang)
        print(result)
    except RuntimeError as e:
        print(f"[错误] {e}", file=sys.stderr)
        sys.exit(1)
    except Exception as e:
        print(f"[错误] 未知错误: {e}", file=sys.stderr)
        sys.exit(1)


def main():
    parser = argparse.ArgumentParser(description="AI 翻译助手 CLI")
    parser.add_argument("text", nargs="?", help="要翻译的文本")
    parser.add_argument("--from", dest="source_lang", default="中文", help="源语言 (默认: 中文)")
    parser.add_argument("--to", dest="target_lang", default="英文", help="目标语言 (默认: 英文)")

    args = parser.parse_args()

    if args.text:
        single_mode(args.text, args.source_lang, args.target_lang)
    else:
        interactive_mode()


if __name__ == "__main__":
    main()
