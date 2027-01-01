import { useEffect, useRef, useState, type CSSProperties, type MouseEvent } from "react";
import { Pause, Play, Quote, Video, Volume2, VolumeX } from "lucide-react";
import logoDark from "@/assets/logo-dark.svg";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { testimonials, videoTestimonials, type VideoTestimonial } from "@/data/course";
import { Reveal, Pill } from "./Reveal";

const BASE_X = [-335, -172, 0, 172, 335] as const;
const BASE_Y = [60, 22, 0, 22, 60] as const;
const BASE_ROT = [-14, -7, 0, 7, 14] as const;
const BASE_SCALE = [0.94, 0.97, 1, 0.97, 0.94] as const;
const BASE_Z = ["z-10", "z-20", "z-30", "z-20", "z-10"] as const;

function cardPose(idx: number, hoveredIdx: number | null) {
  let x = BASE_X[idx] ?? 0;
  let y = BASE_Y[idx] ?? 0;
  let rot = BASE_ROT[idx] ?? 0;
  let scale: number = BASE_SCALE[idx] ?? 1;
  let zClass: string = BASE_Z[idx] ?? "z-20";

  if (hoveredIdx !== null) {
    if (idx === hoveredIdx) {
      y -= 28;
      rot = rot * 0.25;
      scale = 1.07;
      zClass = "z-50";
    } else {
      const dir = idx < hoveredIdx ? -1 : 1;
      const dist = Math.abs(idx - hoveredIdx);
      const push = dist === 1 ? 26 : 14;
      x += dir * push;
      y += 4;
      rot += dir * (dist === 1 ? 2.5 : 1);
    }
  }

  return {
    zClass,
    style: {
      "--fan-x": `${x}px`,
      "--fan-y": `${y}px`,
      "--fan-rot": `${rot}deg`,
      "--fan-scale": String(scale),
    } as CSSProperties,
  };
}

