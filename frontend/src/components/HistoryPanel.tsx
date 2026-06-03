import { useEffect } from 'react';
import { useHistory, type HistoryItem } from '../hooks/useHistory';

interface HistoryPanelProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (text: string, sourceLang: string, targetLang: string) => void;
}

function formatTime(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleString('zh-CN', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function HistoryPanel({
  isOpen,
  onClose,
  onSelect,
}: HistoryPanelProps) {
  const { history, loading, error, fetchHistory, deleteHistory } = useHistory();

  useEffect(() => {
    if (isOpen) {
      fetchHistory();
    }
  }, [isOpen, fetchHistory]);

  if (!isOpen) return null;

  const handleSelect = (item: HistoryItem) => {
    onSelect(item.source_text, item.source_lang, item.target_lang);
    onClose();
  };

  return (
    <div className="absolute top-0 right-0 h-full w-80 bg-white border-l border-gray-200 shadow-lg z-20 flex flex-col">
      {/* 头部 */}
      <div className="flex items-center justify-between p-4 border-b border-gray-200">
        <h2 className="text-lg font-semibold text-gray-900">翻译历史</h2>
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
        {loading && (
          <div className="text-center text-gray-400 py-8">加载中...</div>
        )}

        {error && (
          <div className="text-center text-red-500 py-8">{error}</div>
        )}

        {!loading && !error && (!history || history.length === 0) && (
          <div className="text-center text-gray-400 py-8">
            暂无翻译历史
          </div>
        )}

        <div className="space-y-3">
          {history?.map((item) => (
            <div
              key={item.id}
              className="group p-3 bg-gray-50 rounded-lg hover:bg-blue-50 cursor-pointer transition-colors"
              onClick={() => handleSelect(item)}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs text-gray-500">
                  {item.source_lang} → {item.target_lang}
                </span>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    deleteHistory(item.id);
                  }}
                  className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-red-100 text-gray-400 hover:text-red-500 transition-all"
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
              <p className="text-sm text-gray-700 line-clamp-2">
                {item.source_text.length > 30
                  ? item.source_text.slice(0, 30) + '...'
                  : item.source_text}
              </p>
              <p className="text-xs text-gray-400 mt-1">
                {formatTime(item.created_at)}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
