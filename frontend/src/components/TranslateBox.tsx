import { useState, useEffect, useCallback } from 'react';
import { useTranslate } from '../hooks/useTranslate';
import { useDebounce } from '../hooks/useDebounce';
import { useHistory } from '../hooks/useHistory';
import { useGlossary } from '../hooks/useGlossary';
import LanguageSelect from './LanguageSelect';
import HistoryPanel from './HistoryPanel';
import GlossaryPanel from './GlossaryPanel';

export default function TranslateBox() {
  const [text, setText] = useState('');
  const [sourceLang, setSourceLang] = useState('中文');
  const [targetLang, setTargetLang] = useState('英文');
  const [autoTranslate, setAutoTranslate] = useState(() => {
    try {
      return localStorage.getItem('autoTranslate') === 'true';
    } catch {
      return false;
    }
  });
  const [isBatchMode, setIsBatchMode] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [showGlossary, setShowGlossary] = useState(false);

  const { result, loading, error, isBatchMode: resultIsBatch, translate, cancel } =
    useTranslate();
  const { history, fetchHistory } = useHistory();
  const { glossary, fetchGlossary } = useGlossary();

   //对 text 这个经常变化的值做“防抖”处理，生成一个 800 毫秒后才更新的新值 debouncedText。它通常出现在前端搜索框的场景里，目的是减少高频率的请求或计算。
   //1 当你快速输入时，debouncedText 一直保持旧值不变。
   //2 当你停止输入 800ms 后，debouncedText 才会变成最新的 text。
   const debouncedText = useDebounce(text, 800);

  // 防抖自动翻译
  useEffect(() => {
    if (
      autoTranslate &&
      debouncedText.trim() &&
      !loading
    ) {
      translate(debouncedText, sourceLang, targetLang, isBatchMode);
    }
  }, [debouncedText, autoTranslate, sourceLang, targetLang, isBatchMode]);

  // 保存 autoTranslate 开关状态
  useEffect(() => {
    try {
      localStorage.setItem('autoTranslate', String(autoTranslate));
    } catch {
      // 忽略 LocalStorage 不可用的情况
    }
  }, [autoTranslate]);

  // 翻译完成后刷新历史
  useEffect(() => {
    if (!loading && result) {
      fetchHistory();
      fetchGlossary();
    }
  }, [loading, result]);

  const handleTranslate = () => {
    if (!text.trim()) return;
    translate(text, sourceLang, targetLang, isBatchMode);
  };

  const handleSwap = () => {
    setSourceLang(targetLang);
    setTargetLang(sourceLang);
  };

  const handleClear = () => {
    setText('');
    cancel();
  };

  const handleHistorySelect = useCallback(
    (selectedText: string, srcLang: string, tgtLang: string) => {
      setText(selectedText);
      setSourceLang(srcLang);
      setTargetLang(tgtLang);
    },
    []
  );

  const handleCopy = async () => {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result);
    } catch {
      // 忽略复制失败
    }
  };

  const handleSpeak = () => {
    if (!result) return;
    const utterance = new SpeechSynthesisUtterance(result);
    // 简单根据目标语言设置语言
    const langMap: Record<string, string> = {
      中文: 'zh-CN',
      英文: 'en-US',
      日文: 'ja-JP',
      韩文: 'ko-KR',
      法文: 'fr-FR',
    };
    utterance.lang = langMap[targetLang] || 'zh-CN';
    speechSynthesis.cancel();
    speechSynthesis.speak(utterance);
  };

  const anyPanelOpen = showHistory || showGlossary;

  return (
    <div className="max-w-6xl mx-auto p-6 relative">
      <h1 className="text-2xl font-bold text-center mb-8 text-gray-900">
        AI 翻译助手
      </h1>

      {/* 语言选择栏 */}
      <div className="flex items-center justify-center gap-4 mb-4">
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

      {/* 工具栏 */}
      <div className="flex items-center justify-between mb-3 px-1">
        <div className="flex items-center gap-4">
          {/* 自动翻译开关 */}
          <label className="flex items-center gap-2 cursor-pointer select-none">
            <div
              className={`w-9 h-5 rounded-full transition-colors ${
                autoTranslate ? 'bg-blue-600' : 'bg-gray-300'
              }`}
              onClick={() => setAutoTranslate(!autoTranslate)}
            >
              <div
                className={`w-4 h-4 bg-white rounded-full shadow-sm mt-0.5 transition-transform ${
                  autoTranslate ? 'translate-x-4.5' : 'translate-x-0.5'
                }`}
                style={{ transform: autoTranslate ? 'translateX(18px)' : 'translateX(2px)' }}
              />
            </div>
            <span className="text-sm text-gray-600">实时翻译</span>
          </label>

          {/* 批量模式开关 */}
          <label className="flex items-center gap-2 cursor-pointer select-none">
            <div
              className={`w-9 h-5 rounded-full transition-colors ${
                isBatchMode ? 'bg-blue-600' : 'bg-gray-300'
              }`}
              onClick={() => setIsBatchMode(!isBatchMode)}
            >
              <div
                className={`w-4 h-4 bg-white rounded-full shadow-sm mt-0.5 transition-transform`}
                style={{ transform: isBatchMode ? 'translateX(18px)' : 'translateX(2px)' }}
              />
            </div>
            <span className="text-sm text-gray-600">批量翻译</span>
          </label>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              setShowHistory(true);
              setShowGlossary(false);
            }}
            className="px-3 py-1.5 text-sm bg-gray-100 hover:bg-gray-200 rounded-lg text-gray-700 transition-colors"
          >
            历史记录
          </button>
          <button
            onClick={() => {
              setShowGlossary(true);
              setShowHistory(false);
            }}
            className="px-3 py-1.5 text-sm bg-gray-100 hover:bg-gray-200 rounded-lg text-gray-700 transition-colors"
          >
            术语库
          </button>
        </div>
      </div>

      {/* 主内容区（带侧边栏） */}
      <div className="relative">
        {/* 双栏输入/输出 */}
        <div className={`grid gap-4 mb-4 ${anyPanelOpen ? 'grid-cols-1 md:grid-cols-1 pr-0 md:pr-82' : 'grid-cols-1 md:grid-cols-2'}`}>
          {/* 原文输入 */}
          <div className="relative">
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={isBatchMode ? '每行输入一条文本...' : '请输入要翻译的文本...'}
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
            <div className="absolute bottom-2 right-2 text-xs text-gray-400">
              {text.length} / 3000
            </div>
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
            {result && !loading && (
              <div className="absolute bottom-2 right-2 flex items-center gap-1">
                <button
                  onClick={handleCopy}
                  className="p-1.5 rounded hover:bg-gray-200 text-gray-500 hover:text-gray-700 transition-colors"
                  title="复制译文"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                  </svg>
                </button>
                <button
                  onClick={handleSpeak}
                  className="p-1.5 rounded hover:bg-gray-200 text-gray-500 hover:text-gray-700 transition-colors"
                  title="朗读译文"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
                  </svg>
                </button>
              </div>
            )}
            {loading && (
              <div className="absolute bottom-2 right-2">
                <div className="w-5 h-5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
              </div>
            )}
          </div>
        </div>

        {/* 侧边栏 */}
        <HistoryPanel
          isOpen={showHistory}
          onClose={() => setShowHistory(false)}
          onSelect={handleHistorySelect}
        />
        <GlossaryPanel
          isOpen={showGlossary}
          onClose={() => setShowGlossary(false)}
        />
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
            isBatchMode ? '批量翻译' : '开始翻译'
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
