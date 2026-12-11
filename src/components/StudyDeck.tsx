import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  Film,
  Loader2,
  Play,
  RefreshCw,
  Volume2,
  X,
} from 'lucide-react';
import {
  STORY_SCENES,
  StoryScene,
  SubtitleMode,
  SubtitlePlacement,
  VOCABULARY_ITEMS,
  VOICE_OPTIONS,
  VocabItem,
  VoiceOption,
} from '../data/story';
import { ExportProgress } from '../utils/videoExporter';

export type DeckTab = 'script' | 'vocab' | 'export';

interface StudyDeckProps {
  activeTab: DeckTab;
  onChangeTab: (tab: DeckTab) => void;
  scenes: StoryScene[];
  sceneDurations: number[];
  activeSceneIndex: number;
  isPlaying: boolean;
  audioReadyMap: Record<number, boolean>;
  audioError: string | null;
  useBrowserSpeech: boolean;
  selectedVoice: VoiceOption['id'];
  subtitleMode: SubtitleMode;
  subtitlePlacement: SubtitlePlacement;
  exportProgress: ExportProgress | null;
  exportedUrl: string | null;
  exportError: string | null;
  onSelectScene: (index: number) => void;
  onPlayWord: (item: VocabItem) => void;
  onChangeVoice: (voice: VoiceOption['id']) => void;
  onChangeSubtitleMode: (mode: SubtitleMode) => void;
  onChangeSubtitlePlacement: (placement: SubtitlePlacement) => void;
  onRetryAudio: () => void;
  onToggleBrowserSpeech: () => void;
  onStartExport: () => void;
  onCancelExport: () => void;
}

