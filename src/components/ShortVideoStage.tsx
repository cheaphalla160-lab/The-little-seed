import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Pause,
  Play,
  Repeat,
  RotateCcw,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  StoryScene,
  SubtitleMode,
  SubtitlePlacement,
  VOCABULARY_ITEMS,
  VocabItem,
} from '../data/story';
import { drawVideoSceneFrame } from '../utils/videoCanvasRenderer';

interface ShortVideoStageProps {
  scenes: StoryScene[];
  sceneDurations: number[];
  activeSceneIndex: number;
  sceneElapsedSec: number;
  isPlaying: boolean;
  isLoadingAudio: boolean;
  isMuted: boolean;
  loopScene: boolean;
  playbackRate: number;
  subtitleMode: SubtitleMode;
  subtitlePlacement: SubtitlePlacement;
  images: Record<number, HTMLImageElement>;
  onTogglePlay: () => void;
  onPrevScene: () => void;
  onNextScene: () => void;
  onRestart: () => void;
  onSeekTotal: (targetSec: number) => void;
  onToggleMute: () => void;
  onToggleLoopScene: () => void;
  onChangeRate: (rate: number) => void;
  onChangeSubtitleMode: (mode: SubtitleMode) => void;
  onSelectVocabWord: (item: VocabItem) => void;
}

