import { useState, useRef, useCallback } from 'react';

interface TranslateState {
  result: string;
  loading: boolean;
  error: string | null;
  isBatchMode: boolean;
}

const API_URL = '/api/translate';

export function useTranslate() {
  const [state, setState] = useState<TranslateState>({
    result: '',
    loading: false,
    error: null,
    isBatchMode: false,
  });
  const abortRef = useRef<AbortController | null>(null);

  const translate = useCallback(
    async (text: string, sourceLang: string, targetLang: string, isBatch = false) => {
      // 取消之前的请求
      if (abortRef.current) {
        abortRef.current.abort();
      }

      const abortController = new AbortController();
      abortRef.current = abortController;

      setState({ result: '', loading: true, error: null, isBatchMode: isBatch });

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
            is_batch: isBatch,
          }),
          signal: abortController.signal,
        });

        if (!response.ok) {
          const errData = await response.json().catch(() => ({}));
          const detail = errData.detail || `HTTP ${response.status}: 服务繁忙，请稍后重试`;
          throw new Error(detail);
        }

        const reader = response.body?.getReader();
        const decoder = new TextDecoder();
        let resultText = '';
        let batchLines: string[] = [];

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
                  setState((prev) => ({
                    ...prev,
                    result: resultText,
                  }));
                } else if (data.type === 'batch_start') {
                  batchLines = [];
                } else if (data.type === 'batch_line') {
                  batchLines[data.index] = data.content;
                  setState((prev) => ({
                    ...prev,
                    result: batchLines.join('\n'),
                  }));
                } else if (data.type === 'done') {
                  setState((prev) => ({ ...prev, loading: false }));
                } else if (data.type === 'error') {
                  setState({
                    result: isBatch
                      ? batchLines.join('\n')
                      : resultText,
                    loading: false,
                    error: data.message || '翻译出错',
                    isBatchMode: isBatch,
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
        setState({
          result: '',
          loading: false,
          error: message,
          isBatchMode: isBatch,
        });
      }
    },
    []
  );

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
