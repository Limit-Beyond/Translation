import { useState } from 'react';
import { useTranslate } from '../hooks/useTranslate';
import LanguageSelect from './LanguageSelect';

export default function TranslateBox() {
  const [text, setText] = useState('');
  const [sourceLang, setSourceLang] = useState('中文');
  const [targetLang, setTargetLang] = useState('英文');
  const { result, loading, error, translate, cancel } = useTranslate();

  const handleTranslate = () => {
    if (!text.trim()) return;
    translate(text, sourceLang, targetLang);
  };

  const handleSwap = () => {
    setSourceLang(targetLang);
    setTargetLang(sourceLang);
  };

  const handleClear = () => {
    setText('');
    cancel();
  };

  return (
    <div className="max-w-6xl mx-auto p-6">
      <h1 className="text-2xl font-bold text-center mb-8 text-gray-900">
        AI 翻译助手
      </h1>

      {/* 语言选择栏 */}
      <div className="flex items-center justify-center gap-4 mb-6">
        <LanguageSelect
          label="源语言"
          value={sourceLang}
          onChange={setSourceLang}
        />

        <button
          onClick={handleSwap}
          className="p-2 rounded-lg bg-gray-100 hover:bg-gray-200 transition-colors"
          title="交换语言"
        >
          <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
          </svg>
        </button>

        <LanguageSelect
          label="目标语言"
          value={targetLang}
          onChange={setTargetLang}
        />
      </div>

      {/* 双栏输入/输出 */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
        {/* 原文输入 */}
        <div className="relative">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="请输入要翻译的文本..."
            className="w-full h-64 p-4 border border-gray-300 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-base leading-relaxed"
          />
          {text && (
            <button
              onClick={handleClear}
              className="absolute top-2 right-2 p-1 rounded hover:bg-gray-100 text-gray-400 hover:text-gray-600"
              title="清空"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>

        {/* 译文输出 */}
        <div className="relative">
          <div className="w-full h-64 p-4 border border-gray-200 rounded-lg bg-gray-50 text-base leading-relaxed overflow-auto whitespace-pre-wrap">
            {result || (
              <span className="text-gray-400">
                {loading ? '翻译中...' : '译文将显示在这里'}
              </span>
            )}
          </div>
          {loading && (
            <div className="absolute bottom-2 right-2">
              <div className="w-5 h-5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
            </div>
          )}
        </div>
      </div>

      {/* 操作按钮 */}
      <div className="flex justify-center gap-4">
        <button
          onClick={handleTranslate}
          disabled={loading || !text.trim()}
          className="px-8 py-3 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors flex items-center gap-2"
        >
          {loading ? (
            <>
              <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              翻译中...
            </>
          ) : (
            '开始翻译'
          )}
        </button>

        {loading && (
          <button
            onClick={cancel}
            className="px-6 py-3 bg-gray-200 text-gray-700 rounded-lg font-medium hover:bg-gray-300 transition-colors"
          >
            取消
          </button>
        )}
      </div>

      {/* 错误提示 */}
      {error && (
        <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700 text-center">
          {error}
        </div>
      )}
    </div>
  );
}
