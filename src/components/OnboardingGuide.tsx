import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import { Pause, Play, RotateCcw, X } from "lucide-react";
import ModalLayer from "./ModalLayer";
import { ONBOARDING_CHAPTERS, activeActionIndex, guideLengthLabel } from "../onboarding";

const GUIDE_LENGTH_LABEL = guideLengthLabel();

// Skip warming the next clip when the browser asks to save data.
const saveData = () => {
  try {
    return Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData);
  } catch {
    return false;
  }
};

type PlayState = "playing" | "paused" | "done";

const prefersReducedMotion = () => {
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
};

/**
 * First-visit guide: one large clip of the real screens per chapter. The clip itself points at
 * each target (circle/box + speech bubble), so the only text outside it is the current step.
 * Each chapter plays once and then moves on to the next.
 */
export default function OnboardingGuide({ onClose }: { onClose: () => void }) {
  const titleId = useId();
  const videoRef = useRef<HTMLVideoElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const restartRef = useRef<HTMLButtonElement>(null);
  const focusRestartRef = useRef(false);
  const [chapterIndex, setChapterIndex] = useState(0);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  // Reduced-motion users start paused; once anyone presses play, chapters keep advancing.
  const [autoplay, setAutoplay] = useState(() => !prefersReducedMotion());
  const [playState, setPlayState] = useState<PlayState>(autoplay ? "playing" : "paused");

  const chapter = ONBOARDING_CHAPTERS[chapterIndex];
  const nextChapter = ONBOARDING_CHAPTERS[chapterIndex + 1];
  const isLast = chapterIndex === ONBOARDING_CHAPTERS.length - 1;
  const [preloadNext] = useState(() => !saveData());
  // Only warm the next clip once the current one can play through, so the two never share bandwidth.
  const [currentReady, setCurrentReady] = useState(false);
  const actionIndex = activeActionIndex(chapter.actions, time);

  // ModalLayer focuses the first button (close), which paints a large focus ring on open.
  // Move focus to the dialog title instead so screen readers announce it and nothing flashes.
  useEffect(() => {
    const frame = requestAnimationFrame(() => document.getElementById(titleId)?.focus({ preventScroll: true }));
    return () => cancelAnimationFrame(frame);
  }, [titleId]);

  const tryPlay = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = true;
    const attempt = video.play();
    // Autoplay can be refused (e.g. low-power mode); fall back to a visible "play" control.
    // A play() that was cut short because the chapter changed must not mark the new clip paused.
    attempt?.catch(() => {
      if (videoRef.current === video && video.paused) setPlayState("paused");
    });
  }, []);

  // Load a chapter whenever it changes and start it if autoplay is on.
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    setTime(0);
    setDuration(0);
    setCurrentReady(false);
    video.currentTime = 0;
    if (autoplay) tryPlay();
    else setPlayState("paused");
    // The next clip itself is warmed by the hidden <video preload> below; the poster covers slow networks.
    const next = ONBOARDING_CHAPTERS[chapterIndex + 1];
    if (next) new Image().src = next.poster;
    // `autoplay` is read once per chapter on purpose, so it is not a dependency.
  }, [chapterIndex, tryPlay]);

  // Smooth time tracking while playing; timeupdate alone is too coarse for the action list.
  useEffect(() => {
    if (playState !== "playing") return;
    let frame = 0;
    const tick = () => {
      const video = videoRef.current;
      if (video) setTime(Math.round(video.currentTime * 20) / 20);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playState]);

  // "ended" is not a discrete event, so React may commit the done state after the next frame;
  // move focus once the overlay (and its restart button) has actually rendered.
  useEffect(() => {
    if (playState !== "done" || !focusRestartRef.current) return;
    focusRestartRef.current = false;
    restartRef.current?.focus({ preventScroll: true });
  }, [playState]);

  const goTo = (index: number) => {
    if (index === chapterIndex) {
      replay();
      return;
    }
    setChapterIndex(index);
  };

  const replay = () => {
    const video = videoRef.current;
    if (!video) return;
    video.currentTime = 0;
    setTime(0);
    setAutoplay(true);
    tryPlay();
  };

  // Clicking a numbered action replays the clip from that action (also from the "done" overlay).
  const playFromAction = (index: number) => {
    const video = videoRef.current;
    if (!video) return;
    const start = chapter.actions[index]?.start ?? 0;
    video.currentTime = start;
    setTime(start);
    setAutoplay(true);
    tryPlay();
  };

  const togglePlayback = () => {
    const video = videoRef.current;
    if (!video) return;
    if (playState === "done") {
      setAutoplay(true);
      if (chapterIndex === 0) replay();
      else setChapterIndex(0);
      return;
    }
    if (video.paused) {
      setAutoplay(true);
      tryPlay();
    } else {
      video.pause();
    }
  };

  const handleEnded = () => {
    if (isLast) {
      // Once everything has played, move keyboard focus to the overlay's "처음부터 보기".
      const hadFocus = document.activeElement === toggleRef.current;
      setTime(duration);
      setPlayState("done");
      focusRestartRef.current = hadFocus;
      return;
    }
    setChapterIndex((index) => index + 1);
  };

  // "이어 보기" only makes sense once something has played (reduced-motion users start at 0).
  const playLabel = playState === "playing" ? "일시정지" : playState === "done" ? "처음부터 보기" : time > 0 ? "이어 보기" : "재생";
  const PlayIcon = playState === "playing" ? Pause : Play;

  return (
    <ModalLayer
      onClose={onClose}
      aria-labelledby={titleId}
      className="np-onboarding fixed inset-0 z-[400] flex items-stretch justify-center bg-black/72 backdrop-blur-[2px] sm:items-center sm:p-6"
      onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
      <div className="np-onboarding-panel flex h-dvh w-full flex-col overflow-hidden sm:h-auto sm:max-h-[calc(100dvh-32px)] sm:rounded-[16px] sm:border">
        <header className="np-onboarding-header flex h-14 shrink-0 items-center justify-between gap-3 pl-4 pr-1.5 sm:pl-5 sm:pr-2">
          <div className="flex min-w-0 items-baseline gap-2.5">
            <h2 id={titleId} tabIndex={-1} className="truncate text-[16px] font-semibold leading-[24px] outline-none">NeoPoly 시작 가이드</h2>
            <span className="np-onboarding-muted hidden text-[12px] leading-[18px] sm:inline">{GUIDE_LENGTH_LABEL}</span>
          </div>
          <button type="button" onClick={onClose} aria-label="시작 가이드 닫기" className="np-onboarding-icon-button flex h-11 w-11 shrink-0 items-center justify-center rounded-full">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </header>

        <div className="np-onboarding-body min-h-0 flex-1 overflow-y-auto overscroll-contain pb-4 max-sm:portrait:flex max-sm:portrait:flex-col max-sm:portrait:justify-center sm:px-5">
              <div className="np-onboarding-video relative aspect-video w-full overflow-hidden border-y sm:rounded-[12px] sm:border">
                <video
                  key={chapter.id}
                  ref={videoRef}
                  src={chapter.video}
                  poster={chapter.poster}
                  muted
                  playsInline
                  preload="auto"
                  aria-label={`${chapter.label} 실제 화면 시연 영상`}
                  onPlay={() => setPlayState("playing")}
                  // Seeking a playing clip fires "playing" but not "play"; keep the state in step.
                  onPlaying={() => setPlayState("playing")}
                  onPause={(event) => {
                    // The browser also fires "pause" right before "ended"; that is not a user pause.
                    if (event.currentTarget.ended) return;
                    setPlayState((state) => (state === "done" ? state : "paused"));
                  }}
                  onEnded={handleEnded}
                  onLoadedMetadata={(event) => setDuration(event.currentTarget.duration || 0)}
                  onCanPlayThrough={() => setCurrentReady(true)}
                  onTimeUpdate={(event) => { if (playState !== "playing") setTime(event.currentTarget.currentTime); }}
                  // Tapping the clip pauses/resumes it; keyboard users have the buttons below it.
                  onClick={togglePlayback}
                  className="absolute inset-0 h-full w-full cursor-pointer object-cover"
                />
                {/* Buffer the next chapter while this one plays so chapters change without a stall. */}
                {preloadNext && currentReady && nextChapter && (
                  <video key={`preload-${nextChapter.id}`} src={nextChapter.video} preload="auto" muted playsInline aria-hidden="true" tabIndex={-1} className="hidden" />
                )}
                {playState === "paused" && (
                  <button
                    type="button"
                    onClick={togglePlayback}
                    aria-label={time > 0 ? "영상 이어 보기" : "영상 재생"}
                    className="np-onboarding-overlay-play absolute left-1/2 top-1/2 flex h-14 w-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full"
                  >
                    <Play className="ml-0.5 h-6 w-6" aria-hidden="true" />
                  </button>
                )}
                {playState === "done" && (
                  <div className="np-onboarding-done absolute inset-0 flex flex-col items-center justify-center gap-3 px-4 text-center">
                    <p className="text-[16px] font-semibold leading-[24px]">가이드를 모두 봤어요</p>
                    <p className="np-onboarding-secondary text-[14px] leading-[24px]">
                      <span className="sm:hidden">상단 메뉴의 ‘시작 가이드’에서 언제든 다시 볼 수 있어요.</span>
                      <span className="hidden sm:inline">상단의 가이드 버튼으로 언제든 다시 볼 수 있어요.</span>
                    </p>
                    <div className="mt-1 flex items-center gap-2">
                      <button ref={restartRef} type="button" onClick={togglePlayback} className="np-onboarding-secondary-button inline-flex min-h-11 items-center gap-1.5 rounded-lg border px-4 text-[14px]">
                        <RotateCcw className="h-4 w-4" aria-hidden="true" /> 처음부터 보기
                      </button>
                      <button type="button" onClick={onClose} className="np-primary-action inline-flex min-h-11 items-center rounded-lg bg-brand-primary px-5 text-[14px] font-semibold text-bg-dark">
                        닫기
                      </button>
                    </div>
                  </div>
                )}
              </div>
          <div className="px-4 pt-3 sm:px-0">
            {/* Current step. The clip says the same thing, but its text is too small to read on phones. */}
            <div className="flex items-center gap-2 sm:gap-3">
              <button
                ref={toggleRef}
                type="button"
                onClick={togglePlayback}
                aria-label={playLabel}
                className="np-onboarding-play flex h-11 w-11 shrink-0 items-center justify-center rounded-full"
              >
                <PlayIcon className="h-5 w-5" aria-hidden="true" />
              </button>
              <p className="min-w-0 flex-1 text-[16px] font-semibold leading-[24px]">
                {chapter.actions[actionIndex].label}
                <span className="np-onboarding-muted ml-2 whitespace-nowrap text-[12px] font-normal tabular-nums">{actionIndex + 1} / {chapter.actions.length}</span>
              </p>
              <button type="button" onClick={replay} className="np-onboarding-text-button inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-md px-2 text-[14px] leading-[24px]">
                <RotateCcw className="h-4 w-4" aria-hidden="true" /> 다시 보기
              </button>
            </div>

            {/* One segment per action: shows progress and replays the clip from that action. */}
            <ol className="np-onboarding-segments mt-1 flex" aria-label={`${chapter.label} 동작 순서`}>
              {chapter.actions.map((action, index) => {
                const end = chapter.actions[index + 1]?.start ?? (duration || chapter.seconds);
                const fill = playState === "done" ? 1 : Math.max(0, Math.min(1, (time - action.start) / (end - action.start)));
                return (
                  <li key={action.label} className="min-w-0" style={{ flexGrow: end - action.start, flexBasis: 0 }}>
                    <button
                      type="button"
                      onClick={() => playFromAction(index)}
                      title={action.label}
                      aria-current={index === actionIndex ? "step" : undefined}
                      aria-label={`${index + 1}. ${action.label}부터 보기`}
                      className="np-onboarding-segment flex h-6 w-full items-center px-px"
                    >
                      <span className="np-onboarding-track block h-1 w-full overflow-hidden rounded-full" aria-hidden="true">
                        <span className="np-onboarding-fill block h-full origin-left" style={{ transform: `scaleX(${fill})` }} />
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>

            <div className="mt-1 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <ol className="grid grid-cols-4 gap-1 sm:flex" aria-label="가이드 단계">
                {ONBOARDING_CHAPTERS.map((item, index) => (
                  <li key={item.id} className="min-w-0">
                    <button
                      type="button"
                      onClick={() => goTo(index)}
                      aria-current={index === chapterIndex ? "step" : undefined}
                      aria-label={`${index + 1}단계 ${item.label}${index === chapterIndex ? " (현재)" : ""}`}
                      className={`np-onboarding-step min-h-11 w-full truncate rounded-lg px-1 text-[14px] leading-[24px] sm:px-3.5 ${index === chapterIndex ? "np-onboarding-step-current" : ""}`}
                    >
                      {item.label}
                    </button>
                  </li>
                ))}
              </ol>
              <p className="np-onboarding-muted text-[12px] leading-[18px]">{chapter.note}</p>
            </div>
            <p className="sr-only" aria-live="polite">
              {playState === "done" ? "가이드를 모두 봤어요." : `${chapterIndex + 1}단계 ${chapter.label}`}
            </p>
          </div>
        </div>
      </div>
    </ModalLayer>
  );
}