function formatTime(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export const ShortVideoStage: React.FC<ShortVideoStageProps> = ({
  scenes,
  sceneDurations,
  activeSceneIndex,
  sceneElapsedSec,
  isPlaying,
  isLoadingAudio,
  isMuted,
  loopScene,
  playbackRate,
  subtitleMode,
  subtitlePlacement,
  images,
  onTogglePlay,
  onPrevScene,
  onNextScene,
  onRestart,
  onSeekTotal,
  onToggleMute,
  onToggleLoopScene,
  onChangeRate,
  onChangeSubtitleMode,
  onSelectVocabWord,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [selectedGloss, setSelectedGloss] = useState<VocabItem | null>(null);

  const activeScene = scenes[activeSceneIndex] ?? scenes[0];
  const prevScene = activeSceneIndex > 0 ? scenes[activeSceneIndex - 1] : null;
  const currentDuration = sceneDurations[activeSceneIndex] ?? activeScene.defaultDurationSec;
  const sceneProgress = Math.min(1, Math.max(0, sceneElapsedSec / Math.max(0.1, currentDuration)));

  const { totalDuration, sceneOffsets } = useMemo(() => {
    let sum = 0;
    const offsets: number[] = [];
    for (const d of sceneDurations) {
      offsets.push(sum);
      sum += d;
    }
    return { totalDuration: sum, sceneOffsets: offsets };
  }, [sceneDurations]);

  const totalElapsed = (sceneOffsets[activeSceneIndex] ?? 0) + sceneElapsedSec;

  // Render live 9:16 storybook artwork + atmospheric weather effects onto the canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let mounted = true;
    const startWallMs = performance.now();

    const render = () => {
      if (!mounted) return;
      const ambientTime = totalElapsed + (isPlaying ? 0 : (performance.now() - startWallMs) / 1000 * 0.35);

      drawVideoSceneFrame({
        ctx,
        width: canvas.width,
        height: canvas.height,
        scene: activeScene,
        prevScene,
        sceneProgress,
        globalTimeSec: ambientTime,
        images,
        drawSubtitles: false, // Interactive crisp DOM subtitles overlay below
        subtitleMode,
        subtitlePlacement,
        reducedMotion: prefersReduced,
      });

      if (!prefersReduced) {
        rafId = requestAnimationFrame(render);
      }
    };

    render();
    return () => {
      mounted = false;
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [
    activeScene,
    prevScene,
    sceneProgress,
    totalElapsed,
    isPlaying,
    images,
    subtitleMode,
    subtitlePlacement,
  ]);

  // Clear word gloss when scene changes
  useEffect(() => {
    setSelectedGloss(null);
  }, [activeSceneIndex]);

  const words = useMemo(() => activeScene.en.split(/\s+/).filter(Boolean), [activeScene.en]);
  const activeWordIdx = Math.min(
    words.length - 1,
    Math.floor(sceneProgress * words.length)
  );

  // Lookup matching vocabulary entry for a tapped word
  const findMatchingVocab = (rawWord: string): VocabItem | undefined => {
    const clean = rawWord.toLowerCase().replace(/[^a-z]/g, '');
    if (!clean) return undefined;
    return VOCABULARY_ITEMS.find((v) => {
      const target = v.word.toLowerCase();
      return target === clean || target.split(/\s+/).includes(clean);
    });
  };

  const handleTimelineClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    onSeekTotal(ratio * totalDuration);
  };

  return (
    <div className="flex flex-col items-center">
      {/* 9:16 Vertical Short Video Viewport */}
      <div className="relative w-full max-w-[360px] aspect-[9/16] rounded-2xl overflow-hidden bg-slate-900 shadow-lg border border-slate-200 select-none">
        <canvas
          ref={canvasRef}
          width={720}
          height={1280}
          onClick={onTogglePlay}
          className="w-full h-full block cursor-pointer"
          aria-label={`Scene ${activeScene.id}: ${activeScene.chapterTitle}`}
        />

        {/* Subtle Play/Pause center cue when paused */}
        {!isPlaying && (
          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isLoadingAudio ? 'Loading voiceover' : 'Play short video'}
            className="absolute inset-0 flex items-center justify-center bg-slate-950/15 transition-opacity duration-150 group"
          >
            <span className="w-16 h-16 rounded-full bg-slate-950/75 text-white border border-white/25 flex items-center justify-center shadow-lg transition-transform duration-150 group-hover:scale-105">
              {isLoadingAudio ? (
                <span className="w-6 h-6 rounded-full border-2 border-amber-400 border-t-transparent animate-spin" />
              ) : (
                <Play className="w-7 h-7 fill-white translate-x-0.5" />
              )}
            </span>
          </button>
        )}

        {/* Interactive Word Gloss Popover when learner taps a vocabulary word */}
        {selectedGloss && (
          <div
            role="dialog"
            aria-label={`Vocabulary definition for ${selectedGloss.word}`}
            className="absolute left-4 right-4 bottom-[29%] z-20 rounded-xl bg-slate-950/95 border border-amber-400/40 px-4 py-3 text-left text-white shadow-xl"
          >
            <div className="flex items-baseline justify-between gap-2">
              <div className="flex items-baseline gap-2 flex-wrap">
                <span className="text-base font-semibold text-amber-300">{selectedGloss.word}</span>
                <span className="font-mono text-xs text-slate-300">{selectedGloss.phonetic}</span>
                <span className="text-xs text-slate-400">{selectedGloss.pos}</span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedGloss(null)}
                className="text-xs text-slate-400 hover:text-white px-1.5 py-0.5"
              >
                Close
              </button>
            </div>
            <p className="mt-1 text-sm text-amber-100" style={{ fontFamily: 'var(--font-zh)' }}>
              {selectedGloss.meaningZh}
            </p>
          </div>
        )}

        {/* Synchronized Bilingual Subtitles Below the Visual */}
        <div
          className={`absolute left-0 right-0 bottom-0 z-10 px-5 pb-5 flex flex-col justify-end pointer-events-auto ${
            subtitlePlacement === 'bottom-bar'
              ? 'h-[26%] bg-slate-900 pt-3'
              : 'min-h-[28%] pt-10 bg-gradient-to-t from-slate-950/95 via-slate-950/75 to-transparent'
          }`}
        >
          <div className="my-auto space-y-2 text-center">
            {subtitleMode !== 'zh' && (
              <p className="text-[16px] leading-[1.42] font-semibold tracking-tight text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)]">
                {words.map((word, idx) => {
                  const vocabMatch = findMatchingVocab(word);
                  const isActive = idx === activeWordIdx && (isPlaying || sceneElapsedSec > 0);
                  const isSpoken = idx < activeWordIdx && (isPlaying || sceneElapsedSec > 0);
                  return (
                    <React.Fragment key={`${activeScene.id}-${idx}`}>
                      <span
                        onClick={(e) => {
                          e.stopPropagation();
                          if (vocabMatch) {
                            setSelectedGloss(vocabMatch);
                            onSelectVocabWord(vocabMatch);
                          }
                        }}
                        className={`transition-colors duration-100 ${
                          vocabMatch ? 'cursor-pointer underline decoration-amber-400/55 decoration-dotted underline-offset-4 hover:text-amber-300' : ''
                        } ${
                          isActive
                            ? 'text-amber-300'
                            : isSpoken
                              ? 'text-white'
                              : 'text-slate-100/90'
                        }`}
                      >
                        {word}
                      </span>
                      {idx < words.length - 1 ? ' ' : ''}
                    </React.Fragment>
                  );
                })}
              </p>
            )}

            {subtitleMode !== 'en' && (
              <p
                className="text-[14px] leading-[1.45] font-medium text-amber-200 drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)]"
                style={{ fontFamily: 'var(--font-zh)' }}
              >
                {activeScene.zh}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Unified Transport & Scrubber Deck directly beneath video */}
      <div className="w-full max-w-[360px] mt-4 bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        {/* Progress Bar with 6 Chapter Ticks */}
        <div>
          <div
            role="slider"
            tabIndex={0}
            aria-label="Video playback progress"
            aria-valuemin={0}
            aria-valuemax={Math.round(totalDuration)}
            aria-valuenow={Math.round(totalElapsed)}
            onClick={handleTimelineClick}
            className="relative h-2.5 w-full rounded-full bg-slate-100 cursor-pointer overflow-hidden"
          >
            <div
              className="h-full bg-amber-500 transition-[width] duration-75"
              style={{
                width: `${totalDuration > 0 ? Math.min(100, (totalElapsed / totalDuration) * 100) : 0}%`,
              }}
            />
            {sceneOffsets.slice(1).map((offset, i) => (
              <span
                key={i}
                aria-hidden="true"
                className="absolute top-0 bottom-0 w-px bg-white/85"
                style={{ left: `${(offset / Math.max(1, totalDuration)) * 100}%` }}
              />
            ))}
          </div>

          <div className="mt-1.5 flex items-center justify-between text-xs text-slate-500">
            <span className="font-mono tabular-nums">
              {formatTime(totalElapsed)} / {formatTime(totalDuration)}
            </span>
            <span>
              Scene 0{activeScene.id} of 0{scenes.length}
            </span>
          </div>
        </div>

        {/* Primary Playback Controls */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onRestart}
              title="Restart story"
              aria-label="Restart story"
              className="w-10 h-10 rounded-lg flex items-center justify-center text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onPrevScene}
              disabled={activeSceneIndex === 0}
              title="Previous scene"
              aria-label="Previous scene"
              className="w-10 h-10 rounded-lg flex items-center justify-center text-slate-600 hover:text-slate-900 hover:bg-slate-100 disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
            >
              <SkipBack className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onTogglePlay}
              aria-label={isPlaying ? 'Pause video' : 'Play video'}
              className="h-10 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-white" />}
              <span>{isPlaying ? 'Pause' : 'Play'}</span>
            </button>
            <button
              type="button"
              onClick={onNextScene}
              disabled={activeSceneIndex === scenes.length - 1}
              title="Next scene"
              aria-label="Next scene"
              className="w-10 h-10 rounded-lg flex items-center justify-center text-slate-600 hover:text-slate-900 hover:bg-slate-100 disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
            >
              <SkipForward className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onToggleLoopScene}
              title={loopScene ? 'Looping current scene' : 'Loop current scene'}
              aria-pressed={loopScene}
              aria-label="Loop current scene"
              className={`w-10 h-10 rounded-lg flex items-center justify-center transition-colors ${
                loopScene
                  ? 'bg-amber-50 text-amber-700 border border-amber-200'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <Repeat className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              title={isMuted ? 'Unmute audio' : 'Mute audio'}
              aria-pressed={isMuted}
              aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
              className={`w-10 h-10 rounded-lg flex items-center justify-center transition-colors ${
                isMuted
                  ? 'bg-slate-100 text-slate-900'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Subtitle Language & Speed Controls */}
        <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2 flex-wrap">
          <div
            role="group"
            aria-label="Subtitle language mode"
            className="flex items-center gap-0.5 p-0.5 bg-slate-100 rounded-lg"
          >
            {([
              { id: 'bilingual', label: 'EN + 中文' },
              { id: 'en', label: 'EN' },
              { id: 'zh', label: '中文' },
            ] as const).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeSubtitleMode(opt.id)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  subtitleMode === opt.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div
            role="group"
            aria-label="Playback speed"
            className="flex items-center gap-0.5 p-0.5 bg-slate-100 rounded-lg"
          >
            {[0.75, 1, 1.25].map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => onChangeRate(r)}
                className={`px-2 py-1.5 text-xs font-mono tabular-nums font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  playbackRate === r
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {r}×
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
