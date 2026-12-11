import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Download } from 'lucide-react';
import {
  STORY_SCENES,
  STORY_TITLE_EN,
  STORY_TITLE_ZH,
  SubtitleMode,
  SubtitlePlacement,
  VocabItem,
  VoiceOption,
} from './data/story';
import { ShortVideoStage } from './components/ShortVideoStage';
import { DeckTab, StudyDeck } from './components/StudyDeck';
import {
  getCachedClip,
  speakWithBrowserFallback,
  synthesizeTtsClip,
} from './utils/ttsClient';
import { ExportProgress, exportShortVideoWebm } from './utils/videoExporter';

export default function App() {
  const [activeTab, setActiveTab] = useState<DeckTab>('script');
  const [activeSceneIndex, setActiveSceneIndex] = useState(0);
  const [sceneElapsedSec, setSceneElapsedSec] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [loopScene, setLoopScene] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [subtitleMode, setSubtitleMode] = useState<SubtitleMode>('bilingual');
  const [subtitlePlacement, setSubtitlePlacement] =
    useState<SubtitlePlacement>('bottom-cinema');
  const [selectedVoice, setSelectedVoice] = useState<VoiceOption['id']>('Kore');

  const [sceneDurations, setSceneDurations] = useState<number[]>(() =>
    STORY_SCENES.map((s) => s.defaultDurationSec)
  );
  const [audioReadyMap, setAudioReadyMap] = useState<Record<number, boolean>>({});
  const [audioError, setAudioError] = useState<string | null>(null);
  const [useBrowserSpeech, setUseBrowserSpeech] = useState(false);

  const [images, setImages] = useState<Record<number, HTMLImageElement>>({});
  const [exportProgress, setExportProgress] = useState<ExportProgress | null>(null);
  const [exportedUrl, setExportedUrl] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const exportAbortRef = useRef<AbortController | null>(null);
  const playSessionRef = useRef(0);
  const deckSectionRef = useRef<HTMLDivElement | null>(null);

  // Preload all 6 storybook images into HTMLImageElement map for smooth canvas rendering & export
  useEffect(() => {
    let cancelled = false;
    const loadedMap: Record<number, HTMLImageElement> = {};

    STORY_SCENES.forEach((scene) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        if (cancelled) return;
        loadedMap[scene.id] = img;
        setImages((prev) => ({ ...prev, [scene.id]: img }));
      };
      img.src = scene.image;
    });

    return () => {
      cancelled = true;
    };
  }, []);

  // Preload Gemini TTS narration clips sequentially for the chosen voice
  const preloadAllScenes = useCallback(
    async (voice: VoiceOption['id']) => {
      setAudioError(null);
      setAudioReadyMap({});

      for (let i = 0; i < STORY_SCENES.length; i++) {
        const scene = STORY_SCENES[i];
        try {
          const clip = await synthesizeTtsClip(
            scene.en,
            voice,
            scene.narrationStyle
          );
          setAudioReadyMap((prev) => ({ ...prev, [scene.id]: true }));
          setSceneDurations((prev) => {
            const next = [...prev];
            next[i] = Math.max(2.5, clip.durationSec + 0.45);
            return next;
          });
        } catch (err) {
          const msg =
            err instanceof Error ? err.message : 'Unable to generate speech audio.';
          setAudioError(msg);
          break;
        }
      }
    },
    []
  );

  useEffect(() => {
    preloadAllScenes(selectedVoice);
  }, [selectedVoice, preloadAllScenes]);

  // Ensure a single reusable HTMLAudioElement exists
  useEffect(() => {
    const el = new Audio();
    el.preload = 'auto';
    audioElRef.current = el;
    return () => {
      el.pause();
      el.src = '';
    };
  }, []);

  // Keep mute and playbackRate synced to the active audio element
  useEffect(() => {
    if (audioElRef.current) {
      audioElRef.current.muted = isMuted;
      audioElRef.current.playbackRate = playbackRate;
    }
  }, [isMuted, playbackRate]);

  // Core scene playback & advancement loop
  useEffect(() => {
    if (!isPlaying) {
      if (audioElRef.current) {
        audioElRef.current.pause();
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      return;
    }

    const sessionId = ++playSessionRef.current;
    const scene = STORY_SCENES[activeSceneIndex];
    const targetDuration = sceneDurations[activeSceneIndex] ?? scene.defaultDurationSec;

    let rafId = 0;
    let cancelled = false;
    let lastTickMs = performance.now();
    let localElapsed = sceneElapsedSec;
    let speechStarted = false;

    const advanceToNext = () => {
      if (cancelled || playSessionRef.current !== sessionId) return;
      if (loopScene) {
        setSceneElapsedSec(0);
        localElapsed = 0;
        speechStarted = false;
        startAudioForScene(0);
        return;
      }
      if (activeSceneIndex < STORY_SCENES.length - 1) {
        setSceneElapsedSec(0);
        setActiveSceneIndex((prev) => prev + 1);
      } else {
        setIsPlaying(false);
        setSceneElapsedSec(0);
        setActiveSceneIndex(0);
      }
    };

    const startAudioForScene = async (offsetSec: number) => {
      const audioEl = audioElRef.current;
      if (!audioEl) return;

      if (useBrowserSpeech) {
        if (!isMuted && offsetSec < 0.4 && !speechStarted) {
          speechStarted = true;
          speakWithBrowserFallback(scene.en, playbackRate);
        }
        return;
      }

      const cached = getCachedClip(scene.en, selectedVoice);
      let clip = cached;
      if (!clip) {
        setIsLoadingAudio(true);
        try {
          clip = await synthesizeTtsClip(
            scene.en,
            selectedVoice,
            scene.narrationStyle
          );
          if (cancelled || playSessionRef.current !== sessionId) return;
          setAudioReadyMap((prev) => ({ ...prev, [scene.id]: true }));
          setSceneDurations((prev) => {
            const next = [...prev];
            next[activeSceneIndex] = Math.max(2.5, clip!.durationSec + 0.45);
            return next;
          });
        } catch (err) {
          if (!cancelled) {
            setAudioError(
              err instanceof Error ? err.message : 'Unable to load narration audio.'
            );
          }
          setIsLoadingAudio(false);
          return;
        }
        setIsLoadingAudio(false);
      }

      if (cancelled || playSessionRef.current !== sessionId || !clip) return;

      if (audioEl.src !== clip.objectUrl) {
        audioEl.src = clip.objectUrl;
      }
      audioEl.muted = isMuted;
      audioEl.playbackRate = playbackRate;
      try {
        audioEl.currentTime = Math.min(
          Math.max(0, offsetSec),
          Math.max(0, clip.durationSec - 0.1)
        );
        await audioEl.play();
      } catch {
        // Autoplay or audio decode fallback: visual timeline still advances smoothly
      }
    };

    startAudioForScene(localElapsed);

    const tick = (nowMs: number) => {
      if (cancelled || playSessionRef.current !== sessionId) return;
      const dt = ((nowMs - lastTickMs) / 1000) * playbackRate;
      lastTickMs = nowMs;

      const audioEl = audioElRef.current;
      if (
        !useBrowserSpeech &&
        audioEl &&
        !audioEl.paused &&
        !audioEl.ended &&
        audioEl.currentTime > 0
      ) {
        localElapsed = Math.max(localElapsed, audioEl.currentTime);
      } else {
        localElapsed += dt;
      }

      if (localElapsed >= targetDuration) {
        advanceToNext();
        return;
      }

      setSceneElapsedSec(localElapsed);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      if (audioElRef.current) {
        audioElRef.current.pause();
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    isPlaying,
    activeSceneIndex,
    selectedVoice,
    loopScene,
    useBrowserSpeech,
  ]);

  const handleTogglePlay = () => {
    setIsPlaying((prev) => !prev);
  };

  const handleSelectScene = (idx: number) => {
    setActiveSceneIndex(idx);
    setSceneElapsedSec(0);
    setIsPlaying(true);
  };

  const handlePrevScene = () => {
    if (activeSceneIndex > 0) {
      setActiveSceneIndex((prev) => prev - 1);
      setSceneElapsedSec(0);
    }
  };

  const handleNextScene = () => {
    if (activeSceneIndex < STORY_SCENES.length - 1) {
      setActiveSceneIndex((prev) => prev + 1);
      setSceneElapsedSec(0);
    }
  };

  const handleRestart = () => {
    setActiveSceneIndex(0);
    setSceneElapsedSec(0);
    setIsPlaying(true);
  };

  const handleSeekTotal = (targetSec: number) => {
    let acc = 0;
    for (let i = 0; i < sceneDurations.length; i++) {
      const dur = sceneDurations[i];
      if (targetSec <= acc + dur || i === sceneDurations.length - 1) {
        const offset = Math.max(0, Math.min(dur - 0.05, targetSec - acc));
        setActiveSceneIndex(i);
        setSceneElapsedSec(offset);
        if (audioElRef.current && isPlaying) {
          const cached = getCachedClip(STORY_SCENES[i].en, selectedVoice);
          if (cached) {
            if (audioElRef.current.src !== cached.objectUrl) {
              audioElRef.current.src = cached.objectUrl;
            }
            audioElRef.current.currentTime = Math.min(offset, cached.durationSec);
          }
        }
        return;
      }
      acc += dur;
    }
  };

  const handlePlayWord = async (item: VocabItem) => {
    if (useBrowserSpeech) {
      await speakWithBrowserFallback(item.word, 0.9);
      return;
    }
    try {
      const clip = await synthesizeTtsClip(
        item.word,
        selectedVoice,
        'Clear, slow single-word English vocabulary pronunciation'
      );
      const wordAudio = new Audio(clip.objectUrl);
      await wordAudio.play();
    } catch {
      await speakWithBrowserFallback(item.word, 0.9);
    }
  };

  const handleStartExport = async () => {
    if (exportProgress) return;
    setIsPlaying(false);
    setExportError(null);
    if (exportedUrl) {
      URL.revokeObjectURL(exportedUrl);
      setExportedUrl(null);
    }

    const controller = new AbortController();
    exportAbortRef.current = controller;

    try {
      const blob = await exportShortVideoWebm({
        voiceName: selectedVoice,
        subtitleMode,
        subtitlePlacement,
        playbackRate,
        images,
        onProgress: (p) => setExportProgress(p),
        signal: controller.signal,
      });

      const url = URL.createObjectURL(blob);
      setExportedUrl(url);

      // Automatically trigger download once rendering completes
      const link = document.createElement('a');
      link.href = url;
      link.download = 'the-little-seed-english-chinese.webm';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') {
        setExportError(
          err instanceof Error ? err.message : 'Failed to export video.'
        );
      }
    } finally {
      setExportProgress(null);
      exportAbortRef.current = null;
    }
  };

  const handleCancelExport = () => {
    exportAbortRef.current?.abort();
  };

  const openDeckTab = (tab: DeckTab) => {
    setActiveTab(tab);
    deckSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const totalDurationSec = useMemo(
    () => sceneDurations.reduce((a, b) => a + b, 0),
    [sceneDurations]
  );

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900 flex flex-col">
      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-[1200px] mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="text-xl font-semibold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            {STORY_TITLE_EN}
          </a>

          <nav
            aria-label="Primary sections"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
          >
            <button
              type="button"
              onClick={() => openDeckTab('script')}
              className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'script' ? 'text-slate-900 underline underline-offset-4 decoration-amber-500' : ''
              }`}
            >
              Story Script
            </button>
            <button
              type="button"
              onClick={() => openDeckTab('vocab')}
              className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'vocab' ? 'text-slate-900 underline underline-offset-4 decoration-amber-500' : ''
              }`}
            >
              Vocabulary
            </button>
            <button
              type="button"
              onClick={() => openDeckTab('export')}
              className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'export' ? 'text-slate-900 underline underline-offset-4 decoration-amber-500' : ''
              }`}
            >
              Voice &amp; Export
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => {
                setActiveTab('export');
                handleStartExport();
              }}
              className="px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Video</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Two-Zone Studio Workspace */}
      <main id="top" className="flex-1 max-w-[1200px] w-full mx-auto px-6 py-8">
        {/* Clean Editorial Header */}
        <div className="mb-8 flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-slate-200">
          <div>
            <div className="text-xs font-medium text-slate-500 flex items-center gap-2">
              <span>Bilingual English Short Video</span>
              <span aria-hidden="true">·</span>
              <span style={{ fontFamily: 'var(--font-zh)' }}>{STORY_TITLE_ZH}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {Math.round(totalDurationSec)}s
              </span>
            </div>
            <h1
              className="mt-1.5 text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900 text-balance"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {STORY_TITLE_EN}
            </h1>
          </div>

          <p className="text-sm text-slate-600 max-w-md leading-relaxed">
            Watch the illustrated short video with synchronized English &amp; Chinese subtitles below, tap any highlighted word to learn it, or export the rendered video file.
          </p>
        </div>

        {/* Two-Zone Layout: 9:16 Video Stage + Study & Export Deck */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <section
            aria-label="Short video player"
            className="lg:col-span-5 flex justify-center lg:sticky lg:top-6"
          >
            <ShortVideoStage
              scenes={STORY_SCENES}
              sceneDurations={sceneDurations}
              activeSceneIndex={activeSceneIndex}
              sceneElapsedSec={sceneElapsedSec}
              isPlaying={isPlaying}
              isLoadingAudio={isLoadingAudio}
              isMuted={isMuted}
              loopScene={loopScene}
              playbackRate={playbackRate}
              subtitleMode={subtitleMode}
              subtitlePlacement={subtitlePlacement}
              images={images}
              onTogglePlay={handleTogglePlay}
              onPrevScene={handlePrevScene}
              onNextScene={handleNextScene}
              onRestart={handleRestart}
              onSeekTotal={handleSeekTotal}
              onToggleMute={() => setIsMuted((m) => !m)}
              onToggleLoopScene={() => setLoopScene((l) => !l)}
              onChangeRate={setPlaybackRate}
              onChangeSubtitleMode={setSubtitleMode}
              onSelectVocabWord={handlePlayWord}
            />
          </section>

          <section
            ref={deckSectionRef}
            aria-label="Script, vocabulary, and export controls"
            className="lg:col-span-7"
          >
            <StudyDeck
              activeTab={activeTab}
              onChangeTab={setActiveTab}
              scenes={STORY_SCENES}
              sceneDurations={sceneDurations}
              activeSceneIndex={activeSceneIndex}
              isPlaying={isPlaying}
              audioReadyMap={audioReadyMap}
              audioError={audioError}
              useBrowserSpeech={useBrowserSpeech}
              selectedVoice={selectedVoice}
              subtitleMode={subtitleMode}
              subtitlePlacement={subtitlePlacement}
              exportProgress={exportProgress}
              exportedUrl={exportedUrl}
              exportError={exportError}
              onSelectScene={handleSelectScene}
              onPlayWord={handlePlayWord}
              onChangeVoice={(v) => {
                setSelectedVoice(v);
                setUseBrowserSpeech(false);
              }}
              onChangeSubtitleMode={setSubtitleMode}
              onChangeSubtitlePlacement={setSubtitlePlacement}
              onRetryAudio={() => {
                setUseBrowserSpeech(false);
                preloadAllScenes(selectedVoice);
              }}
              onToggleBrowserSpeech={() => setUseBrowserSpeech((b) => !b)}
              onStartExport={handleStartExport}
              onCancelExport={handleCancelExport}
            />
          </section>
        </div>
      </main>
    </div>
  );
}
