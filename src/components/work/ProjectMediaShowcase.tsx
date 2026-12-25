"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import {
  ArrowUpRight,
  CaretLeft,
  CaretRight,
  MagnifyingGlassPlus,
  Play,
  X,
} from "@phosphor-icons/react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import type { ProjectScreenshot, ProjectVideo } from "@/data/projects";
import {
  BlurCrossfade,
  ClipSegmentedTabs,
  EASE_OUT_EXPO,
  type SegmentedTabOption,
} from "@/components/ui/MotionPrimitives";

interface ProjectMediaShowcaseProps {
  projectTitle: string;
  screenshots?: ProjectScreenshot[];
  videos?: ProjectVideo[];
}

export function ProjectMediaShowcase({
  projectTitle,
  screenshots = [],
  videos = [],
}: ProjectMediaShowcaseProps) {
  const prefersReduced = useReducedMotion();
  const [activeVideoId, setActiveVideoId] = useState<string>(
    videos[0]?.id ?? ""
  );
  const [playingVideoId, setPlayingVideoId] = useState<string | null>(null);
  const [startSeconds, setStartSeconds] = useState<number>(0);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const activeVideo =
    videos.find((v) => v.id === activeVideoId) ?? videos[0] ?? null;

  const videoTabOptions: ReadonlyArray<SegmentedTabOption<string>> = videos.map(
    (v) => ({
      value: v.id,
      label: v.label,
    })
  );

  const allPortraitScreenshots =
    screenshots.length > 0 &&
    screenshots.every((shot) => shot.aspect === "portrait");

  const portraitGridClass =
    screenshots.length === 2
      ? "mx-auto grid max-w-3xl gap-7 sm:grid-cols-2"
      : "grid gap-6 sm:grid-cols-2 lg:grid-cols-3";

  const closeLightbox = useCallback(() => {
    setLightboxIndex(null);
  }, []);

  const showPrev = useCallback(() => {
    setLightboxIndex((prev) => {
      if (prev === null || screenshots.length === 0) return null;
      return (prev - 1 + screenshots.length) % screenshots.length;
    });
  }, [screenshots.length]);

  const showNext = useCallback(() => {
    setLightboxIndex((prev) => {
      if (prev === null || screenshots.length === 0) return null;
      return (prev + 1) % screenshots.length;
    });
  }, [screenshots.length]);

  useEffect(() => {
    if (lightboxIndex === null) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") closeLightbox();
      else if (e.key === "ArrowLeft") showPrev();
      else if (e.key === "ArrowRight") showNext();
    }

    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [lightboxIndex, closeLightbox, showPrev, showNext]);

  if (screenshots.length === 0 && videos.length === 0) {
    return null;
  }

  function handleSelectVideoTab(nextId: string) {
    setActiveVideoId(nextId);
    setPlayingVideoId(null);
    setStartSeconds(0);
  }

  function handlePlayVideo(videoId: string, startAt = 0) {
    setActiveVideoId(videoId);
    setStartSeconds(startAt);
    setPlayingVideoId(videoId);
  }

  const activeShot =
    lightboxIndex !== null ? screenshots[lightboxIndex] ?? null : null;

  return (
    <div className="my-12 space-y-12">
      {/* LIVE DEMO WALKTHROUGH (Privacy-Enhanced youtube-nocookie.com Facade) */}
      {activeVideo && (
        <section aria-label="Live Demo Walkthrough">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold tracking-[-0.01em] text-[var(--ink-primary)]">
                Live Demo Walkthrough
              </h2>
              <p className="mt-1 font-mono text-[11px] text-[var(--ink-muted)]">
                Privacy-enhanced click-to-play embed (youtube-nocookie.com)
              </p>
            </div>

            {videos.length > 1 && (
              <ClipSegmentedTabs
                options={videoTabOptions}
                value={activeVideo.id}
                onChange={handleSelectVideoTab}
                ariaLabel={`Select ${projectTitle} demo video`}
                size="sm"
                variant="surface"
              />
            )}
          </div>

          <BlurCrossfade contentKey={activeVideo.id}>
            {activeVideo.aspect === "portrait" ? (
              <div className="surface-elevated overflow-hidden rounded-[var(--radius-lg)] p-6 sm:p-8">
                <div className="grid items-center gap-8 lg:grid-cols-12 lg:gap-10">
                  {/* Left: Sleek 9:16 Vertical Phone Facade / Player */}
                  <div className="mx-auto w-full max-w-[290px] lg:col-span-5">
                    <div className="rounded-[2.1rem] bg-[#12161E] p-2.5 shadow-[0_18px_40px_-14px_rgba(15,20,30,0.34)] ring-1 ring-inset ring-white/10">
                      <div className="mx-auto mb-2 h-1.5 w-14 rounded-full bg-white/15" />
                      <div className="relative aspect-[9/16] w-full overflow-hidden rounded-[1.5rem] bg-[#0B0E14]">
                        {playingVideoId === activeVideo.id ? (
                          <iframe
                            key={`${activeVideo.id}-${startSeconds}`}
                            src={`https://www.youtube-nocookie.com/embed/${activeVideo.youtubeId}?autoplay=1&rel=0&modestbranding=1${startSeconds > 0 ? `&start=${startSeconds}` : ""}`}
                            title={activeVideo.title}
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                            allowFullScreen
                            className="absolute inset-0 h-full w-full border-0"
                          />
                        ) : (
                          <button
                            type="button"
                            onClick={() => handlePlayVideo(activeVideo.id, 0)}
                            aria-label={`Play ${activeVideo.title}`}
                            className="group relative block h-full w-full cursor-pointer text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                          >
                            <Image
                              src={activeVideo.posterSrc}
                              alt={`${activeVideo.title} poster frame`}
                              width={activeVideo.posterWidth}
                              height={activeVideo.posterHeight}
                              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-[#0B0E14]/75 via-[#0B0E14]/15 to-transparent transition-opacity duration-200 group-hover:via-[#0B0E14]/25" />
                            <span className="absolute top-1/2 left-1/2 flex h-14 w-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white/95 text-[var(--ink-primary)] shadow-[0_8px_24px_rgba(0,0,0,0.35)] transition-transform duration-200 group-hover:scale-105">
                              <Play
                                size={22}
                                weight="fill"
                                className="translate-x-0.5"
                                aria-hidden="true"
                              />
                            </span>
                            <span className="absolute right-3.5 bottom-3.5 left-3.5 flex items-center justify-between gap-2 font-mono text-[10px] font-medium text-white/90">
                              <span className="rounded bg-black/55 px-2 py-0.5 backdrop-blur-xs">
                                9:16 SHORT
                              </span>
                              <span className="rounded bg-black/55 px-2 py-0.5 backdrop-blur-xs">
                                TAP TO PLAY
                              </span>
                            </span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Right: Structured Vertical Demo Highlights */}
                  <div className="min-w-0 lg:col-span-7">
                    <span className="inline-flex items-center rounded-[var(--radius-xs)] bg-[var(--accent-soft)] px-2.5 py-0.5 font-mono text-[11px] font-medium text-[var(--accent-deep)]">
                      {activeVideo.label}
                    </span>
                    <h3 className="mt-3 text-xl font-semibold leading-snug tracking-[-0.02em] text-[var(--ink-primary)]">
                      {activeVideo.title}
                    </h3>
                    <p className="mt-2.5 text-sm leading-[1.65] text-[var(--ink-secondary)]">
                      {activeVideo.description}
                    </p>

                    {activeVideo.highlights &&
                      activeVideo.highlights.length > 0 && (
                        <ul className="mt-6 grid gap-3.5 sm:grid-cols-2">
                          {activeVideo.highlights.map((item, idx) => (
                            <li
                              key={item.title}
                              className="rounded-[var(--radius-sm)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5"
                            >
                              <div className="font-mono text-[10px] font-semibold tabular-nums text-[var(--accent-deep)]">
                                0{idx + 1} · {item.title.toUpperCase()}
                              </div>
                              <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
                                {item.detail}
                              </p>
                            </li>
                          ))}
                        </ul>
                      )}

                    <div className="mt-6 flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={() => handlePlayVideo(activeVideo.id, 0)}
                        className="btn-press inline-flex items-center gap-2 rounded-[var(--radius-sm)] bg-[var(--bg-inverse)] px-4 py-2 text-xs font-medium text-[var(--ink-inverse)] hover:bg-[var(--bg-inverse-hover)]"
                      >
                        <Play size={13} weight="fill" aria-hidden="true" />
                        <span>
                          {playingVideoId === activeVideo.id
                            ? "Playing Demo"
                            : "Watch Inline"}
                        </span>
                      </button>

                      <a
                        href={`https://youtube.com/shorts/${activeVideo.youtubeId}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2 font-mono text-xs text-[var(--ink-secondary)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--accent-deep)]"
                      >
                        <span>Open on YouTube</span>
                        <ArrowUpRight
                          size={13}
                          weight="bold"
                          className="hover-nudge-ne shrink-0"
                          aria-hidden="true"
                        />
                      </a>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="surface-elevated overflow-hidden rounded-[var(--radius-lg)]">
                <div className="relative aspect-video w-full overflow-hidden bg-[#0D1117]">
                  {playingVideoId === activeVideo.id ? (
                    <iframe
                      key={`${activeVideo.id}-${startSeconds}`}
                      src={`https://www.youtube-nocookie.com/embed/${activeVideo.youtubeId}?autoplay=1&rel=0&modestbranding=1${startSeconds > 0 ? `&start=${startSeconds}` : ""}`}
                      title={activeVideo.title}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                      className="absolute inset-0 h-full w-full border-0"
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => handlePlayVideo(activeVideo.id, 0)}
                      aria-label={`Play ${activeVideo.title}`}
                      className="group relative block h-full w-full cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                    >
                      <Image
                        src={activeVideo.posterSrc}
                        alt={`${activeVideo.title} preview thumbnail`}
                        width={activeVideo.posterWidth}
                        height={activeVideo.posterHeight}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.015]"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#0D1117]/75 via-[#0D1117]/20 to-transparent transition-opacity duration-200 group-hover:via-[#0D1117]/30" />
                      <span className="absolute top-1/2 left-1/2 flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white/95 text-[var(--ink-primary)] shadow-[0_10px_30px_rgba(0,0,0,0.4)] transition-transform duration-200 group-hover:scale-105 sm:h-18 sm:w-18">
                        <Play
                          size={26}
                          weight="fill"
                          className="translate-x-0.5"
                          aria-hidden="true"
                        />
                      </span>
                      <div className="absolute right-4 bottom-4 left-4 flex flex-wrap items-end justify-between gap-2 text-left text-white">
                        <div>
                          <span className="inline-flex items-center gap-1.5 rounded bg-black/55 px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-[0.06em] text-white/90 backdrop-blur-xs">
                            {activeVideo.label}
                            {activeVideo.duration
                              ? ` · ${activeVideo.duration}`
                              : ""}
                          </span>
                          <p className="mt-1.5 text-sm font-medium drop-shadow sm:text-base">
                            {activeVideo.title}
                          </p>
                        </div>
                        <span className="hidden rounded bg-white/15 px-2.5 py-1 font-mono text-[11px] text-white backdrop-blur-xs sm:inline-flex">
                          Click to load YouTube player
                        </span>
                      </div>
                    </button>
                  )}
                </div>

                {/* Metadata Footer + Optional Clickable Chapters */}
                <div className="border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <p className="max-w-[68ch] text-sm leading-relaxed text-[var(--ink-secondary)]">
                      {activeVideo.description}
                    </p>
                    <a
                      href={`https://youtu.be/${activeVideo.youtubeId}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group inline-flex shrink-0 items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-1.5 font-mono text-[11px] font-medium text-[var(--ink-secondary)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--accent-deep)]"
                    >
                      <span>Open on YouTube</span>
                      <ArrowUpRight
                        size={12}
                        weight="bold"
                        className="hover-nudge-ne shrink-0"
                        aria-hidden="true"
                      />
                    </a>
                  </div>

                  {activeVideo.chapters && activeVideo.chapters.length > 0 && (
                    <div className="mt-5 border-t border-[var(--border-hairline)] pt-4">
                      <p className="mb-2.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--ink-muted)]">
                        Jump to Chapter
                      </p>
                      <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-4">
                        {activeVideo.chapters.map((chapter) => {
                          const isCurrent =
                            playingVideoId === activeVideo.id &&
                            startSeconds === chapter.seconds;
                          return (
                            <button
                              key={chapter.time}
                              type="button"
                              onClick={() =>
                                handlePlayVideo(activeVideo.id, chapter.seconds)
                              }
                              className={`btn-press flex items-baseline gap-2 rounded-[var(--radius-xs)] border px-2.5 py-2 text-left text-xs transition-colors ${
                                isCurrent
                                  ? "border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-deep)]"
                                  : "border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)] hover:border-[var(--accent-border)] hover:text-[var(--ink-primary)]"
                              }`}
                            >
                              <span className="shrink-0 font-mono text-[10px] font-semibold tabular-nums text-[var(--accent-deep)]">
                                {chapter.time}
                              </span>
                              <span className="truncate">{chapter.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </BlurCrossfade>
        </section>
      )}

      {/* PRODUCT SCREENSHOTS GALLERY WITH LIGHTBOX */}
      {screenshots.length > 0 && (
        <section aria-label="Captured Product Screenshots">
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-sm font-semibold tracking-[-0.01em] text-[var(--ink-primary)]">
              Captured Product Screenshots
            </h2>
            <span className="font-mono text-[11px] tabular-nums text-[var(--ink-muted)]">
              {screenshots.length}{" "}
              {screenshots.length === 1 ? "capture" : "captures"} · Click any
              screen to zoom
            </span>
          </div>

          {allPortraitScreenshots ? (
            <div className={portraitGridClass}>
              {screenshots.map((shot, idx) => {
                const isCardFrame = shot.frame === "card";
                return (
                  <figure
                    key={shot.src}
                    className="surface-elevated card-hover flex h-full flex-col rounded-[var(--radius-md)] p-5"
                  >
                    <div className="flex flex-1 items-center justify-center">
                      <button
                        type="button"
                        onClick={() => setLightboxIndex(idx)}
                        aria-label={`Zoom screenshot: ${shot.title}`}
                        className={`group mx-auto block w-full cursor-zoom-in focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 ${
                          isCardFrame ? "max-w-[300px]" : "max-w-[260px]"
                        }`}
                      >
                        {isCardFrame ? (
                          <div className="rounded-[1.25rem] bg-[#0B0E14] p-2 shadow-[0_14px_34px_-14px_rgba(15,20,30,0.3)] ring-1 ring-inset ring-white/10">
                            <div className="relative overflow-hidden rounded-[0.9rem] bg-[#0B0E14]">
                              <Image
                                src={shot.src}
                                alt={shot.alt}
                                width={shot.width}
                                height={shot.height}
                                className="block h-auto w-full object-cover transition-transform duration-300 group-hover:scale-[1.015]"
                              />
                              <span className="pointer-events-none absolute right-2.5 bottom-2.5 inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/60 text-white opacity-0 backdrop-blur-xs transition-opacity duration-150 group-hover:opacity-100">
                                <MagnifyingGlassPlus size={15} weight="bold" aria-hidden="true" />
                              </span>
                            </div>
                          </div>
                        ) : (
                          <div className="rounded-[2rem] bg-[#141821] p-2.5 shadow-[0_14px_34px_-14px_rgba(15,20,30,0.3)] ring-1 ring-inset ring-white/10">
                            <div className="mx-auto mb-2 h-1 w-12 rounded-full bg-white/15" />
                            <div className="relative overflow-hidden rounded-[1.45rem] bg-[#0B0E14]">
                              <Image
                                src={shot.src}
                                alt={shot.alt}
                                width={shot.width}
                                height={shot.height}
                                className="block h-auto w-full object-cover transition-transform duration-300 group-hover:scale-[1.015]"
                              />
                              <span className="pointer-events-none absolute right-2.5 bottom-2.5 inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/60 text-white opacity-0 backdrop-blur-xs transition-opacity duration-150 group-hover:opacity-100">
                                <MagnifyingGlassPlus size={15} weight="bold" aria-hidden="true" />
                              </span>
                            </div>
                          </div>
                        )}
                      </button>
                    </div>

                    <figcaption className="mt-5 border-t border-[var(--border-hairline)] pt-4">
                      <div className="font-mono text-[10px] font-semibold tabular-nums text-[var(--accent-deep)]">
                        FIG 0{idx + 1} ·{" "}
                        {isCardFrame ? "RECEIPT EXPORT" : "ANDROID DEVICE"}
                      </div>
                      <h3 className="mt-1 text-sm font-semibold text-[var(--ink-primary)]">
                        {shot.title}
                      </h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
                        {shot.caption}
                      </p>
                    </figcaption>
                  </figure>
                );
              })}
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2">
              {screenshots.map((shot, idx) => (
                <figure
                  key={shot.src}
                  className={`surface-elevated card-hover flex h-full flex-col overflow-hidden rounded-[var(--radius-md)] ${
                    screenshots.length % 2 === 1 && idx === 0
                      ? "sm:col-span-2"
                      : ""
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setLightboxIndex(idx)}
                    aria-label={`Zoom screenshot: ${shot.title}`}
                    className="group relative block w-full cursor-zoom-in overflow-hidden border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--accent)]"
                  >
                    <Image
                      src={shot.src}
                      alt={shot.alt}
                      width={shot.width}
                      height={shot.height}
                      sizes={
                        screenshots.length % 2 === 1 && idx === 0
                          ? "(min-width: 1024px) 960px, 100vw"
                          : "(min-width: 640px) 480px, 100vw"
                      }
                      className="block h-auto w-full object-cover transition-transform duration-300 group-hover:scale-[1.012]"
                    />
                    <span className="pointer-events-none absolute right-3 bottom-3 inline-flex items-center gap-1.5 rounded-[var(--radius-xs)] bg-[var(--bg-inverse)]/85 px-2.5 py-1 font-mono text-[10px] font-medium text-[var(--ink-inverse)] opacity-0 backdrop-blur-xs transition-opacity duration-150 group-hover:opacity-100">
                      <MagnifyingGlassPlus size={13} weight="bold" aria-hidden="true" />
                      Zoom
                    </span>
                  </button>

                  <figcaption className="p-4 sm:p-5">
                    <div className="font-mono text-[10px] font-semibold tabular-nums text-[var(--accent-deep)]">
                      FIG 0{idx + 1}
                    </div>
                    <h3 className="mt-1 text-sm font-semibold text-[var(--ink-primary)]">
                      {shot.title}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
                      {shot.caption}
                    </p>
                  </figcaption>
                </figure>
              ))}
            </div>
          )}
        </section>
      )}

      {/* ACCESSIBLE LIGHTBOX MODAL */}
      <AnimatePresence>
        {activeShot && lightboxIndex !== null && (
          <motion.div
            key="lightbox-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label={`${projectTitle} screenshot viewer`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReduced ? 0 : 0.16, ease: EASE_OUT_EXPO }}
            onClick={closeLightbox}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B0F17]/88 p-4 backdrop-blur-sm sm:p-6"
          >
            <motion.div
              key={activeShot.src}
              initial={
                prefersReduced
                  ? { opacity: 0 }
                  : { opacity: 0, transform: "scale(0.97)" }
              }
              animate={
                prefersReduced
                  ? { opacity: 1 }
                  : { opacity: 1, transform: "scale(1)" }
              }
              exit={
                prefersReduced
                  ? { opacity: 0 }
                  : { opacity: 0, transform: "scale(0.97)" }
              }
              transition={{ duration: prefersReduced ? 0 : 0.2, ease: EASE_OUT_EXPO }}
              onClick={(e) => e.stopPropagation()}
              className="relative flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-[var(--radius-lg)] bg-[#111722] shadow-[0_24px_64px_rgba(0,0,0,0.55)] ring-1 ring-white/10"
            >
              {/* Top Toolbar */}
              <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3 sm:px-5">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="shrink-0 font-mono text-[11px] font-semibold tabular-nums text-white/60">
                    {String(lightboxIndex + 1).padStart(2, "0")} /{" "}
                    {String(screenshots.length).padStart(2, "0")}
                  </span>
                  <span className="truncate text-sm font-medium text-white">
                    {activeShot.title}
                  </span>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  {screenshots.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={showPrev}
                        aria-label="Previous screenshot"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-xs)] text-white/75 transition-colors hover:bg-white/10 hover:text-white"
                      >
                        <CaretLeft size={16} weight="bold" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={showNext}
                        aria-label="Next screenshot"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-xs)] text-white/75 transition-colors hover:bg-white/10 hover:text-white"
                      >
                        <CaretRight size={16} weight="bold" aria-hidden="true" />
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={closeLightbox}
                    aria-label="Close screenshot viewer"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-xs)] text-white/75 transition-colors hover:bg-white/10 hover:text-white"
                  >
                    <X size={16} weight="bold" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Image Stage */}
              <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto bg-[#070A10] p-4 sm:p-6">
                <Image
                  src={activeShot.src}
                  alt={activeShot.alt}
                  width={activeShot.width}
                  height={activeShot.height}
                  className={
                    activeShot.aspect === "portrait"
                      ? "max-h-[68vh] w-auto rounded-[1.2rem] object-contain ring-1 ring-white/10"
                      : "max-h-[68vh] w-auto max-w-full rounded-[var(--radius-xs)] object-contain"
                  }
                />
              </div>

              {/* Caption Bar */}
              <div className="border-t border-white/10 px-4 py-3 sm:px-5">
                <p className="text-xs leading-relaxed text-white/80 sm:text-[13px]">
                  {activeShot.caption}
                </p>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