function formatSec(s: number): string {
  if (!Number.isFinite(s) || s < 0) return "0:00";
  const mins = Math.floor(s / 60);
  const secs = Math.floor(s % 60);
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

function StoryFanCard({ item, slotIndex, hoveredIndex, onHover, onSelect }: {
  item: VideoTestimonial;
  slotIndex: number;
  hoveredIndex: number | null;
  onHover: (idx: number | null) => void;
  onSelect: (item: VideoTestimonial) => void;
}) {
  const isHovered = hoveredIndex === slotIndex;
  const pose = cardPose(slotIndex, hoveredIndex);

  const content = (
    <>
      {item.photo ? (
        <>
          <img
            src={item.photo}
            alt={`${item.name} video story`}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover object-top transition-transform duration-700 ease-out group-hover:scale-[1.03]"
          />
          {item.hasVideo && (
            <span
              aria-hidden
              className="absolute right-4 top-4 flex size-11 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lift transition-transform duration-300 ease-out group-hover:scale-110"
            >
              <Play strokeWidth={1.75} className="size-4 fill-current translate-x-0.5" />
            </span>
          )}
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/90 via-ink/50 to-transparent px-4 pb-4 pt-16 sm:px-5 sm:pb-5">
            <p className="flex items-center gap-1.5 truncate text-base font-semibold text-ink-foreground">
              <span>{item.name}</span>
              {item.hasVideo && <span className="size-2 shrink-0 rounded-full bg-primary" aria-hidden />}
            </p>
            <p className="mt-0.5 truncate text-xs text-ink-foreground/80">{item.role}</p>
          </div>
        </>
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center bg-ink-soft px-5 text-center">
          <span className="flex size-12 items-center justify-center rounded-full border border-ink-foreground/15 bg-ink text-primary">
            <Video strokeWidth={1.5} className="size-5" aria-hidden />
          </span>
          <span className="mt-4 text-3xl font-semibold tracking-tight text-ink-foreground/35">
            {item.initials}
          </span>
          <span className="mt-3 rounded-full border border-ink-foreground/15 px-3.5 py-1 text-xs font-medium text-ink-foreground/70">
            Upcoming Story
          </span>
        </div>
      )}
    </>
  );

  const surfaceClass = `relative block h-full w-full overflow-hidden rounded-[26px] border text-left transition-[box-shadow,border-color] duration-500 ${
    isHovered
      ? "border-primary/60 shadow-lift"
      : slotIndex === 2
        ? "border-card shadow-lift"
        : "border-border/80 shadow-soft"
  }`;

  return (
    <div
      data-video-card={item.id}
      data-slot={slotIndex - 2}
      data-hovered={isHovered ? "true" : "false"}
      style={pose.style}
      onMouseEnter={() => onHover(slotIndex)}
      onMouseLeave={() => onHover(null)}
      className={`video-fan-card group absolute w-[168px] aspect-[3/4.4] min-[440px]:w-[196px] sm:w-[240px] md:w-[265px] lg:w-[290px] xl:w-[300px] ${pose.zClass}`}
    >
      {item.hasVideo ? (
        <button
          type="button"
          aria-label={`Watch ${item.name}'s video story`}
          onFocus={() => onHover(slotIndex)}
          onBlur={() => onHover(null)}
          onClick={() => onSelect(item)}
          className={`${surfaceClass} cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary`}
        >
          {content}
        </button>
      ) : (
        <div
          tabIndex={0}
          aria-label={`${item.name}: ${item.role}`}
          onFocus={() => onHover(slotIndex)}
          onBlur={() => onHover(null)}
          className={`${surfaceClass} focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary`}
        >
          {content}
        </div>
      )}
    </div>
  );
}

function VideoStoryModal({ watching, onClose }: { watching: VideoTestimonial | null; onClose: () => void }) {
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
      <DialogContent className="w-[calc(100%-2rem)] max-w-[390px] overflow-hidden rounded-[28px] border border-white/15 bg-ink p-0 shadow-lift sm:rounded-[28px] [&>button]:right-4 [&>button]:top-4 [&>button]:z-30 [&>button]:grid [&>button]:size-10 [&>button]:place-items-center [&>button]:rounded-full [&>button]:border [&>button]:border-white/25 [&>button]:bg-black/55 [&>button]:text-white [&>button]:opacity-100 [&>button]:backdrop-blur-md [&>button]:transition-colors [&>button]:hover:bg-black/80">
        {watching && (
          <div className="relative aspect-[9/16] max-h-[85vh] w-full overflow-hidden bg-black">
            <DialogTitle className="sr-only">{watching.name} · Cohort Story</DialogTitle>
            <DialogDescription className="sr-only">{watching.role}</DialogDescription>

            {/* Full-bleed video or fallback poster */}
            {watching.videoUrl ? (
              <video
                ref={videoRef}
                src={watching.videoUrl}
                poster={watching.photo}
                autoPlay
                playsInline
                preload="metadata"
                onClick={togglePlay}
                onPlay={() => setPlaying(true)}
                onPause={() => setPlaying(false)}
                onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
                onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
                className="h-full w-full cursor-pointer object-cover"
              />
            ) : (
              <div className="relative h-full w-full bg-ink-soft">
                {watching.photo && (
                  <img
                    src={watching.photo}
                    alt={watching.name}
                    className="h-full w-full object-cover object-top opacity-45"
                  />
                )}
                <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center">
                  <span className="flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lift">
                    <Play strokeWidth={1.75} className="size-6 fill-current translate-x-0.5" aria-hidden />
                  </span>
                  <p className="mt-4 text-base font-semibold text-white">
                    {watching.name}&apos;s video story slot is ready
                  </p>
                  <p className="mt-1 text-xs text-white/75">
                    Add the video file URL in course data to enable instant playback.
                  </p>
                </div>
              </div>
            )}

            {/* Top subtle scrim + Top-left Craft to Career black & white logo (16px/16px inset) */}
            <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-black/55 to-transparent" aria-hidden />
            <div className="pointer-events-none absolute left-4 top-4 z-20 rounded-xl border border-white/70 bg-white/92 px-2.5 py-1.5 backdrop-blur-md">
              <img src={logoDark} alt="Craft to Career" className="h-6 w-auto" />
            </div>

            {/* Center subtle play indicator only when video is paused */}
            {watching.videoUrl && !playing && (
              <button
                type="button"
                aria-label="Resume video"
                onClick={togglePlay}
                className="absolute left-1/2 top-1/2 z-20 flex size-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lift transition-transform hover:scale-105"
              >
                <Play strokeWidth={1.75} className="size-7 fill-current translate-x-0.5" aria-hidden />
              </button>
            )}

            {/* Bottom smooth black gradient shade + 16px/16px padded learner info & minimal player bar */}
            <div className="absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/95 via-black/65 to-transparent p-4 pt-24">
              <p className="text-lg font-semibold leading-tight text-white">{watching.name}</p>
              <p className="mt-1 text-xs text-white/80">{watching.role}</p>

              {watching.videoUrl && (
                <div className="mt-3 flex items-center gap-2.5">
                  <button
                    type="button"
                    aria-label={playing ? "Pause video" : "Play video"}
                    onClick={togglePlay}
                    className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-sm transition-colors hover:bg-white/25"
                  >
                    {playing ? (
                      <Pause strokeWidth={1.75} className="size-4" aria-hidden />
                    ) : (
                      <Play strokeWidth={1.75} className="size-4 fill-current translate-x-0.5" aria-hidden />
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
                    className="relative flex h-6 flex-1 cursor-pointer items-center"
                  >
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/25">
                      <div
                        className="h-full rounded-full bg-primary transition-[width] duration-150"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                  </div>

                  <span className="shrink-0 text-[11px] font-medium tabular-nums text-white/80">
                    {formatSec(time)} / {formatSec(duration)}
                  </span>

                  <button
                    type="button"
                    aria-label={muted ? "Unmute video" : "Mute video"}
                    onClick={toggleMute}
                    className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-sm transition-colors hover:bg-white/25"
                  >
                    {muted ? (
                      <VolumeX strokeWidth={1.75} className="size-4" aria-hidden />
                    ) : (
                      <Volume2 strokeWidth={1.75} className="size-4" aria-hidden />
                    )}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function VideoTestimonialsFan() {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [watching, setWatching] = useState<VideoTestimonial | null>(null);

  return (
    <div className="mt-10 sm:mt-14">
      <div
        aria-label="Learner video stories"
        className="relative mx-auto flex h-[320px] max-w-6xl items-center justify-center py-6 min-[440px]:h-[360px] sm:h-[430px] md:h-[480px] lg:h-[540px]"
      >
        {videoTestimonials.map((item, idx) => (
          <StoryFanCard
            key={item.id}
            item={item}
            slotIndex={idx}
            hoveredIndex={hoveredIdx}
            onHover={setHoveredIdx}
            onSelect={setWatching}
          />
        ))}
      </div>

      <VideoStoryModal watching={watching} onClose={() => setWatching(null)} />
    </div>
  );
}

export function Testimonials() {
  return (
    <section id="testimonials" aria-labelledby="stories-title" className="overflow-x-clip pb-20 md:pb-28">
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

        {/* First: Tall 5-Card Curved Fan (Hover-Pop, Zero Arrows) */}
        <Reveal delay={60}>
          <VideoTestimonialsFan />
        </Reveal>

        {/* Second: Written Cohort Testimonials Grid */}
        <div className="mt-16 grid gap-5 md:mt-20 md:grid-cols-3">
          {testimonials.map((t, k) => (
            <Reveal as="figure" key={t.name} delay={k * 90} className="flex flex-col rounded-2xl bg-card p-6">
              <Quote aria-hidden className="size-7 text-primary" />
              <blockquote className="mt-3 flex-1 text-[15px] leading-relaxed text-foreground/85">&ldquo;{t.quote}&rdquo;</blockquote>
              <figcaption className="mt-5 flex items-center gap-3 border-t border-border pt-4">
                <img
                  src={t.photo}
                  alt={t.name}
                  width={48}
                  height={48}
                  loading="lazy"
                  decoding="async"
                  className="size-12 shrink-0 rounded-full bg-secondary object-cover"
                />
                <span>
                  <span className="block font-semibold">{t.name}</span>
                  <span className="text-sm text-muted-foreground">{t.role}</span>
                </span>
              </figcaption>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