export const StudyDeck: React.FC<StudyDeckProps> = ({
  activeTab,
  onChangeTab,
  scenes,
  sceneDurations,
  activeSceneIndex,
  isPlaying,
  audioReadyMap,
  audioError,
  useBrowserSpeech,
  selectedVoice,
  subtitleMode,
  subtitlePlacement,
  exportProgress,
  exportedUrl,
  exportError,
  onSelectScene,
  onPlayWord,
  onChangeVoice,
  onChangeSubtitleMode,
  onChangeSubtitlePlacement,
  onRetryAudio,
  onToggleBrowserSpeech,
  onStartExport,
  onCancelExport,
}) => {
  const [vocabFilter, setVocabFilter] = useState<'all' | 'current'>('all');
  const [imgErrors, setImgErrors] = useState<Record<number, boolean>>({});
  const [playingWord, setPlayingWord] = useState<string | null>(null);

  const activeScene = scenes[activeSceneIndex] ?? scenes[0];
  const readyCount = Object.values(audioReadyMap).filter(Boolean).length;

  const filteredVocab =
    vocabFilter === 'current'
      ? VOCABULARY_ITEMS.filter((v) => v.sceneId === activeScene.id)
      : VOCABULARY_ITEMS;

  const handleWordClick = async (item: VocabItem) => {
    setPlayingWord(item.word);
    await onPlayWord(item);
    setPlayingWord((prev) => (prev === item.word ? null : prev));
  };

  return (
    <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col">
      {/* Segmented Navigation Tabs */}
      <div className="px-6 pt-5 pb-4 border-b border-slate-200 flex items-center justify-between gap-4 flex-wrap">
        <div
          role="tablist"
          aria-label="Study and export controls"
          className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
        >
          {(
            [
              { id: 'script', label: 'Script & Subtitles' },
              { id: 'vocab', label: 'Vocabulary Focus' },
              { id: 'export', label: 'Voice & Export' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => onChangeTab(tab.id)}
              className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                activeTab === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="text-xs text-slate-500 font-mono tabular-nums whitespace-nowrap">
          {readyCount}/{scenes.length} clips ready
        </div>
      </div>

      {/* Inline Audio Notice (only shown if speech service fails) */}
      {audioError && (
        <div className="mx-6 mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950 flex items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="font-medium">Narration audio note: {audioError}</p>
            <p className="text-xs text-amber-800">
              You can retry generating AI narration or switch to your browser&apos;s built-in English voice.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onRetryAudio}
              className="px-3 py-1.5 rounded-lg bg-white border border-amber-300 text-xs font-medium text-amber-900 hover:bg-amber-100 transition-colors whitespace-nowrap"
            >
              Retry
            </button>
            <button
              type="button"
              onClick={onToggleBrowserSpeech}
              className="px-3 py-1.5 rounded-lg bg-amber-600 text-xs font-medium text-white hover:bg-amber-700 transition-colors whitespace-nowrap"
            >
              {useBrowserSpeech ? 'Using Browser Voice' : 'Use Browser Voice'}
            </button>
          </div>
        </div>
      )}

      {/* TAB 1: Script & Subtitles */}
      {activeTab === 'script' && (
        <div className="p-6 space-y-5">
          <div className="flex items-baseline justify-between gap-4 flex-wrap">
            <div>
              <h2
                className="text-xl font-semibold text-slate-900"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Bilingual Storyboard
              </h2>
              <p className="text-sm text-slate-600 mt-0.5">
                Select any scene to jump directly to its subtitles and narration.
              </p>
            </div>
            <span className="text-xs text-slate-500">
              6 scenes · English + 中文
            </span>
          </div>

          <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
            {scenes.map((scene, idx) => {
              const isActive = idx === activeSceneIndex;
              const duration = sceneDurations[idx] ?? scene.defaultDurationSec;
              const hasImgError = imgErrors[scene.id];

              return (
                <button
                  key={scene.id}
                  type="button"
                  onClick={() => onSelectScene(idx)}
                  className={`w-full text-left p-4 flex items-start gap-4 transition-colors ${
                    isActive
                      ? 'bg-amber-50/75'
                      : 'bg-white hover:bg-slate-50'
                  }`}
                >
                  {/* Vertical 9:16 miniature preview */}
                  <div className="w-12 aspect-[9/16] rounded-lg overflow-hidden bg-slate-100 border border-slate-200 shrink-0 relative">
                    {!hasImgError ? (
                      <img
                        src={scene.image}
                        alt={`Scene ${scene.id}: ${scene.chapterTitle}`}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setImgErrors((prev) => ({ ...prev, [scene.id]: true }))
                        }
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-b from-amber-100 to-emerald-100 flex items-center justify-center text-xs font-mono text-slate-600">
                        0{scene.id}
                      </div>
                    )}
                  </div>

                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono tabular-nums font-medium text-slate-700">
                          0{scene.id}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-medium text-slate-700 truncate">
                          {scene.chapterTitle}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span style={{ fontFamily: 'var(--font-zh)' }}>
                          {scene.chapterTitleZh}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {isActive && (
                          <span className="text-amber-700 font-medium">
                            {isPlaying ? 'Playing' : 'Selected'}
                          </span>
                        )}
                        <span className="font-mono tabular-nums">
                          {duration.toFixed(1)}s
                        </span>
                      </div>
                    </div>

                    <p className="text-[15px] leading-relaxed font-medium text-slate-900">
                      {scene.en}
                    </p>
                    <p
                      className="text-sm leading-relaxed text-slate-600"
                      style={{ fontFamily: 'var(--font-zh)' }}
                    >
                      {scene.zh}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Learning Tip for the Current Scene */}
          <div className="rounded-xl bg-slate-50 border border-slate-200 px-4 py-3.5 flex items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="text-xs font-medium text-slate-500">
                Scene 0{activeScene.id} Language Note
              </div>
              <p className="text-sm text-slate-800 leading-relaxed">
                {activeScene.learningTip}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onSelectScene(activeSceneIndex)}
              className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-medium text-slate-700 hover:text-slate-900 hover:bg-slate-100 flex items-center gap-1.5 shrink-0 whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5" />
              <span>Replay line</span>
            </button>
          </div>
        </div>
      )}

      {/* TAB 2: Vocabulary Focus */}
      {activeTab === 'vocab' && (
        <div className="p-6 space-y-5">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div>
              <h2
                className="text-xl font-semibold text-slate-900"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Key Vocabulary &amp; Phrases
              </h2>
              <p className="text-sm text-slate-600 mt-0.5">
                Click any word card to hear clear English pronunciation.
              </p>
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setVocabFilter('all')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  vocabFilter === 'all'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                All Scenes ({VOCABULARY_ITEMS.length})
              </button>
              <button
                type="button"
                onClick={() => setVocabFilter('current')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  vocabFilter === 'current'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Scene 0{activeScene.id}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {filteredVocab.map((item) => {
              const isSpeaking = playingWord === item.word;
              return (
                <button
                  key={`${item.sceneId}-${item.word}`}
                  type="button"
                  onClick={() => handleWordClick(item)}
                  className="text-left p-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 transition-colors flex flex-col justify-between gap-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-base font-semibold text-slate-900">
                        {item.word}
                      </div>
                      <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-500">
                        <span className="font-mono">{item.phonetic}</span>
                        <span aria-hidden="true">·</span>
                        <span>{item.pos}</span>
                      </div>
                    </div>
                    <span
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                        isSpeaking
                          ? 'bg-amber-100 text-amber-700'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      <Volume2 className="w-4 h-4" />
                    </span>
                  </div>

                  <div>
                    <div
                      className="text-sm font-medium text-amber-800"
                      style={{ fontFamily: 'var(--font-zh)' }}
                    >
                      {item.meaningZh}
                    </div>
                    <div className="mt-1 text-xs text-slate-500 line-clamp-1">
                      “{item.contextEn}” · Scene 0{item.sceneId}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: Voice & Video Export */}
      {activeTab === 'export' && (
        <div className="p-6 space-y-6">
          <div>
            <h2
              className="text-xl font-semibold text-slate-900"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Voiceover &amp; Short Video Export
            </h2>
            <p className="text-sm text-slate-600 mt-0.5">
              Customize the narrator voice and subtitle layout, then render a 720×1280 video with burned-in English and Chinese subtitles.
            </p>
          </div>

          {/* Narrator Voice Picker */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-sm font-semibold text-slate-900">
                English Narrator Voice
              </label>
              <button
                type="button"
                onClick={onRetryAudio}
                className="text-xs font-medium text-slate-600 hover:text-slate-900 flex items-center gap-1"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Refresh clips</span>
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {VOICE_OPTIONS.map((v) => {
                const selected = selectedVoice === v.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => onChangeVoice(v.id)}
                    className={`px-4 py-3 rounded-xl border text-left transition-colors flex items-center justify-between gap-2 ${
                      selected
                        ? 'border-amber-500 bg-amber-50/70 text-slate-900'
                        : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-800'
                    }`}
                  >
                    <div>
                      <div className="text-sm font-semibold">{v.label}</div>
                      <div className="text-xs text-slate-500">{v.tone}</div>
                    </div>
                    {selected && (
                      <CheckCircle2 className="w-4 h-4 text-amber-600 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Subtitle Appearance */}
          <div className="pt-4 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <div className="text-sm font-semibold text-slate-900">
                Subtitle Language
              </div>
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
                {(
                  [
                    { id: 'bilingual', label: 'EN + 中文' },
                    { id: 'en', label: 'English Only' },
                    { id: 'zh', label: '中文 Only' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onChangeSubtitleMode(m.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      subtitleMode === m.id
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-sm font-semibold text-slate-900">
                Subtitle Layout
              </div>
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
                {(
                  [
                    { id: 'bottom-cinema', label: 'Cinema Scrim' },
                    { id: 'bottom-bar', label: 'Solid Bottom Bar' },
                  ] as const
                ).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onChangeSubtitlePlacement(p.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      subtitlePlacement === p.id
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Export Action Area */}
          <div className="pt-4 border-t border-slate-100 space-y-4">
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-3">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
                    <Film className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-slate-900">
                      9:16 Vertical Short Video (.webm)
                    </div>
                    <div className="text-xs text-slate-500">
                      720 × 1280 · 30 fps · Synced English audio &amp; bilingual subtitles
                    </div>
                  </div>
                </div>

                {!exportProgress ? (
                  <button
                    type="button"
                    onClick={onStartExport}
                    className="px-4 py-2.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-sm font-medium flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Download className="w-4 h-4" />
                    <span>Render &amp; Download</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onCancelExport}
                    className="px-3.5 py-2 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Cancel</span>
                  </button>
                )}
              </div>

              {exportProgress && (
                <div className="space-y-2 pt-1">
                  <div className="flex items-center justify-between text-xs text-slate-700">
                    <span className="flex items-center gap-1.5">
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-600" />
                      <span>{exportProgress.message}</span>
                    </span>
                    <span className="font-mono tabular-nums font-medium">
                      {exportProgress.percent}%
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
                    <div
                      className="h-full bg-amber-600 transition-[width] duration-150"
                      style={{ width: `${exportProgress.percent}%` }}
                    />
                  </div>
                </div>
              )}

              {exportError && (
                <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                  {exportError}
                </p>
              )}

              {exportedUrl && !exportProgress && (
                <div className="flex items-center justify-between gap-3 rounded-lg bg-emerald-50 border border-emerald-200 px-3.5 py-2.5">
                  <div className="flex items-center gap-2 text-xs text-emerald-900 font-medium">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>Your bilingual short video is ready.</span>
                  </div>
                  <a
                    href={exportedUrl}
                    download="the-little-seed-english-chinese.webm"
                    className="px-3 py-1.5 rounded-md bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium whitespace-nowrap"
                  >
                    Save .webm
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
