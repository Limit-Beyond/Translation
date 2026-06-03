import { useState, useCallback } from 'react';

const API_URL = '/api/history';

export interface HistoryItem {
  id: number;
  source_text: string;
  result_text: string;
  source_lang: string;
  target_lang: string;
  model: string;
  created_at: string;
}

interface HistoryState {
  history: HistoryItem[] | null;
  loading: boolean;
  error: string | null;
}

export function useHistory() {
  const [state, setState] = useState<HistoryState>({
    history: null,
    loading: false,
    error: null,
  });

  const fetchHistory = useCallback(async () => {
    setState((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const response = await fetch(API_URL);
      if (!response.ok) {
        throw new Error('获取历史记录失败');
      }
      const data = (await response.json()) as HistoryItem[];
      setState({ history: data, loading: false, error: null });
    } catch (err) {
      const message = err instanceof Error ? err.message : '获取历史记录失败';
      setState((prev) => ({ ...prev, loading: false, error: message }));
    }
  }, []);

  const deleteHistory = useCallback(async (id: number) => {
    try {
      const response = await fetch(`${API_URL}/${id}`, {
        method: 'DELETE',
      });
      if (!response.ok) {
        throw new Error('删除失败');
      }
      setState((prev) => ({
        ...prev,
        history: prev.history?.filter((item) => item.id !== id) ?? null,
      }));
    } catch (err) {
      const message = err instanceof Error ? err.message : '删除失败';
      setState((prev) => ({ ...prev, error: message }));
    }
  }, []);

  return {
    ...state,
    fetchHistory,
    deleteHistory,
  };
}
