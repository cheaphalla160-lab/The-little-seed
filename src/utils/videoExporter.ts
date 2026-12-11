import {
  STORY_SCENES,
  StoryScene,
  SubtitleMode,
  SubtitlePlacement,
  VoiceOption,
} from '../data/story';
import { synthesizeTtsClip } from './ttsClient';
import { drawVideoSceneFrame } from './videoCanvasRenderer';

export interface ExportProgress {
  phase: 'preparing' | 'rendering' | 'finalizing';
  percent: number;
  currentSceneIndex: number;
  message: string;
}

export interface ExportVideoOptions {
  voiceName: VoiceOption['id'];
  subtitleMode: SubtitleMode;
  subtitlePlacement: SubtitlePlacement;
  playbackRate: number;
  images: Record<number, HTMLImageElement>;
  onProgress: (progress: ExportProgress) => void;
  signal?: AbortSignal;
}

function pickSupportedMimeType(): string {
  const candidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm;codecs=vp9',
    'video/webm',
  ];
  for (const mime of candidates) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return 'video/webm';
}

export async function exportShortVideoWebm(options: ExportVideoOptions): Promise<Blob> {
  const {
    voiceName,
    subtitleMode,
    subtitlePlacement,
    playbackRate,
    images,
    onProgress,
    signal,
  } = options;

  if (typeof MediaRecorder === 'undefined') {
    throw new Error('Video recording (MediaRecorder) is not supported in this browser.');
  }

  onProgress({
    phase: 'preparing',
    percent: 4,
    currentSceneIndex: 0,
    message: 'Preparing narration audio and scene frames...',
  });

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const audioCtx = new AudioCtx();
  if (audioCtx.state === 'suspended') {
    await audioCtx.resume();
  }

  const audioDest = audioCtx.createMediaStreamDestination();
  // Quiet background gain node keeps the audio track active during brief transitions
  const silentOsc = audioCtx.createOscillator();
  const silentGain = audioCtx.createGain();
  silentGain.gain.value = 0.00001;
  silentOsc.connect(silentGain);
  silentGain.connect(audioDest);
  silentOsc.start();

  interface PreparedScene {
    scene: StoryScene;
    audioBuffer: AudioBuffer | null;
    durationSec: number;
    startSec: number;
    endSec: number;
  }

  const prepared: PreparedScene[] = [];
  let cursorSec = 0;

  for (let i = 0; i < STORY_SCENES.length; i++) {
    if (signal?.aborted) {
      silentOsc.stop();
      await audioCtx.close();
      throw new DOMException('Export cancelled', 'AbortError');
    }

    const scene = STORY_SCENES[i];
    onProgress({
      phase: 'preparing',
      percent: 6 + Math.round(((i + 1) / STORY_SCENES.length) * 18),
      currentSceneIndex: i,
      message: `Preparing voiceover for scene ${i + 1} of ${STORY_SCENES.length}...`,
    });

    let decoded: AudioBuffer | null = null;
    let baseDuration = scene.defaultDurationSec;
    try {
      const clip = await synthesizeTtsClip(scene.en, voiceName, scene.narrationStyle);
      decoded = await audioCtx.decodeAudioData(clip.arrayBuffer.slice(0));
      baseDuration = decoded.duration + 0.45;
    } catch {
      // Fall back to default scene timing if speech endpoint is unavailable
      decoded = null;
      baseDuration = scene.defaultDurationSec;
    }

    const durationSec = Math.max(2.5, baseDuration / playbackRate);
    prepared.push({
      scene,
      audioBuffer: decoded,
      durationSec,
      startSec: cursorSec,
      endSec: cursorSec + durationSec,
    });
    cursorSec += durationSec;
  }

  const totalDurationSec = cursorSec;
  const width = 720;
  const height = 1280;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    silentOsc.stop();
    await audioCtx.close();
    throw new Error('Could not initialize 2D canvas for video export.');
  }

  const videoStream = canvas.captureStream(30);
  const combinedStream = new MediaStream([
    ...videoStream.getVideoTracks(),
    ...audioDest.stream.getAudioTracks(),
  ]);

  const mimeType = pickSupportedMimeType();
  const recorder = new MediaRecorder(combinedStream, {
    mimeType,
    videoBitsPerSecond: 4_500_000,
    audioBitsPerSecond: 128_000,
  });

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) {
      chunks.push(e.data);
    }
  };

  // Ensure initial frame is drawn before starting recorder
  drawVideoSceneFrame({
    ctx,
    width,
    height,
    scene: prepared[0].scene,
    prevScene: null,
    sceneProgress: 0,
    globalTimeSec: 0,
    images,
    drawSubtitles: true,
    subtitleMode,
    subtitlePlacement,
  });

  const recordingPromise = new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => {
      resolve(new Blob(chunks, { type: mimeType }));
    };
    recorder.onerror = () => {
      reject(new Error('MediaRecorder failed while encoding video.'));
    };
  });

  // Schedule all scene audio buffers cleanly in Web Audio timeline
  const audioStartOffset = audioCtx.currentTime + 0.12;
  const activeSources: AudioBufferSourceNode[] = [];
  for (const item of prepared) {
    if (item.audioBuffer) {
      const src = audioCtx.createBufferSource();
      src.buffer = item.audioBuffer;
      src.playbackRate.value = playbackRate;
      src.connect(audioDest);
      src.start(audioStartOffset + item.startSec);
      activeSources.push(src);
    }
  }

  recorder.start(250);
  const renderStartMs = performance.now();

  await new Promise<void>((resolve, reject) => {
    let rafId = 0;

    const cleanup = () => {
      if (rafId) cancelAnimationFrame(rafId);
    };

    const onAbort = () => {
      cleanup();
      for (const s of activeSources) {
        try {
          s.stop();
        } catch {
          // ignore
        }
      }
      if (recorder.state !== 'inactive') {
        recorder.stop();
      }
      reject(new DOMException('Export cancelled', 'AbortError'));
    };

    if (signal) {
      signal.addEventListener('abort', onAbort, { once: true });
    }

    const tick = () => {
      if (signal?.aborted) return;

      const elapsedSec = (performance.now() - renderStartMs) / 1000;
      const clampedElapsed = Math.min(totalDurationSec, elapsedSec);

      let activeIdx = prepared.findIndex(
        (p) => clampedElapsed >= p.startSec && clampedElapsed < p.endSec
      );
      if (activeIdx === -1) activeIdx = prepared.length - 1;

      const active = prepared[activeIdx];
      const prev = activeIdx > 0 ? prepared[activeIdx - 1].scene : null;
      const sceneProgress = Math.min(
        1,
        Math.max(0, (clampedElapsed - active.startSec) / active.durationSec)
      );

      drawVideoSceneFrame({
        ctx,
        width,
        height,
        scene: active.scene,
        prevScene: prev,
        sceneProgress,
        globalTimeSec: clampedElapsed,
        images,
        drawSubtitles: true,
        subtitleMode,
        subtitlePlacement,
      });

      const pct = Math.min(98, 25 + Math.round((clampedElapsed / totalDurationSec) * 73));
      onProgress({
        phase: 'rendering',
        percent: pct,
        currentSceneIndex: activeIdx,
        message: `Rendering scene ${activeIdx + 1} of ${prepared.length} (${Math.round(clampedElapsed)}s / ${Math.round(totalDurationSec)}s)`,
      });

      if (elapsedSec >= totalDurationSec + 0.15) {
        if (signal) signal.removeEventListener('abort', onAbort);
        resolve();
        return;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
  }).finally(async () => {
    onProgress({
      phase: 'finalizing',
      percent: 99,
      currentSceneIndex: prepared.length - 1,
      message: 'Finalizing WebM video file...',
    });
    if (recorder.state !== 'inactive') {
      recorder.stop();
    }
    try {
      silentOsc.stop();
      await audioCtx.close();
    } catch {
      // ignore cleanup errors
    }
  });

  const blob = await recordingPromise;
  onProgress({
    phase: 'finalizing',
    percent: 100,
    currentSceneIndex: prepared.length - 1,
    message: 'Video ready to download',
  });
  return blob;
}
