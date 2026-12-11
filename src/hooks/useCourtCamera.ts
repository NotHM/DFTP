import { useCallback, useEffect, useRef, useState } from 'react';
import type { CameraFacing, EvidenceMediaKind, RecordedEvidence } from '../types';
import { bufferToHex, formatCourtTimestamp, formatDurationClock } from '../utils/logic';
import {
  clearPersistedEvidenceClips,
  computeCanvasDimensions,
  computeContainDrawRect,
  deletePersistedEvidenceClip,
  formatMediaError,
  loadPersistedEvidenceClips,
  resolveEvidenceFileExtension,
  savePersistedEvidenceClip,
} from '../utils/evidenceStorage';
import { useWakeLock } from './useWakeLock';

interface UseCourtCameraOptions {
  onShowToast: (msg: string) => void;
}

export interface HydratedEvidenceClip extends RecordedEvidence {
  hasAudio?: boolean;
  sizeBytes?: number;
}

const VIDEO_MIME_CANDIDATES = [
  'video/webm;codecs=vp9,opus',
  'video/webm;codecs=vp8,opus',
  'video/webm',
  'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
  'video/mp4;codecs=avc1',
  'video/mp4',
];

const AUDIO_MIME_CANDIDATES = [
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/mp4;codecs=mp4a.40.2',
  'audio/mp4',
  'audio/ogg;codecs=opus',
  'audio/ogg',
  'audio/wav',
];

function selectSupportedMime(candidates: string[]): string {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return '';
  }
  return candidates.find((m) => MediaRecorder.isTypeSupported(m)) || '';
}

