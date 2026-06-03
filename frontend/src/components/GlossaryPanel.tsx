import { useState, useEffect } from 'react';
import { useGlossary } from '../hooks/useGlossary';

interface GlossaryPanelProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function GlossaryPanel({ isOpen, onClose }: GlossaryPanelProps) {
  const { glossary, loading, error, fetchGlossary, addGlossary, deleteGlossary } =
    useGlossary();
  const [term, setTerm] = useState('');
  const [translation, setTranslation] = useState('');
  const [note, setNote] = useState('');
  const [addError, setAddError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      fetchGlossary();
    }
  }, [isOpen, fetchGlossary]);

  const handleAdd = async () => {
    if (!term.trim() || !translation.trim()) return;
    setAddError(null);
    try {
      await addGlossary(term.trim(), translation.trim(), note.trim() || undefined);
      setTerm('');
      setTranslation('');
      setNote('');
    } catch (err) {
      if (err instanceof Error) {
        setAddError(err.message);
      }
    }
  };

  if (!isOpen) return null;

  return (
    <div className="absolute top-0 right-0 h-full w-80 bg-white border-l border-gray-200 shadow-lg z-20 flex flex-col">
      {/* 头部 */}
      <div className="flex items-center justify-between p-4 border-b border-gray-200">
        <h2 className="text-lg font-semibold text-gray-900">术语库</h2>
        <button
          onClick={onClose}
          className="p-1 rounded hover:bg-gray-100 text-gray-400 hover:text-gray-600"
        >
          <svg
            className="w-5 h-5"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M6 18L18 6M6 6l12 12"
            />
          </svg>
        </button>
      </div>

      {/* 内容 */}
      <div className="flex-1 overflow-y-auto p-4">
        {/* 添加表单 */}
        <div className="mb-4 space-y-2">
          <input
            type="text"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder="原文术语"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <input
            type="text"
            value={translation}
            onChange={(e) => setTranslation(e.target.value)}
            placeholder="目标译法"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="备注（可选）"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <button
            onClick={handleAdd}
            disabled={!term.trim() || !translation.trim()}
            className="w-full px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors"
          >
            添加术语
          </button>
          {addError && (
            <p className="text-xs text-red-500">{addError}</p>
          )}
        </div>

        {/* 列表 */}
        {loading && (
          <div className="text-center text-gray-400 py-4">加载中...</div>
        )}

        {error && (
          <div className="text-center text-red-500 py-4">{error}</div>
        )}

        {!loading && !error && (!glossary || glossary.length === 0) && (
          <div className="text-center text-gray-400 py-4">
            暂无术语，请添加
          </div>
        )}

        <div className="space-y-2">
          {glossary?.map((item) => (
            <div
              key={item.id}
              className="group p-3 bg-gray-50 rounded-lg flex items-start justify-between"
            >
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-gray-900">
                  {item.term} → {item.translation}
                </p>
                {item.note && (
                  <p className="text-xs text-gray-500 mt-1">{item.note}</p>
                )}
              </div>
              <button
                onClick={() => deleteGlossary(item.id)}
                className="ml-2 p-1 rounded hover:bg-red-100 text-gray-400 hover:text-red-500 transition-colors"
                title="删除"
              >
                <svg
                  className="w-4 h-4"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                  />
                </svg>
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
