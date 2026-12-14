import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import { Info, Pause, Play, RotateCcw, X } from "lucide-react";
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
 * First-visit guide: explanation on the left, a short clip of the real screens
 * on the right. Each chapter plays once and then moves on to the next.
 */
export default function OnboardingGuide({ onClose }: { onClose: () => void }) {
  const titleId = useId();
  const videoRef = useRef<HTMLVideoElement>(null);
  const listRef = useRef<HTMLOListElement>(null);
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
  const progress = duration > 0 ? Math.min(1, time / duration) : 0;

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

  // Keep the current action visible inside the list without scrolling the page.
  useEffect(() => {
    const list = listRef.current;
    const row = list?.children[actionIndex] as HTMLElement | undefined; // the <li>; its button fills it
    if (!list || !row) return;
    // The list is `relative`, so it is the rows' offsetParent and offsetTop is already list-relative.
    const target = row.offsetTop - (list.clientHeight - row.offsetHeight) / 2;
    list.scrollTo({ top: Math.max(0, target), behavior: prefersReducedMotion() ? "auto" : "smooth" });
  }, [actionIndex, chapterIndex]);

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
      // The play/pause button is hidden once everything has played (the overlay offers
      // "처음부터 보기"), so hand keyboard focus over instead of dropping it on <body>.
      const hadFocus = document.activeElement === toggleRef.current;
      setTime(duration);
      setPlayState("done");
      focusRestartRef.current = hadFocus;
      return;
    }
    setChapterIndex((index) => index + 1);
  };

  // "이어 보기" only makes sense once something has played (reduced-motion users start at 0).
  const playLabel = playState === "playing" ? "일시정지" : time > 0 ? "이어 보기" : "재생";
  const PlayIcon = playState === "playing" ? Pause : Play;

  return (
    <ModalLayer
      onClose={onClose}
      aria-labelledby={titleId}
      className="np-onboarding fixed inset-0 z-[400] flex items-stretch justify-center bg-black/72 backdrop-blur-[2px] sm:items-center sm:p-6"
      onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
      <div className="np-onboarding-panel flex h-dvh w-full max-w-[1180px] flex-col overflow-hidden sm:h-auto sm:max-h-[calc(100dvh-48px)] sm:rounded-[16px] sm:border">
        <header className="np-onboarding-header flex h-14 shrink-0 items-center justify-between gap-3 border-b pl-4 pr-1.5 sm:h-16 sm:pl-6 sm:pr-3">
          <div className="flex min-w-0 items-baseline gap-2.5">
            <h2 id={titleId} tabIndex={-1} className="truncate text-[16px] font-semibold leading-[24px] outline-none">NeoPoly 시작 가이드</h2>
            <span className="np-onboarding-muted hidden text-[12px] leading-[18px] sm:inline">{GUIDE_LENGTH_LABEL}</span>
          </div>
          <button type="button" onClick={onClose} aria-label="시작 가이드 닫기" className="np-onboarding-icon-button flex h-11 w-11 shrink-0 items-center justify-center rounded-full">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-5 pt-3 max-sm:portrait:flex max-sm:portrait:flex-col sm:px-6 sm:pb-6 sm:pt-4">
          {/* Chapter progress sits at the top of the content, not in the header. */}
          <ol className="grid grid-cols-5 gap-1.5 sm:gap-3" aria-label="가이드 단계">
            {ONBOARDING_CHAPTERS.map((item, index) => {
              const state = index < chapterIndex || playState === "done" ? "done" : index === chapterIndex ? "current" : "next";
              const fill = state === "done" ? 1 : state === "current" ? progress : 0;
              return (
                <li key={item.id} className="min-w-0">
                  <button
                    type="button"
                    onClick={() => goTo(index)}
                    aria-current={index === chapterIndex ? "step" : undefined}
                    aria-label={`${index + 1}단계 ${item.label}${index === chapterIndex ? " (현재)" : ""}`}
                    className={`np-onboarding-step group flex min-h-11 w-full min-w-0 flex-col justify-center gap-1.5 rounded-md py-1.5 text-left np-onboarding-step-${state}`}
                  >
                    <span className="flex min-w-0 items-baseline gap-1 text-[12px] leading-[18px]">
                      <span className="hidden tabular-nums sm:inline">{String(index + 1).padStart(2, "0")}</span>
                      <span className="truncate">{item.label}</span>
                    </span>
                    <span className="np-onboarding-track block h-[2px] w-full overflow-hidden rounded-full" aria-hidden="true">
                      <span className="np-onboarding-fill block h-full origin-left rounded-full" style={{ transform: `scaleX(${fill})` }} />
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>

          <div className="np-onboarding-grid mt-4 grid gap-5 max-sm:portrait:flex max-sm:portrait:min-h-0 max-sm:portrait:flex-1 max-sm:portrait:flex-col sm:mt-5 lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)] lg:gap-7">
            {/* Explanation */}
            <section className="np-onboarding-text order-2 flex min-w-0 flex-col max-sm:portrait:min-h-0 max-sm:portrait:flex-1 lg:order-1" aria-labelledby={`${titleId}-chapter`}>
              <p className="np-onboarding-accent text-[12px] font-semibold uppercase leading-[18px] tracking-[0.06em]">
                {String(chapterIndex + 1).padStart(2, "0")} · {chapter.eyebrow}
              </p>
              <h3 id={`${titleId}-chapter`} className="mt-1.5 text-[20px] font-semibold leading-[30px]">{chapter.title}</h3>
              <p className="np-onboarding-secondary mt-1.5 text-[14px] leading-[24px]">{chapter.description}</p>
              {/* -ml-2 cancels the buttons' own padding so the icons sit on the title's start line. */}
              <div className="-ml-2 mt-1 flex items-center gap-1" role="group" aria-label="영상 재생">
                <button type="button" onClick={replay} className="np-onboarding-text-button inline-flex min-h-11 items-center gap-1.5 rounded-md px-2 text-[14px] leading-[24px]">
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> 다시 보기
                </button>
                {playState !== "done" && (
                  <>
                    <span className="np-onboarding-divider h-3 w-px" aria-hidden="true" />
                    <button ref={toggleRef} type="button" onClick={togglePlayback} className="np-onboarding-text-button inline-flex min-h-11 items-center gap-1.5 rounded-md px-2 text-[14px] leading-[24px]">
                      <PlayIcon className="h-3.5 w-3.5" aria-hidden="true" /> {playLabel}
                    </button>
                  </>
                )}
              </div>

              <ol ref={listRef} className="np-onboarding-actions relative mt-2 max-h-[148px] overflow-y-auto pr-1 max-sm:portrait:max-h-none max-sm:portrait:min-h-[148px] max-sm:portrait:flex-[0_1_auto] lg:max-h-[232px]" aria-label={`${chapter.label} 동작 순서`}>
                {chapter.actions.map((action, index) => {
                  const state = playState === "done" || index < actionIndex ? "done" : index === actionIndex ? "current" : "next";
                  return (
                    <li key={action.label}>
                      <button
                        type="button"
                        onClick={() => playFromAction(index)}
                        aria-current={state === "current" ? "step" : undefined}
                        aria-label={`${index + 1}. ${action.label}부터 보기`}
                        className={`np-onboarding-action flex min-h-[40px] w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-[14px] leading-[24px] np-onboarding-action-${state}`}
                      >
                        <span className="np-onboarding-chip flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[12px] font-bold tabular-nums">{index + 1}</span>
                        <span className="min-w-0 flex-1">{action.label}</span>
                        <Play className="np-onboarding-action-play h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      </button>
                    </li>
                  );
                })}
              </ol>

              <p className="np-onboarding-muted mt-3 flex items-start gap-1.5 text-[12px] leading-[18px]">
                <Info className="mt-[2px] h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{chapter.note}</span>
              </p>
              <p className="sr-only" aria-live="polite">
                {playState === "done" ? "가이드를 모두 봤어요." : `${chapterIndex + 1}단계 ${chapter.label}`}
              </p>
            </section>

            {/* Real-screen clip */}
            <div className="np-onboarding-media order-1 min-w-0 lg:order-2">
              <div className="np-onboarding-video relative aspect-video w-full overflow-hidden rounded-[10px] border sm:rounded-[12px]">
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
                  // Tapping the clip pauses/resumes it; keyboard users have the buttons beside the text.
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
              <p className="np-onboarding-caption np-onboarding-muted mt-2 hidden text-[12px] leading-[18px] sm:block">
                실제 NeoPoly 화면을 녹화한 영상이에요. 커서와 번호는 설명을 위해 더했어요.
              </p>
            </div>
          </div>
        </div>
      </div>
    </ModalLayer>
  );
}