export function useCourtCamera({ onShowToast }: UseCourtCameraOptions) {
  const [facing, setFacingState] = useState<CameraFacing>('environment');
  const [isRecording, setIsRecording] = useState(false);
  const [recordingMode, setRecordingMode] = useState<EvidenceMediaKind | null>(null);
  const [startingMode, setStartingMode] = useState<EvidenceMediaKind | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [errorMode, setErrorMode] = useState<EvidenceMediaKind | null>(null);
  const [latestEvidence, setLatestEvidence] = useState<HydratedEvidenceClip | null>(null);
  const [hasAudio, setHasAudio] = useState(true);
  const [savedClips, setSavedClips] = useState<HydratedEvidenceClip[]>([]);

  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoStreamRef = useRef<MediaStream | null>(null);
  const audioStreamRef = useRef<MediaStream | null>(null);
  const canvasStreamRef = useRef<MediaStream | null>(null);
  const hiddenVideoRef = useRef<HTMLVideoElement | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const rafRef = useRef<number | null>(null);
  const timerRef = useRef<number | null>(null);
  const startTimeRef = useRef<Date | null>(null);
  const elapsedRef = useRef(0);
  const facingRef = useRef<CameraFacing>('environment');
  const facingReqIdRef = useRef(0);
  const isRecordingRef = useRef(false);
  const recordingModeRef = useRef<EvidenceMediaKind | null>(null);
  const startingModeRef = useRef<EvidenceMediaKind | null>(null);
  const mountedRef = useRef(true);
  const hasAudioRef = useRef(true);
  const latestUrlRef = useRef<string | null>(null);
  const latestBlobRef = useRef<{ id: string; blob: Blob } | null>(null);
  const savedClipUrlsRef = useRef<Map<string, string>>(new Map());
  const clipSeqRef = useRef(0);
  const clearEpochRef = useRef(0);
  const deletedIdsRef = useRef<Set<string>>(new Set());
  const hasMutatedClipsRef = useRef(false);
  const clipMutationQueueRef = useRef<Promise<void>>(Promise.resolve());
  const stopWaitersRef = useRef<Array<(clip: HydratedEvidenceClip | null) => void>>([]);

  const isStarting = startingMode !== null;
  const isStartingVideo = startingMode === 'video';
  const isStartingAudio = startingMode === 'audio';
  const isVideoRecording = isRecording && recordingMode === 'video';
  const isAudioRecording = isRecording && recordingMode === 'audio';

  const enqueueClipMutation = useCallback((op: () => Promise<void>): Promise<void> => {
    const next = clipMutationQueueRef.current.then(op, op);
    clipMutationQueueRef.current = next.then(
      () => undefined,
      () => undefined
    );
    return next;
  }, []);

  useWakeLock(isRecording);

  useEffect(() => {
    facingRef.current = facing;
  }, [facing]);

  useEffect(() => {
    isRecordingRef.current = isRecording;
  }, [isRecording]);

  useEffect(() => {
    if (!isRecording || typeof window === 'undefined') return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [isRecording]);

  useEffect(() => {
    let active = true;
    const initialEpoch = clearEpochRef.current;
    void loadPersistedEvidenceClips().then((clips) => {
      if (!active || !mountedRef.current || clips.length === 0) return;
      if (clearEpochRef.current !== initialEpoch) return;
      const eligible = clips.filter(
        (clip) => !deletedIdsRef.current.has(clip.id) && !savedClipUrlsRef.current.has(clip.id)
      );
      if (eligible.length === 0) return;
      const hydrated: HydratedEvidenceClip[] = eligible.map((clip) => {
        const url = URL.createObjectURL(clip.blob);
        savedClipUrlsRef.current.set(clip.id, url);
        return {
          id: clip.id,
          url,
          filename: clip.filename,
          startedAtIso: clip.startedAtIso,
          endedAtIso: clip.endedAtIso,
          durationSeconds: clip.durationSeconds,
          facing: clip.facing,
          sha256: clip.sha256,
          mimeType: clip.mimeType,
          mediaKind: clip.mediaKind,
          hasAudio: clip.hasAudio,
          sizeBytes: clip.sizeBytes ?? clip.blob.size,
        };
      });
      setSavedClips((prev) => {
        if (clearEpochRef.current !== initialEpoch) {
          return prev;
        }
        if (!hasMutatedClipsRef.current && prev.length === 0) {
          return hydrated.slice(0, 8);
        }
        const prevIds = new Set(prev.map((c) => c.id));
        const additions = hydrated.filter(
          (h) => !prevIds.has(h.id) && !deletedIdsRef.current.has(h.id)
        );
        return [...prev, ...additions].slice(0, 8);
      });
    });
    return () => {
      active = false;
    };
  }, []);

  const stopHardwareStream = useCallback(() => {
    if (videoStreamRef.current) {
      videoStreamRef.current.getTracks().forEach((track) => track.stop());
      videoStreamRef.current = null;
    }
    if (audioStreamRef.current) {
      audioStreamRef.current.getTracks().forEach((track) => track.stop());
      audioStreamRef.current = null;
    }
    if (canvasStreamRef.current) {
      canvasStreamRef.current.getTracks().forEach((track) => track.stop());
      canvasStreamRef.current = null;
    }
    if (hiddenVideoRef.current) {
      hiddenVideoRef.current.srcObject = null;
    }
  }, []);

  const stopDrawLoop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const acquireCameraStream = useCallback(
    async (
      targetFacing: CameraFacing,
      withAudio = true
    ): Promise<{ stream: MediaStream; audioAcquired: boolean }> => {
      if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
        throw new Error('Camera API is unavailable in this browser or context (HTTPS required).');
      }
      if (withAudio) {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: { ideal: targetFacing },
              width: { ideal: 1280 },
              height: { ideal: 720 },
            },
            audio: true,
          });
          return { stream, audioAcquired: stream.getAudioTracks().length > 0 };
        } catch {
          const videoOnly = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: { ideal: targetFacing },
              width: { ideal: 1280 },
              height: { ideal: 720 },
            },
            audio: false,
          });
          return { stream: videoOnly, audioAcquired: false };
        }
      }
      const videoOnly = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: targetFacing },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });
      return { stream: videoOnly, audioAcquired: false };
    },
    []
  );

  const acquireAudioStream = useCallback(async (): Promise<MediaStream> => {
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      throw new Error('Microphone API is unavailable in this browser or context (HTTPS required).');
    }
    return navigator.mediaDevices.getUserMedia({
      video: false,
      audio: true,
    });
  }, []);

  const drawTimestampedFrame = useCallback(() => {
    const canvas = previewCanvasRef.current;
    const video = hiddenVideoRef.current;
    if (canvas && video) {
      if (video.videoWidth > 0 && video.videoHeight > 0) {
        const dims = computeCanvasDimensions(video.videoWidth, video.videoHeight);
        if (canvas.width !== dims.width || canvas.height !== dims.height) {
          canvas.width = dims.width;
          canvas.height = dims.height;
        }
      }

      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#09090b';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        if (video.readyState >= 2) {
          const srcW = video.videoWidth || canvas.width;
          const srcH = video.videoHeight || canvas.height;
          const { dx, dy, dWidth, dHeight } = computeContainDrawRect(
            srcW,
            srcH,
            canvas.width,
            canvas.height
          );
          ctx.drawImage(video, dx, dy, dWidth, dHeight);
        }

        const now = new Date();
        const { localLine, utcLine } = formatCourtTimestamp(now, facingRef.current);
        const isNarrow = canvas.width < 640;
        const barHeight = isNarrow ? 52 : 58;
        const barY = canvas.height - barHeight;
        const maxTextWidth = Math.max(120, canvas.width - 52);

        ctx.fillStyle = 'rgba(0, 0, 0, 0.84)';
        ctx.fillRect(0, barY, canvas.width, barHeight);

        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(24, barY + 20, 6, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.font = isNarrow
          ? 'bold 12px ui-monospace, SFMono-Regular, Menlo, monospace'
          : 'bold 16px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillText(
          `REC ${formatDurationClock(elapsedRef.current)}  |  ${localLine}`,
          40,
          barY + 24,
          maxTextWidth
        );

        ctx.fillStyle = '#facc15';
        ctx.font = isNarrow
          ? '600 10px ui-monospace, SFMono-Regular, Menlo, monospace'
          : '600 13px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillText(
          `${utcLine}  |  DFTP TIMESTAMPED COURT VIDEO`,
          40,
          barY + (isNarrow ? 42 : 46),
          maxTextWidth
        );
      }
    }
    rafRef.current = requestAnimationFrame(drawTimestampedFrame);
  }, []);

  const resolveStopWaiters = useCallback((clip: HydratedEvidenceClip | null) => {
    if (stopWaitersRef.current.length === 0) return;
    const waiters = stopWaitersRef.current.splice(0, stopWaitersRef.current.length);
    for (const resolve of waiters) {
      try {
        resolve(clip);
      } catch {
        // Ignore waiter errors
      }
    }
  }, []);

  const stopRecording = useCallback(() => {
    isRecordingRef.current = false;
    recordingModeRef.current = null;
    stopDrawLoop();
    const rec = recorderRef.current;
    if (rec && rec.state !== 'inactive') {
      rec.stop();
    } else {
      stopHardwareStream();
      setIsRecording(false);
      setRecordingMode(null);
      resolveStopWaiters(null);
    }
  }, [resolveStopWaiters, stopDrawLoop, stopHardwareStream]);

  const stopRecordingAndWait = useCallback((): Promise<HydratedEvidenceClip | null> => {
    const rec = recorderRef.current;
    if (!isRecordingRef.current && (!rec || rec.state === 'inactive')) {
      return Promise.resolve(null);
    }
    return new Promise<HydratedEvidenceClip | null>((resolve) => {
      stopWaitersRef.current.push(resolve);
      stopRecording();
      window.setTimeout(() => resolveStopWaiters(null), 5000);
    });
  }, [resolveStopWaiters, stopRecording]);

  const attachRecorderHandlers = useCallback(
    (recorder: MediaRecorder, mode: EvidenceMediaKind, fallbackMime: string) => {
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        stopHardwareStream();
        stopDrawLoop();
        const startedAt = startTimeRef.current || new Date();
        const endedAt = new Date();
        const rawRecorderMime = (recorder.mimeType || '').trim();
        const mimeType =
          mode === 'audio'
            ? rawRecorderMime.toLowerCase().startsWith('audio/')
              ? rawRecorderMime
              : fallbackMime || 'audio/webm'
            : rawRecorderMime || fallbackMime || 'video/webm';
        const ext = resolveEvidenceFileExtension(mimeType);
        const blob = new Blob(chunksRef.current, { type: mimeType });
        chunksRef.current = [];

        let sha256 = 'SHA-256 unavailable';
        try {
          if (crypto?.subtle) {
            const buf = await blob.arrayBuffer();
            const digest = await crypto.subtle.digest('SHA-256', buf);
            sha256 = bufferToHex(digest);
          }
        } catch {
          sha256 = 'Digest calculation skipped';
        }

        if (latestUrlRef.current) {
          URL.revokeObjectURL(latestUrlRef.current);
        }
        const url = URL.createObjectURL(blob);
        latestUrlRef.current = url;

        const stamp = formatCourtTimestamp(startedAt, facingRef.current).filenameStamp;
        const camTag = facingRef.current === 'user' ? 'front' : 'rear';
        clipSeqRef.current += 1;
        const evidence: HydratedEvidenceClip = {
          id: `rec-${Date.now()}-${clipSeqRef.current}`,
          url,
          filename:
            mode === 'audio'
              ? `dftp_court_audio_${stamp}.${ext}`
              : `dftp_court_${camTag}_${stamp}.${ext}`,
          startedAtIso: startedAt.toISOString(),
          endedAtIso: endedAt.toISOString(),
          durationSeconds: Math.max(1, elapsedRef.current),
          facing: facingRef.current,
          sha256,
          mimeType,
          mediaKind: mode,
          hasAudio: mode === 'audio' ? true : hasAudioRef.current,
          sizeBytes: blob.size,
        };
        hasMutatedClipsRef.current = true;
        const saveEpoch = clearEpochRef.current;
        latestBlobRef.current = { id: evidence.id, blob };
        setLatestEvidence(evidence);
        isRecordingRef.current = false;
        recordingModeRef.current = null;
        setIsRecording(false);
        setRecordingMode(null);
        resolveStopWaiters(evidence);

        void enqueueClipMutation(async () => {
          if (
            !mountedRef.current ||
            clearEpochRef.current !== saveEpoch ||
            deletedIdsRef.current.has(evidence.id)
          ) {
            return;
          }

          const persistRes = await savePersistedEvidenceClip({
            id: evidence.id,
            filename: evidence.filename,
            startedAtIso: evidence.startedAtIso,
            endedAtIso: evidence.endedAtIso,
            durationSeconds: evidence.durationSeconds,
            facing: evidence.facing,
            sha256: evidence.sha256,
            mimeType: evidence.mimeType,
            mediaKind: evidence.mediaKind,
            hasAudio: evidence.hasAudio,
            sizeBytes: evidence.sizeBytes,
            blob,
          });

          if (
            !mountedRef.current ||
            clearEpochRef.current !== saveEpoch ||
            deletedIdsRef.current.has(evidence.id)
          ) {
            const staleUrl = savedClipUrlsRef.current.get(evidence.id);
            if (staleUrl) {
              URL.revokeObjectURL(staleUrl);
              savedClipUrlsRef.current.delete(evidence.id);
            }
            return;
          }

          if (persistRes.ok) {
            const prevClipUrl = savedClipUrlsRef.current.get(evidence.id);
            if (prevClipUrl) {
              URL.revokeObjectURL(prevClipUrl);
            }
            const clipUrl = URL.createObjectURL(blob);
            if (
              !mountedRef.current ||
              clearEpochRef.current !== saveEpoch ||
              deletedIdsRef.current.has(evidence.id)
            ) {
              URL.revokeObjectURL(clipUrl);
              return;
            }
            savedClipUrlsRef.current.set(evidence.id, clipUrl);
            setSavedClips((prev) => {
              if (
                clearEpochRef.current !== saveEpoch ||
                deletedIdsRef.current.has(evidence.id)
              ) {
                return prev;
              }
              const nextAll = [
                { ...evidence, url: clipUrl },
                ...prev.filter((c) => c.id !== evidence.id),
              ];
              const kept = nextAll.slice(0, 8);
              const evicted = nextAll.slice(8);
              for (const old of evicted) {
                const evictedUrl = savedClipUrlsRef.current.get(old.id);
                if (evictedUrl && evictedUrl !== clipUrl) {
                  URL.revokeObjectURL(evictedUrl);
                }
                savedClipUrlsRef.current.delete(old.id);
              }
              return kept;
            });
            onShowToast(
              mode === 'audio'
                ? 'Court audio saved with timestamps & SHA-256 hash.'
                : 'Court video saved with burned-in timestamps & SHA-256 hash.'
            );
          } else if (persistRes.error) {
            onShowToast(persistRes.error);
          } else {
            onShowToast(
              mode === 'audio'
                ? 'Court audio ready — download clip immediately.'
                : 'Court video ready — download clip immediately.'
            );
          }
        });
      };
    },
    [enqueueClipMutation, onShowToast, resolveStopWaiters, stopDrawLoop, stopHardwareStream]
  );

  const startRecording = useCallback(async () => {
    if (startingModeRef.current !== null) return;
    if (isRecordingRef.current && recordingModeRef.current === 'video') return;
    setCameraError(null);
    setErrorMode(null);
    startingModeRef.current = 'video';
    setStartingMode('video');

    try {
      if (isRecordingRef.current && recordingModeRef.current === 'audio') {
        await stopRecordingAndWait();
      }
      const { stream, audioAcquired } = await acquireCameraStream(facingRef.current, true);
      hasAudioRef.current = audioAcquired;
      setHasAudio(audioAcquired);

      const videoTracks = stream.getVideoTracks();
      const audioTracks = stream.getAudioTracks();
      const videoOnlyStream =
        typeof MediaStream !== 'undefined' ? new MediaStream(videoTracks) : stream;
      const audioOnlyStream =
        typeof MediaStream !== 'undefined' && audioTracks.length > 0
          ? new MediaStream(audioTracks)
          : null;

      videoStreamRef.current = videoOnlyStream;
      audioStreamRef.current = audioOnlyStream;

      const video = document.createElement('video');
      video.playsInline = true;
      video.muted = true;
      video.srcObject = videoOnlyStream;
      hiddenVideoRef.current = video;
      await video.play().catch(() => {});

      if (video.videoWidth === 0 || video.videoHeight === 0) {
        await new Promise<void>((resolve) => {
          let settled = false;
          const finish = () => {
            if (settled) return;
            settled = true;
            resolve();
          };
          video.addEventListener('loadedmetadata', finish, { once: true });
          window.setTimeout(finish, 150);
        });
      }

      const dims = computeCanvasDimensions(video.videoWidth, video.videoHeight);
      const canvas = previewCanvasRef.current || document.createElement('canvas');
      canvas.width = dims.width;
      canvas.height = dims.height;
      previewCanvasRef.current = canvas;

      chunksRef.current = [];
      startTimeRef.current = new Date();
      elapsedRef.current = 0;
      setElapsedSeconds(0);

      drawTimestampedFrame();

      const canvasStream = canvas.captureStream(24);
      canvasStreamRef.current = canvasStream;
      audioTracks.forEach((track) => canvasStream.addTrack(track));

      if (typeof MediaRecorder === 'undefined') {
        throw new Error('Video recording (MediaRecorder) is not supported in this browser.');
      }

      const supportedMime = selectSupportedMime(VIDEO_MIME_CANDIDATES);
      const recorder = supportedMime
        ? new MediaRecorder(canvasStream, { mimeType: supportedMime })
        : new MediaRecorder(canvasStream);

      attachRecorderHandlers(recorder, 'video', supportedMime || 'video/webm');

      recorderRef.current = recorder;
      recorder.start(1000);
      timerRef.current = window.setInterval(() => {
        elapsedRef.current += 1;
        setElapsedSeconds(elapsedRef.current);
      }, 1000);

      isRecordingRef.current = true;
      recordingModeRef.current = 'video';
      setIsRecording(true);
      setRecordingMode('video');
      if (!audioAcquired) {
        onShowToast('Recording video without audio (mic permission denied).');
      } else {
        onShowToast(
          `Recording started (${facingRef.current === 'user' ? 'Front' : 'Rear'} Cam · Timestamped).`
        );
      }
    } catch (err) {
      stopHardwareStream();
      stopDrawLoop();
      const message = formatMediaError(err, 'video');
      setCameraError(message);
      setErrorMode('video');
      isRecordingRef.current = false;
      recordingModeRef.current = null;
      setIsRecording(false);
      setRecordingMode(null);
      onShowToast('Camera unavailable — check device permissions or camera hardware.');
    } finally {
      startingModeRef.current = null;
      setStartingMode(null);
    }
  }, [
    acquireCameraStream,
    attachRecorderHandlers,
    drawTimestampedFrame,
    onShowToast,
    stopDrawLoop,
    stopHardwareStream,
    stopRecordingAndWait,
  ]);

  const startAudioRecording = useCallback(async () => {
    if (startingModeRef.current !== null) return;
    if (isRecordingRef.current && recordingModeRef.current === 'audio') return;
    setCameraError(null);
    setErrorMode(null);
    startingModeRef.current = 'audio';
    setStartingMode('audio');

    try {
      if (isRecordingRef.current && recordingModeRef.current === 'video') {
        await stopRecordingAndWait();
      }
      const stream = await acquireAudioStream();
      videoStreamRef.current = null;
      canvasStreamRef.current = null;
      audioStreamRef.current = stream;
      hasAudioRef.current = true;
      setHasAudio(true);

      chunksRef.current = [];
      startTimeRef.current = new Date();
      elapsedRef.current = 0;
      setElapsedSeconds(0);

      if (typeof MediaRecorder === 'undefined') {
        throw new Error('Audio recording (MediaRecorder) is not supported in this browser.');
      }

      const supportedMime = selectSupportedMime(AUDIO_MIME_CANDIDATES);
      const recorder = supportedMime
        ? new MediaRecorder(stream, { mimeType: supportedMime })
        : new MediaRecorder(stream);

      attachRecorderHandlers(recorder, 'audio', supportedMime || 'audio/webm');

      recorderRef.current = recorder;
      recorder.start(1000);
      timerRef.current = window.setInterval(() => {
        elapsedRef.current += 1;
        setElapsedSeconds(elapsedRef.current);
      }, 1000);

      isRecordingRef.current = true;
      recordingModeRef.current = 'audio';
      setIsRecording(true);
      setRecordingMode('audio');
      onShowToast('Audio recording started (Microphone Only · Timestamped).');
    } catch (err) {
      stopHardwareStream();
      stopDrawLoop();
      const message = formatMediaError(err, 'audio');
      setCameraError(message);
      setErrorMode('audio');
      isRecordingRef.current = false;
      recordingModeRef.current = null;
      setIsRecording(false);
      setRecordingMode(null);
      onShowToast('Microphone unavailable — check device permissions or microphone hardware.');
    } finally {
      startingModeRef.current = null;
      setStartingMode(null);
    }
  }, [
    acquireAudioStream,
    attachRecorderHandlers,
    onShowToast,
    stopDrawLoop,
    stopHardwareStream,
    stopRecordingAndWait,
  ]);

  const toggleRecording = useCallback(() => {
    if (isRecordingRef.current && recordingModeRef.current === 'video') {
      stopRecording();
    } else {
      void startRecording();
    }
  }, [startRecording, stopRecording]);

  const toggleAudioRecording = useCallback(() => {
    if (isRecordingRef.current && recordingModeRef.current === 'audio') {
      stopRecording();
    } else {
      void startAudioRecording();
    }
  }, [startAudioRecording, stopRecording]);

  const changeFacing = useCallback(
    async (nextFacing: CameraFacing) => {
      const reqId = ++facingReqIdRef.current;
      setFacingState(nextFacing);
      facingRef.current = nextFacing;
      const wasRecordingVideo =
        recordingModeRef.current === 'video' &&
        (isRecordingRef.current || recorderRef.current?.state === 'recording');
      if (!wasRecordingVideo) {
        onShowToast(`Camera set to ${nextFacing === 'user' ? 'Front' : 'Rear'} lens.`);
        return;
      }
      try {
        const { stream: nextVideoStream } = await acquireCameraStream(nextFacing, false);
        const recordingActive =
          isRecordingRef.current &&
          recordingModeRef.current === 'video' &&
          (!recorderRef.current || recorderRef.current.state === 'recording');
        if (
          !mountedRef.current ||
          !recordingActive ||
          reqId !== facingReqIdRef.current
        ) {
          nextVideoStream.getTracks().forEach((t) => t.stop());
          return;
        }
        if (videoStreamRef.current) {
          videoStreamRef.current.getVideoTracks().forEach((t) => t.stop());
        }
        videoStreamRef.current = nextVideoStream;
        if (hiddenVideoRef.current) {
          hiddenVideoRef.current.srcObject = nextVideoStream;
          await hiddenVideoRef.current.play().catch(() => {});
        }
        if (
          !mountedRef.current ||
          !isRecordingRef.current ||
          recordingModeRef.current !== 'video' ||
          reqId !== facingReqIdRef.current
        ) {
          return;
        }
        onShowToast(`Switched live recording to ${nextFacing === 'user' ? 'Front' : 'Rear'} camera.`);
      } catch {
        if (mountedRef.current && reqId === facingReqIdRef.current) {
          onShowToast('Unable to switch camera lens while recording on this device.');
        }
      }
    },
    [acquireCameraStream, onShowToast]
  );

  const dismissEvidence = useCallback(() => {
    if (latestUrlRef.current) {
      URL.revokeObjectURL(latestUrlRef.current);
      latestUrlRef.current = null;
    }
    latestBlobRef.current = null;
    setLatestEvidence(null);
    setCameraError(null);
    setErrorMode(null);
  }, []);

  const deleteSavedClip = useCallback(
    async (id: string) => {
      hasMutatedClipsRef.current = true;
      deletedIdsRef.current.add(id);
      const url = savedClipUrlsRef.current.get(id);
      if (url) {
        URL.revokeObjectURL(url);
        savedClipUrlsRef.current.delete(id);
      }
      setSavedClips((prev) => prev.filter((c) => c.id !== id));
      await enqueueClipMutation(async () => {
        await deletePersistedEvidenceClip(id);
      });
      if (mountedRef.current) {
        onShowToast('Saved court clip deleted from device vault.');
      }
    },
    [enqueueClipMutation, onShowToast]
  );

  const clearSavedClips = useCallback(async () => {
    hasMutatedClipsRef.current = true;
    clearEpochRef.current += 1;
    for (const url of savedClipUrlsRef.current.values()) {
      URL.revokeObjectURL(url);
    }
    savedClipUrlsRef.current.clear();
    if (latestUrlRef.current) {
      URL.revokeObjectURL(latestUrlRef.current);
      latestUrlRef.current = null;
    }
    latestBlobRef.current = null;
    setLatestEvidence(null);
    setSavedClips([]);
    await enqueueClipMutation(async () => {
      await clearPersistedEvidenceClips();
    });
    if (mountedRef.current) {
      onShowToast('All saved court clips cleared from device vault.');
    }
  }, [enqueueClipMutation, onShowToast]);

  const getLatestClipBlob = useCallback((id?: string): Blob | null => {
    if (!latestBlobRef.current) return null;
    if (id && latestBlobRef.current.id !== id) return null;
    return latestBlobRef.current.blob;
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    const clipUrlMap = savedClipUrlsRef.current;
    return () => {
      mountedRef.current = false;
      facingReqIdRef.current += 1;
      isRecordingRef.current = false;
      recordingModeRef.current = null;
      startingModeRef.current = null;
      stopDrawLoop();
      stopHardwareStream();
      if (latestUrlRef.current) {
        URL.revokeObjectURL(latestUrlRef.current);
      }
      for (const url of clipUrlMap.values()) {
        URL.revokeObjectURL(url);
      }
      clipUrlMap.clear();
    };
  }, [stopDrawLoop, stopHardwareStream]);

  return {
    facing,
    isRecording,
    recordingMode,
    isVideoRecording,
    isAudioRecording,
    isStarting,
    isStartingVideo,
    isStartingAudio,
    elapsedSeconds,
    cameraError,
    errorMode,
    latestEvidence,
    hasAudio,
    savedClips,
    previewCanvasRef,
    startRecording,
    startAudioRecording,
    toggleRecording,
    toggleAudioRecording,
    stopRecording,
    stopRecordingAndWait,
    changeFacing,
    dismissEvidence,
    deleteSavedClip,
    clearSavedClips,
    getLatestClipBlob,
  };
}
