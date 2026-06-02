import { useState, useRef, useCallback } from 'react';

interface TranslateState {
  result: string;
  loading: boolean;
  error: string | null;
}

const API_URL = '/api/translate';

export function useTranslate() {
  const [state, setState] = useState<TranslateState>({
    result: '',
    loading: false,
    error: null,
  });
  const abortRef = useRef<AbortController | null>(null);

  const translate = useCallback(async (text: string, sourceLang: string, targetLang: string) => {
    // 取消之前的请求
    if (abortRef.current) {
      abortRef.current.abort();
    }

    const abortController = new AbortController();
    abortRef.current = abortController;

    setState({ result: '', loading: true, error: null });

    try {
      const response = await fetch(API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          text,
          source_lang: sourceLang,
          target_lang: targetLang,
        }),
        signal: abortController.signal,
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: 服务繁忙，请稍后重试`);
      }

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();
      let resultText = '';

      if (!reader) {
        throw new Error('无法读取响应流');
      }

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value, { stream: true });
        const lines = chunk.split('\n');

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const dataStr = line.slice(6).trim();
            if (!dataStr) continue;

            try {
              const data = JSON.parse(dataStr);

              if (data.type === 'chunk' && data.content) {
                resultText += data.content;
                setState((prev) => ({ ...prev, result: resultText }));
              } else if (data.type === 'done') {
                setState((prev) => ({ ...prev, loading: false }));
              } else if (data.type === 'error') {
                setState({
                  result: resultText,
                  loading: false,
                  error: data.message || '翻译出错',
                });
              }
            } catch {
              // 忽略解析失败的行
            }
          }
        }
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        // 用户取消，不报错
        setState((prev) => ({ ...prev, loading: false }));
        return;
      }

      const message = err instanceof Error ? err.message : '翻译请求失败';
      setState({ result: '', loading: false, error: message });
    }
  }, []);

  const cancel = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
      setState((prev) => ({ ...prev, loading: false }));
    }
  }, []);

  return {
    ...state,
    translate,
    cancel,
  };
}
