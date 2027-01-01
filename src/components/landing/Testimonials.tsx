import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type TouchEvent } from "react";
import { ArrowLeft, ArrowRight, Pause, Play, Volume2, VolumeX, X } from "lucide-react";
import logo from "@/assets/logo.svg";
import logoDark from "@/assets/logo-dark.svg";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { testimonials, type Testimonial } from "@/data/course";
import { Reveal, Pill } from "./Reveal";

const DESKTOP_MEDIA_QUERY = "(min-width: 1024px)";

function formatSec(s: number): string {
  if (!Number.isFinite(s) || s < 0) return "0:00";
  const mins = Math.floor(s / 60);
  const secs = Math.floor(s % 60);
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

function isDesktopViewport(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return true;
  return window.matchMedia(DESKTOP_MEDIA_QUERY).matches;
}

function VideoStoryModal({ watching, onClose }: { watching: Testimonial | null; onClose: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(true);
  const [muted, setMuted] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);

  useEffect(() => {
    setPlaying(true);
    setMuted(false);
    setTime(0);
    setDuration(0);
  }, [watching?.id]);

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      void v.play();
      setPlaying(true);
    } else {
      v.pause();
      setPlaying(false);
    }
  };

  const toggleMute = () => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = !v.muted;
    setMuted(v.muted);
  };

  const seek = (e: MouseEvent<HTMLDivElement>) => {
    const v = videoRef.current;
    if (!v || !duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    v.currentTime = ratio * duration;
    setTime(v.currentTime);
  };

  const progress = duration > 0 ? (time / duration) * 100 : 0;

  return (
    <Dialog open={!!watching} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="w-[calc(100%-2rem)] max-w-[390px] overflow-hidden rounded-[28px] border border-white/15 bg-ink p-0 shadow-none sm:rounded-[28px] [&>button]:right-4 [&>button]:top-4 [&>button]:z-30 [&>button]:grid [&>button]:size-11 [&>button]:place-items-center [&>button]:rounded-full [&>button]:border [&>button]:border-white/25 [&>button]:bg-ink/75 [&>button]:text-white [&>button]:opacity-100 [&>button]:backdrop-blur-md [&>button]:transition-colors [&>button]:hover:bg-ink">
        {watching && (
          <div className="relative aspect-[9/16] max-h-[85vh] w-full overflow-hidden bg-ink">
            <DialogTitle className="sr-only">{watching.name} · Cohort Story</DialogTitle>
            <DialogDescription className="sr-only">{watching.role}</DialogDescription>

            <video
              ref={videoRef}
              src={watching.videoUrl}
              poster={watching.photo}
              autoPlay
              playsInline
              preload="metadata"
              aria-label={`${watching.name} video testimonial modal player`}
              onClick={togglePlay}
              onPlay={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
              onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
              onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
              className="h-full w-full cursor-pointer object-cover object-top"
            />

            {/* Top contrast scrim + Top-left Craft to Career dark-on-light logo */}
            <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-ink/65 to-transparent" aria-hidden />
            <div className="pointer-events-none absolute left-4 top-4 z-20 rounded-xl border border-white/70 bg-white/92 px-2.5 py-1.5 backdrop-blur-md">
              <img src={logoDark} alt="Craft to Career" className="h-6 w-auto" />
            </div>

            {!playing && (
              <button
                type="button"
                aria-label="Resume modal video"
                onClick={togglePlay}
                className="absolute left-1/2 top-1/2 z-20 flex size-16 -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-primary text-primary-foreground transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <Play strokeWidth={1.5} className="size-7 fill-current translate-x-0.5" aria-hidden />
              </button>
            )}

            {/* Bottom contrast gradient + learner attribution + controls */}
            <div className="absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-ink/95 via-ink/70 to-transparent p-4 pt-24">
              <p className="text-lg font-semibold leading-[1.3] text-white">{watching.name}</p>
              <p className="mt-1 text-xs leading-[1.4] text-white/80">{watching.role}</p>

              <div className="mt-3 flex items-center gap-2">
                <button
                  type="button"
                  aria-label={playing ? "Pause modal video" : "Play modal video"}
                  onClick={togglePlay}
                  className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/20 bg-white/15 text-white backdrop-blur-sm transition-colors hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  {playing ? (
                    <Pause strokeWidth={1.5} className="size-4" aria-hidden />
                  ) : (
                    <Play strokeWidth={1.5} className="size-4 fill-current translate-x-0.5" aria-hidden />
                  )}
                </button>

                <div
                  role="slider"
                  aria-label="Modal video progress"
                  aria-valuemin={0}
                  aria-valuemax={Math.round(duration)}
                  aria-valuenow={Math.round(time)}
                  tabIndex={0}
                  onClick={seek}
                  className="relative flex h-11 flex-1 cursor-pointer items-center"
                >
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/25">
                    <div
                      className="h-full rounded-full bg-primary transition-[width] duration-150"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>

                <span className="shrink-0 text-xs font-normal tabular-nums text-white/85">
                  {formatSec(time)} / {formatSec(duration)}
                </span>

                <button
                  type="button"
                  aria-label={muted ? "Unmute modal video" : "Mute modal video"}
                  onClick={toggleMute}
                  className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/20 bg-white/15 text-white backdrop-blur-sm transition-colors hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  {muted ? (
                    <VolumeX strokeWidth={1.5} className="size-4" aria-hidden />
                  ) : (
                    <Volume2 strokeWidth={1.5} className="size-4" aria-hidden />
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function Testimonials() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [playingInline, setPlayingInline] = useState(false);
  const [watchingModal, setWatchingModal] = useState<Testimonial | null>(null);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const videoRef = useRef<HTMLVideoElement>(null);
  const touchStartX = useRef<number | null>(null);

  const count = testimonials.length;
  const current = testimonials[activeIndex] ?? testimonials[0];

  // Reset inline playback whenever the active learner changes.
  useEffect(() => {
    setPlayingInline(false);
    setPaused(false);
    setMuted(false);
    setTime(0);
    setDuration(0);
  }, [activeIndex]);

  // Keep desktop inline vs mobile/tablet modal synced if the viewport crosses the lg breakpoint.
  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mql = window.matchMedia(DESKTOP_MEDIA_QUERY);
    const onChange = (e: MediaQueryListEvent) => {
      if (!e.matches) setPlayingInline(false);
      else setWatchingModal(null);
    };
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, []);

  const goPrev = () => setActiveIndex((idx) => (idx - 1 + count) % count);
  const goNext = () => setActiveIndex((idx) => (idx + 1) % count);

  const startPlayback = () => {
    if (!current?.hasVideo) return;
    if (isDesktopViewport()) {
      setPaused(false);
      setTime(0);
      setPlayingInline(true);
    } else {
      setWatchingModal(current);
    }
  };

  const stopInlineVideo = () => {
    const v = videoRef.current;
    if (v) v.pause();
    setPlayingInline(false);
    setPaused(false);
    setTime(0);
  };

  const togglePlayPause = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      void v.play();
      setPaused(false);
    } else {
      v.pause();
      setPaused(true);
    }
  };

  const toggleMute = () => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = !v.muted;
    setMuted(v.muted);
  };

  const seek = (e: MouseEvent<HTMLDivElement>) => {
    const v = videoRef.current;
    if (!v || !duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    v.currentTime = ratio * duration;
    setTime(v.currentTime);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      goPrev();
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      goNext();
    } else if (e.key === "Escape" && playingInline) {
      e.preventDefault();
      stopInlineVideo();
    }
  };

  const handleTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    touchStartX.current = e.changedTouches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: TouchEvent<HTMLDivElement>) => {
    if (touchStartX.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const delta = endX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(delta) < 48) return;
    if (delta > 0) goPrev();
    else goNext();
  };

  if (!current) return null;

  const progress = duration > 0 ? (time / duration) * 100 : 0;

  return (
    <section id="testimonials" aria-labelledby="stories-title" className="pb-20 md:pb-28">
      <div className="container-page">
        <Reveal className="mx-auto max-w-2xl text-center">
          <Pill>Cohort Student Stories</Pill>
          <h2 id="stories-title" className="mt-5 text-[clamp(2rem,3.6vw,2.75rem)] font-semibold tracking-[-0.03em]">
            Hear From Cohort Learners
          </h2>
          <p className="mt-4 text-lg text-muted-foreground">
            Real outcomes from designers who transitioned from tool learners to structured thinkers.
          </p>
        </Reveal>

        <Reveal delay={60} className="mt-12 md:mt-16">
          <div
            role="region"
            aria-roledescription="carousel"
            aria-label="Learner testimonials"
            tabIndex={0}
            onKeyDown={handleKeyDown}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            className="mx-auto max-w-[1080px] rounded-[28px] border border-ink-foreground/10 bg-ink p-2 text-ink-foreground focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary sm:p-3"
          >
            <div className="grid gap-2 sm:gap-3 md:grid-cols-[290px_1fr] lg:grid-cols-[340px_1fr] xl:grid-cols-[360px_1fr]">
              {/* Left Media Slot: Fixed 9:16 portrait height on desktop (no jump on play); modal trigger on mobile/tablet */}
              <div className="relative h-[400px] overflow-hidden rounded-[20px] bg-ink-soft sm:h-[430px] sm:rounded-2xl md:h-auto md:min-h-[460px] lg:h-[604px] xl:h-[640px]">
                {current.hasVideo && playingInline ? (
                  <div className="relative h-full w-full bg-ink">
                    <video
                      ref={videoRef}
                      key={current.videoUrl}
                      src={current.videoUrl}
                      poster={current.photo}
                      autoPlay
                      playsInline
                      preload="metadata"
                      aria-label={`${current.name} video testimonial player`}
                      onClick={togglePlayPause}
                      onPlay={() => setPaused(false)}
                      onPause={() => setPaused(true)}
                      onEnded={stopInlineVideo}
                      onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
                      onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
                      className="h-full w-full cursor-pointer object-cover object-top"
                    />

                    <div
                      aria-hidden
                      className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-ink/60 to-transparent"
                    />
                    <div className="pointer-events-none absolute left-3 top-3 z-20 rounded-xl border border-white/70 bg-white/92 px-2.5 py-1.5 backdrop-blur-md">
                      <img src={logoDark} alt="Craft to Career" className="h-6 w-auto" />
                    </div>
                    <button
                      type="button"
                      aria-label={`Close ${current.name}'s video`}
                      onClick={stopInlineVideo}
                      className="absolute right-3 top-3 z-20 flex size-11 cursor-pointer items-center justify-center rounded-full border border-white/25 bg-ink/75 text-white backdrop-blur-md transition-colors hover:border-primary hover:bg-primary hover:text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                    >
                      <X strokeWidth={1.5} className="size-4" aria-hidden />
                    </button>

                    {paused && (
                      <button
                        type="button"
                        aria-label="Resume video"
                        onClick={togglePlayPause}
                        className="absolute left-1/2 top-1/2 z-20 flex size-16 -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-primary text-primary-foreground transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                      >
                        <Play strokeWidth={1.5} className="size-7 fill-current translate-x-0.5" aria-hidden />
                      </button>
                    )}

                    <div className="absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-ink/95 via-ink/65 to-transparent p-3 pt-16">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          aria-label={paused ? "Play video" : "Pause video"}
                          onClick={togglePlayPause}
                          className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/20 bg-white/15 text-white backdrop-blur-sm transition-colors hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                        >
                          {paused ? (
                            <Play strokeWidth={1.5} className="size-4 fill-current translate-x-0.5" aria-hidden />
                          ) : (
                            <Pause strokeWidth={1.5} className="size-4" aria-hidden />
                          )}
                        </button>

                        <div
                          role="slider"
                          aria-label="Video progress"
                          aria-valuemin={0}
                          aria-valuemax={Math.round(duration)}
                          aria-valuenow={Math.round(time)}
                          tabIndex={0}
                          onClick={seek}
                          className="relative flex h-11 flex-1 cursor-pointer items-center"
                        >
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/25">
                            <div
                              className="h-full rounded-full bg-primary transition-[width] duration-150"
                              style={{ width: `${progress}%` }}
                            />
                          </div>
                        </div>

                        <span className="shrink-0 text-xs font-normal tabular-nums text-white/85">
                          {formatSec(time)} / {formatSec(duration)}
                        </span>

                        <button
                          type="button"
                          aria-label={muted ? "Unmute video" : "Mute video"}
                          onClick={toggleMute}
                          className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/20 bg-white/15 text-white backdrop-blur-sm transition-colors hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                        >
                          {muted ? (
                            <VolumeX strokeWidth={1.5} className="size-4" aria-hidden />
                          ) : (
                            <Volume2 strokeWidth={1.5} className="size-4" aria-hidden />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                ) : current.hasVideo ? (
                  <button
                    type="button"
                    aria-label={`Watch ${current.name}'s video testimonial`}
                    onClick={startPlayback}
                    className="group/video relative block h-full w-full cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    <img
                      key={current.id}
                      src={current.photo}
                      alt={`${current.name} video testimonial`}
                      loading="eager"
                      decoding="async"
                      className="value-in h-full w-full object-cover object-top transition-transform duration-500 ease-out group-hover/video:scale-[1.03]"
                    />
                    <div
                      aria-hidden
                      className="pointer-events-none absolute inset-0 bg-ink/30 transition-colors duration-200 group-hover/video:bg-ink/40"
                    />
                    <span className="absolute inset-0 flex flex-col items-center justify-center px-4 pt-16 text-center">
                      <span className="flex size-16 items-center justify-center rounded-full bg-primary text-primary-foreground transition-transform duration-200 group-hover/video:scale-105">
                        <Play strokeWidth={1.5} className="size-6 fill-current translate-x-0.5" aria-hidden />
                      </span>
                      <span className="mt-3 rounded-full border border-white/25 bg-ink/80 px-4 py-1.5 text-sm font-semibold text-white backdrop-blur-md">
                        Watch Testimonials
                      </span>
                    </span>
                  </button>
                ) : (
                  <div className="relative h-full w-full">
                    <img
                      key={current.id}
                      src={current.photo}
                      alt={`${current.name} portrait`}
                      loading="eager"
                      decoding="async"
                      className="value-in h-full w-full object-cover object-top"
                    />
                    <div
                      aria-hidden
                      className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-ink/45 to-transparent"
                    />
                  </div>
                )}
              </div>

              {/* Right Content Panel: Craft to Career lockup, full learner quote, author & controls */}
              <div className="flex flex-col justify-between rounded-[20px] border border-ink-foreground/10 bg-ink-soft p-6 sm:rounded-2xl sm:p-8 lg:p-12">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <img src={logo} alt="Craft to Career" className="h-8 w-auto" />
                    <span className="rounded-full border border-ink-foreground/15 bg-ink/60 px-3 py-1 text-xs font-semibold leading-[1.4] text-ink-foreground/85">
                      {current.program}
                    </span>
                  </div>

                  <blockquote
                    key={current.id}
                    className="value-in mt-8 max-w-[60ch] text-lg font-normal leading-[1.5] text-ink-foreground/95 sm:mt-10 sm:text-xl lg:text-[22px]"
                  >
                    &ldquo;{current.quote}&rdquo;
                  </blockquote>
                </div>

                <div className="mt-8 sm:mt-10">
                  <div className="border-t border-ink-foreground/15 pt-6">
                    <p className="text-base font-semibold leading-[1.4] text-ink-foreground">
                      {current.name}
                    </p>
                    <p className="mt-1 text-sm font-normal leading-[1.4] text-ink-foreground/70">
                      {current.role}
                    </p>
                  </div>

                  <div className="mt-6 flex items-center justify-between gap-4">
                    <div className="flex items-center" role="group" aria-label="Choose learner testimonial">
                      {testimonials.map((item, idx) => {
                        const isActive = idx === activeIndex;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            aria-label={`View testimonial from ${item.name}`}
                            aria-pressed={isActive}
                            onClick={() => setActiveIndex(idx)}
                            className="group/dot flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center focus-visible:outline-2 focus-visible:outline-primary"
                          >
                            <span
                              className={`block rounded-full transition-all duration-200 ${
                                isActive
                                  ? "size-2.5 bg-primary ring-2 ring-primary/40 ring-offset-2 ring-offset-ink-soft"
                                  : "size-2 bg-ink-foreground/30 group-hover/dot:bg-ink-foreground/65"
                              }`}
                            />
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        aria-label="Previous testimonial"
                        onClick={goPrev}
                        className="flex h-11 min-w-[52px] cursor-pointer items-center justify-center rounded-full border border-ink-foreground/20 text-ink-foreground transition-colors hover:border-primary hover:bg-primary hover:text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                      >
                        <ArrowLeft strokeWidth={1.5} className="size-4" aria-hidden />
                      </button>
                      <button
                        type="button"
                        aria-label="Next testimonial"
                        onClick={goNext}
                        className="flex h-11 min-w-[52px] cursor-pointer items-center justify-center rounded-full border border-ink-foreground/20 text-ink-foreground transition-colors hover:border-primary hover:bg-primary hover:text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                      >
                        <ArrowRight strokeWidth={1.5} className="size-4" aria-hidden />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </Reveal>

        <VideoStoryModal watching={watchingModal} onClose={() => setWatchingModal(null)} />
      </div>
    </section>
  );
}
