import { useState, useCallback } from 'react';

const API_URL = '/api/glossary';

export interface GlossaryItem {
  id: number;
  term: string;
  translation: string;
  note: string | null;
}

interface GlossaryState {
  glossary: GlossaryItem[] | null;
  loading: boolean;
  error: string | null;
}

export function useGlossary() {
  const [state, setState] = useState<GlossaryState>({
    glossary: null,
    loading: false,
    error: null,
  });

  const fetchGlossary = useCallback(async () => {
    setState((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const response = await fetch(API_URL);
      if (!response.ok) {
        throw new Error('获取术语库失败');
      }
      const data = (await response.json()) as GlossaryItem[];
      setState({ glossary: data, loading: false, error: null });
    } catch (err) {
      const message = err instanceof Error ? err.message : '获取术语库失败';
      setState((prev) => ({ ...prev, loading: false, error: message }));
    }
  }, []);

  const addGlossary = useCallback(
    async (term: string, translation: string, note?: string) => {
      try {
        const response = await fetch(API_URL, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ term, translation, note }),
        });
        if (!response.ok) {
          if (response.status === 409) {
            throw new Error('该术语已存在');
          }
          throw new Error('添加术语失败');
        }
        const newItem = (await response.json()) as GlossaryItem;
        setState((prev) => ({
          ...prev,
          glossary: [...(prev.glossary ?? []), newItem],
        }));
      } catch (err) {
        const message = err instanceof Error ? err.message : '添加术语失败';
        setState((prev) => ({ ...prev, error: message }));
        throw err;
      }
    },
    []
  );

  const deleteGlossary = useCallback(async (id: number) => {
    try {
      const response = await fetch(`${API_URL}/${id}`, {
        method: 'DELETE',
      });
      if (!response.ok) {
        throw new Error('删除失败');
      }
      setState((prev) => ({
        ...prev,
        glossary: prev.glossary?.filter((item) => item.id !== id) ?? null,
      }));
    } catch (err) {
      const message = err instanceof Error ? err.message : '删除失败';
      setState((prev) => ({ ...prev, error: message }));
    }
  }, []);

  return {
    ...state,
    fetchGlossary,
    addGlossary,
    deleteGlossary,
  };
}
