import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { Play, Pause, Star, Quote, ArrowRight, Volume2, VolumeX, ChevronLeft, ChevronRight } from 'lucide-react';
import { testimonials, getActiveBlogArticles } from '../data/travelData';
import { useLanguage } from '../context/LanguageContext';
import { translations } from '../i18n/translations';
import { getLocalizedArticlesList } from '../i18n/localizedTravelData';

function BlogCarousel({ articles, currentTheme, onOpenJournal, t }) {
  const isEmerald = currentTheme === 'emerald';
  const isSapphire = currentTheme === 'sapphire';
  const trackRef = useRef(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(true);
  const [isHovering, setIsHovering] = useState(false);
  const [isArrowPaused, setIsArrowPaused] = useState(false);
  const dragState = useRef({ active: false, startX: 0, scrollLeft: 0, moved: false, pointerId: null });
  const arrowPauseTimerRef = useRef(null);

  const updateArrows = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    const canScroll = el.scrollWidth - el.clientWidth > 8;
    setCanPrev(canScroll);
    setCanNext(canScroll);
  }, []);

  const getCardStep = useCallback(() => {
    const el = trackRef.current;
    if (!el) return 300;
    const card = el.querySelector('[data-blog-card]');
    if (card) {
      const styles = window.getComputedStyle(el);
      const gap = parseFloat(styles.columnGap || styles.gap || '16') || 16;
      return card.getBoundingClientRect().width + gap;
    }
    return Math.min(300, el.clientWidth * 0.8);
  }, []);

  const getLoopPoint = useCallback(() => {
    const el = trackRef.current;
    if (!el) return 0;
    const anchor = el.querySelector('[data-loop-anchor]');
    return anchor ? anchor.offsetLeft : el.scrollWidth / 2;
  }, []);

  const scrollByCard = useCallback((direction) => {
    const el = trackRef.current;
    if (!el) return;

    setIsArrowPaused(true);
    if (arrowPauseTimerRef.current) window.clearTimeout(arrowPauseTimerRef.current);
    arrowPauseTimerRef.current = window.setTimeout(() => {
      setIsArrowPaused(false);
    }, 2800);

    const step = getCardStep() * direction;
    const loopPoint = getLoopPoint();
    let next = el.scrollLeft + step;
    if (loopPoint > 0) {
      if (next >= loopPoint) next -= loopPoint;
      if (next < 0) next += loopPoint;
    }
    el.scrollTo({ left: next, behavior: 'smooth' });
    window.setTimeout(updateArrows, 320);
  }, [getCardStep, getLoopPoint, updateArrows]);

  useEffect(() => {
    return () => {
      if (arrowPauseTimerRef.current) window.clearTimeout(arrowPauseTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    updateArrows();
    el.addEventListener('scroll', updateArrows, { passive: true });
    window.addEventListener('resize', updateArrows);
    return () => {
      el.removeEventListener('scroll', updateArrows);
      window.removeEventListener('resize', updateArrows);
    };
  }, [articles, updateArrows]);

  useEffect(() => {
    if (!articles.length || isHovering || isArrowPaused) return undefined;
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return undefined;
    }

    let rafId = 0;
    const speed = 0.55;

    const tick = () => {
      const el = trackRef.current;
      if (el && !dragState.current.active) {
        const maxScroll = el.scrollWidth - el.clientWidth;
        if (maxScroll > 8) {
          const loopPoint = getLoopPoint();
          el.scrollLeft += speed;
          if (loopPoint > 0 && el.scrollLeft >= loopPoint) {
            el.scrollLeft -= loopPoint;
          }
          updateArrows();
        }
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [articles, isHovering, isArrowPaused, updateArrows, getLoopPoint]);

  const isInteractiveTarget = (target) => {
    if (!(target instanceof Element)) return false;
    return Boolean(target.closest('button, a, input, textarea, select, [role="button"]'));
  };

  const onPointerDown = (e) => {
    const el = trackRef.current;
    if (!el || e.button === 2 || isInteractiveTarget(e.target)) return;
    dragState.current = {
      active: true,
      startX: e.clientX,
      scrollLeft: el.scrollLeft,
      moved: false,
      pointerId: e.pointerId
    };
  };

  const onPointerMove = (e) => {
    const el = trackRef.current;
    const drag = dragState.current;
    if (!el || !drag.active) return;

    const dx = e.clientX - drag.startX;
    if (!drag.moved && Math.abs(dx) < 10) return;

    if (!drag.moved) {
      drag.moved = true;
      try {
        el.setPointerCapture?.(e.pointerId);
      } catch {}
    }

    el.scrollLeft = drag.scrollLeft - dx;
  };

  const endDrag = () => {
    const el = trackRef.current;
    const drag = dragState.current;
    if (!drag.active) return;

    drag.active = false;
    if (el && drag.pointerId != null) {
      try {
        el.releasePointerCapture?.(drag.pointerId);
      } catch {}
    }

    if (drag.moved) {
      window.setTimeout(() => {
        drag.moved = false;
      }, 0);
    }
  };

  const onClickCapture = (e) => {
    if (dragState.current.moved) {
      e.preventDefault();
      e.stopPropagation();
      dragState.current.moved = false;
    }
  };

  if (!articles.length) return null;

  const arrowClass = `w-9 h-9 rounded-full flex items-center justify-center transition-all duration-300 shadow-md border backdrop-blur-md cursor-pointer ${
    isSapphire
      ? 'bg-[#0a142c]/90 border-amber-500/40 text-amber-200 hover:bg-amber-400 hover:text-stone-950'
      : isEmerald
        ? 'bg-[#0a241d]/90 border-emerald-700/50 text-emerald-200 hover:bg-emerald-400 hover:text-stone-950'
        : 'bg-white/95 border-stone-200 text-stone-800 hover:bg-stone-950 hover:text-white'
  }`;

  return (
    <div className="relative">
      <div className="hidden sm:flex absolute -top-[3.25rem] right-0 items-center gap-2 z-10">
        <button
          type="button"
          aria-label="Previous articles"
          disabled={!canPrev}
          onClick={() => scrollByCard(-1)}
          className={`${arrowClass} disabled:opacity-30 disabled:pointer-events-none`}
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <button
          type="button"
          aria-label="Next articles"
          disabled={!canNext}
          onClick={() => scrollByCard(1)}
          className={`${arrowClass} disabled:opacity-30 disabled:pointer-events-none`}
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      <div
        ref={trackRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onClickCapture={onClickCapture}
        className="flex gap-3.5 sm:gap-4 overflow-x-auto pb-3 select-none [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
        style={{ WebkitOverflowScrolling: 'touch' }}
      >
        {[0, 1].flatMap((copy) =>
          articles.map((article, index) => (
            <article
              key={`${article.id}-${copy}`}
              data-blog-card={copy === 0 ? '' : undefined}
              data-loop-anchor={copy === 1 && index === 0 ? '' : undefined}
              onMouseEnter={() => setIsHovering(true)}
              onMouseLeave={() => setIsHovering(false)}
              onFocusCapture={() => setIsHovering(true)}
              onBlurCapture={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget)) setIsHovering(false);
              }}
              onClick={() => onOpenJournal && onOpenJournal(article)}
              className={`group shrink-0 w-[min(78vw,250px)] sm:w-[270px] lg:w-[290px] rounded-2xl overflow-hidden border transition-all duration-500 cursor-pointer hover:shadow-xl hover:-translate-y-1.5 ${
                isSapphire
                  ? 'bg-[#0c1a38] border-amber-500/30 text-stone-100 hover:border-amber-400/60'
                  : isEmerald
                    ? 'bg-[#0d2b23] border-emerald-800/40 text-stone-100 hover:border-emerald-500/60'
                    : 'bg-white border-stone-200 text-stone-900 hover:border-stone-400'
              }`}
            >
              <div className="aspect-[16/10] overflow-hidden relative">
                <img
                  src={article.image}
                  alt={article.imageAlt || `${article.title} - Zentrevo Journal`}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110 pointer-events-none"
                  draggable={false}
                />
                <div className="absolute top-2.5 left-2.5 bg-black/60 backdrop-blur-md px-2.5 py-0.5 rounded-full text-[10px] font-semibold text-white uppercase">
                  {article.category}
                </div>
              </div>

              <div className="p-3.5 sm:p-4">
                <div className={`flex items-center justify-between text-[11px] mb-1.5 ${
                  isSapphire || isEmerald ? 'text-stone-300' : 'text-stone-500'
                }`}>
                  <span>{article.date}</span>
                  <span>{article.readTime}</span>
                </div>

                <h4 className="font-semibold text-[15px] sm:text-base mb-3 leading-snug line-clamp-2 group-hover:text-amber-400 transition-colors">
                  {article.title}
                </h4>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (onOpenJournal) onOpenJournal(article);
                  }}
                  className={`inline-flex items-center gap-1 text-[11px] font-semibold cursor-pointer ${
                    isSapphire ? 'text-amber-300' : isEmerald ? 'text-emerald-300' : 'text-stone-900'
                  }`}
                >
                  {t('videoStory.readJournalEntry', 'Read Journal Entry')}
                  <ArrowRight className="w-3 h-3 group-hover:translate-x-1 transition-transform" />
                </button>
              </div>
            </article>
          ))
        )}
      </div>
    </div>
  );
}

export default function VideoStorySection({ currentTheme, onOpenJournal }) {
  const { t, language } = useLanguage();
  const isEmerald = currentTheme === 'emerald';
  const isSapphire = currentTheme === 'sapphire';
  const isEditorial = currentTheme === 'editorial';

  const [articlesList, setArticlesList] = useState(getActiveBlogArticles);

  useEffect(() => {
    const handleSync = () => {
      setArticlesList(getActiveBlogArticles());
    };
    window.addEventListener('zentrevo_blogs_updated', handleSync);
    window.addEventListener('storage', handleSync);
    return () => {
      window.removeEventListener('zentrevo_blogs_updated', handleSync);
      window.removeEventListener('storage', handleSync);
    };
  }, []);

  const VIDEO_SLIDES = useMemo(
    () => [
      {
        id: 'zentrevo',
        src: '/videos/zentrevo-journeys.mp4',
        poster: '',
        label: 'Zentrevo Journeys'
      },
      {
        id: 'yosemite',
        src: '/videos/yosemite-valley.webm',
        poster: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=2000&q=80',
        label: 'Yosemite Valley'
      }
    ],
    []
  );

  const containerRef = useRef(null);
  const videoRef = useRef(null);
  const inViewRef = useRef(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [activeVideoIndex, setActiveVideoIndex] = useState(0);
  const [activeTestimonialIndex, setActiveTestimonialIndex] = useState(0);

  const activeSlide = VIDEO_SLIDES[activeVideoIndex] || VIDEO_SLIDES[0];

  const localizedTestimonials = (translations[language]?.videoStory?.testimonials) || testimonials;
  const activeReview = {
    ...testimonials[activeTestimonialIndex],
    ...(localizedTestimonials[activeTestimonialIndex] || {})
  };

  const localizedArticles = useMemo(
    () => getLocalizedArticlesList(articlesList, language),
    [articlesList, language]
  );

  const tryPlayActiveVideo = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = true;
    setIsMuted(true);
    const playPromise = video.play();
    if (playPromise !== undefined) {
      playPromise
        .then(() => setIsPlaying(true))
        .catch(() => {
          video.muted = true;
          setIsMuted(true);
          video.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));
        });
    }
  }, []);

  // IntersectionObserver: Automatically plays when scrolled into view, pauses when scrolled up/away
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          inViewRef.current = entry.isIntersecting;
          const video = videoRef.current;
          if (!video) return;
          if (entry.isIntersecting) {
            tryPlayActiveVideo();
          } else {
            video.pause();
            setIsPlaying(false);
          }
        });
      },
      {
        threshold: 0.4
      }
    );

    observer.observe(container);
    return () => observer.disconnect();
  }, [tryPlayActiveVideo]);

  // When slide changes, resume playback if the section is still in view
  useEffect(() => {
    setIsPlaying(false);
    if (!inViewRef.current) return undefined;
    const timer = window.setTimeout(() => {
      tryPlayActiveVideo();
    }, 80);
    return () => window.clearTimeout(timer);
  }, [activeVideoIndex, tryPlayActiveVideo]);

  // Auto-advance carousel while section is in view
  useEffect(() => {
    if (VIDEO_SLIDES.length <= 1) return undefined;
    const timer = window.setInterval(() => {
      if (!inViewRef.current) return;
      setActiveVideoIndex((prev) => (prev + 1) % VIDEO_SLIDES.length);
    }, 14000);
    return () => window.clearInterval(timer);
  }, [VIDEO_SLIDES.length]);

  const goToSlide = (index, e) => {
    e?.stopPropagation?.();
    if (index < 0 || index >= VIDEO_SLIDES.length) return;
    setActiveVideoIndex(index);
  };

  const goPrev = (e) => {
    e?.stopPropagation?.();
    setActiveVideoIndex((prev) => (prev - 1 + VIDEO_SLIDES.length) % VIDEO_SLIDES.length);
  };

  const goNext = (e) => {
    e?.stopPropagation?.();
    setActiveVideoIndex((prev) => (prev + 1) % VIDEO_SLIDES.length);
  };

  // Manual toggle play/pause on card click
  const handleTogglePlayPause = (e) => {
    e.stopPropagation();
    const video = videoRef.current;
    if (!video) return;

    if (video.paused) {
      video.play().then(() => setIsPlaying(true)).catch(() => {});
    } else {
      video.pause();
      setIsPlaying(false);
    }
  };

  // Toggle Mute / Sound
  const handleToggleMute = (e) => {
    e.stopPropagation();
    const video = videoRef.current;
    if (!video) return;

    video.muted = !video.muted;
    setIsMuted(video.muted);
  };

  return (
    <section id="stories" className="px-4 sm:px-8 py-16 scroll-mt-24">
      <div className="max-w-7xl mx-auto space-y-20">
        
        {/* Cinematic Video Teaser Header */}
        <div>
          <div className="text-center max-w-2xl mx-auto mb-10">
            <p className={`text-xs font-semibold uppercase tracking-widest mb-2 ${
              isSapphire ? 'text-amber-400' : isEmerald ? 'text-emerald-400' : 'text-amber-800 font-bold'
            }`}>
              {t('videoStory.badge', 'Visual Chronicle')}
            </p>
            <h2 className={`${isEditorial ? 'font-editorial font-normal' : 'font-sans font-bold'} text-3xl sm:text-5xl tracking-tight ${
              isSapphire || isEmerald ? 'text-stone-100' : 'text-stone-900'
            }`}>
              {t('videoStory.heading', 'Adventures And Stories Captured In Pictures')}
            </h2>
            <p className={`text-sm mt-3 ${isSapphire || isEmerald ? 'text-stone-300' : 'text-stone-600'}`}>
              {t('videoStory.subheading', 'Watch a panoramic 4K glimpse through the lens of our private expedition travelers across 4 continents.')}
            </p>
          </div>

          {/* Interactive Scroll-Aware Cinematic Video Carousel */}
          <div 
            ref={containerRef}
            onClick={handleTogglePlayPause}
            className="group relative rounded-[32px] sm:rounded-[36px] overflow-hidden aspect-[16/10] sm:aspect-[16/9] cursor-pointer shadow-2xl border border-stone-800/20 bg-stone-950"
          >
            <video
              key={activeSlide.id}
              ref={videoRef}
              src={activeSlide.src}
              poster={activeSlide.poster || undefined}
              muted={isMuted}
              loop
              playsInline
              preload="metadata"
              aria-label={activeSlide.label}
              className="w-full h-full object-cover object-center"
            />
            
            <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-black/30 pointer-events-none" />

            {/* Center Play / Pause Control Button */}
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div 
                className={`w-16 sm:w-20 h-16 sm:h-20 rounded-full flex items-center justify-center shadow-2xl transition-all duration-300 group-hover:scale-110 ${
                  isPlaying 
                    ? 'opacity-0 group-hover:opacity-90 bg-black/60 text-white backdrop-blur-md' 
                    : isSapphire 
                      ? 'bg-amber-400 text-stone-950 opacity-100' 
                      : 'bg-white/95 text-stone-950 opacity-100'
                }`}
              >
                {isPlaying ? (
                  <Pause className="w-6 sm:w-7 h-6 sm:h-7 fill-current" />
                ) : (
                  <Play className="w-6 sm:w-7 h-6 sm:h-7 fill-current ml-1" />
                )}
              </div>
            </div>

            {/* Top Badge: Auto-Play Indicator */}
            <div className="absolute top-6 left-6 flex items-center gap-2 z-10">
              <div className="px-3 py-1 rounded-full text-[11px] font-semibold bg-black/60 backdrop-blur-md text-white border border-white/10 flex items-center gap-2">
                <span className={`w-2 h-2 rounded-full ${isPlaying ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`} />
                <span>{isPlaying ? t('videoStory.autoPlaying', 'Auto-Playing on Scroll') : t('videoStory.autoPaused', 'Auto-Paused (Scroll In View)')}</span>
              </div>
            </div>

            {/* Carousel prev / next */}
            {VIDEO_SLIDES.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={goPrev}
                  aria-label="Previous video"
                  className="absolute left-3 sm:left-5 top-1/2 -translate-y-1/2 z-20 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-black/55 hover:bg-black/75 text-white border border-white/15 backdrop-blur-md flex items-center justify-center transition-all cursor-pointer opacity-90 hover:opacity-100"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={goNext}
                  aria-label="Next video"
                  className="absolute right-3 sm:right-5 top-1/2 -translate-y-1/2 z-20 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-black/55 hover:bg-black/75 text-white border border-white/15 backdrop-blur-md flex items-center justify-center transition-all cursor-pointer opacity-90 hover:opacity-100"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </>
            )}

            {/* Bottom Caption Bar + Dots */}
            <div className="absolute bottom-6 left-6 right-6 flex items-center justify-between text-white text-xs sm:text-sm z-10 gap-3">
              <button
                type="button"
                onClick={handleToggleMute}
                className="flex items-center gap-2.5 bg-black/60 hover:bg-black/80 backdrop-blur-md px-4 py-2 rounded-full border border-white/15 transition-colors cursor-pointer"
                title={isMuted ? 'Unmute Sound' : 'Mute Sound'}
              >
                {isMuted ? (
                  <VolumeX className="w-4 h-4 text-stone-300" />
                ) : (
                  <Volume2 className={`w-4 h-4 ${isSapphire ? 'text-amber-400' : 'text-emerald-400'}`} />
                )}
                <span className="font-medium text-xs">
                  {isMuted ? 'Muted • Click for Sound' : 'Audio Active'}
                </span>
              </button>

              <div className="flex items-center gap-2" role="tablist" aria-label="Video slides">
                {VIDEO_SLIDES.map((slide, index) => (
                  <button
                    key={slide.id}
                    type="button"
                    role="tab"
                    aria-label={`Show ${slide.label}`}
                    aria-selected={index === activeVideoIndex}
                    onClick={(e) => goToSlide(index, e)}
                    className={`h-2 rounded-full transition-all duration-300 cursor-pointer ${
                      index === activeVideoIndex
                        ? isSapphire
                          ? 'w-6 bg-amber-400'
                          : isEmerald
                            ? 'w-6 bg-emerald-400'
                            : 'w-6 bg-white'
                        : 'w-2 bg-white/50 hover:bg-white/80'
                    }`}
                  />
                ))}
              </div>

              <div className="hidden sm:flex items-center gap-2 bg-black/50 backdrop-blur-md px-4 py-2 rounded-full border border-white/10 text-xs">
                <span className="opacity-80">
                  {isPlaying ? 'Click anywhere to Pause' : 'Click anywhere to Resume'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Testimonials Block */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className={`lg:col-span-8 p-8 sm:p-12 rounded-[32px] border relative overflow-hidden flex flex-col justify-between shadow-xl ${
            isSapphire
              ? 'bg-[#0c1a38] border-amber-500/30 text-stone-100 shadow-blue-950/40'
              : isEmerald
                ? 'bg-[#0d2b23] border-emerald-800/60 text-stone-100'
                : 'bg-white border-stone-200 text-stone-900'
          }`}>
            <Quote className={`w-14 h-14 opacity-20 absolute top-8 right-8 ${
              isSapphire ? 'text-amber-400' : isEmerald ? 'text-emerald-400' : 'text-stone-400'
            }`} />

            <div>
              <div className="flex items-center gap-1.5 mb-6 text-amber-500">
                {[...Array(5)].map((_, i) => (
                  <Star key={i} className="w-4 h-4 fill-current" />
                ))}
                <span className={`text-xs font-bold ml-2 ${isSapphire || isEmerald ? 'text-stone-300' : 'text-stone-700'}`}>{t('videoStory.verifiedReview', '5.0 Verified Royal Client Review')}</span>
              </div>

              <blockquote className={`${isEditorial ? 'font-editorial' : 'font-sans'} text-lg sm:text-2xl font-normal leading-relaxed mb-8`}>
                "{activeReview.quote}"
              </blockquote>
            </div>

            <div className="flex items-center justify-between pt-6 border-t border-stone-200/15">
              <div className="flex items-center gap-4">
                <img
                  src={activeReview.avatar}
                  alt={`${activeReview.author} - Verified Zentrevo Traveler Review`}
                  loading="lazy"
                  decoding="async"
                  className={`w-12 h-12 rounded-full object-cover ring-2 ${
                    isSapphire ? 'ring-amber-400' : isEmerald ? 'ring-emerald-400' : 'ring-stone-900'
                  }`}
                />
                <div>
                  <h3 className="font-bold text-sm">{activeReview.author}</h3>
                  <p className={`text-xs ${isSapphire ? 'text-amber-300' : isEmerald ? 'text-emerald-300' : 'text-stone-600'}`}>
                    {activeReview.role} • {activeReview.location}
                  </p>
                </div>
              </div>

              {/* Review switch indicators */}
              <div className="flex items-center gap-2">
                {testimonials.map((_, i) => (
                  <button
                    key={i}
                    onClick={() => setActiveTestimonialIndex(i)}
                    className={`h-2.5 rounded-full transition-all cursor-pointer ${
                      activeTestimonialIndex === i 
                        ? `w-7 ${isSapphire ? 'bg-amber-400' : isEmerald ? 'bg-emerald-400' : 'bg-stone-950'}` 
                        : 'w-2.5 bg-stone-400/40'
                    }`}
                    aria-label={`Show review ${i + 1}`}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Side Highlights Card */}
          <div className={`lg:col-span-4 p-8 rounded-[32px] border flex flex-col justify-between ${
            isSapphire
              ? 'bg-[#081226] border-amber-500/30 text-stone-100 shadow-blue-950/20'
              : isEmerald
                ? 'bg-[#0a241d] border-emerald-800/40 text-stone-100'
                : 'bg-stone-50 border-stone-200 text-stone-900'
          }`}>
            <div>
              <span className={`text-xs font-semibold uppercase tracking-wider ${isSapphire ? 'text-amber-400' : isEmerald ? 'text-emerald-400' : 'text-emerald-800 font-bold'}`}>
                {t('videoStory.guaranteedExcellence', 'Guaranteed Excellence')}
              </span>
              <h3 className="text-xl font-bold mt-2 mb-4">
                {t('videoStory.wanderlustHeading', 'Where Wanderlust Meets Reality Destinations')}
              </h3>
              <p className={`text-xs sm:text-sm leading-relaxed mb-6 ${isSapphire || isEmerald ? 'text-stone-300' : 'text-stone-600'}`}>
                {t('videoStory.wanderlustDesc', 'Our travelers enjoy VIP ground clearance, verified luxury properties, zero hidden fees, and full carbon-neutral expedition offsets.')}
              </p>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between p-3 rounded-2xl bg-black/10 dark:bg-white/5 text-xs font-semibold">
                <span>{t('videoStory.perk1', 'Passport & Visa Concierge')}</span>
                <span className={`font-bold ${isSapphire ? 'text-amber-400' : isEmerald ? 'text-emerald-400' : 'text-emerald-800'}`}>{t('videoStory.perk1Badge', 'Included')}</span>
              </div>
              <div className="flex items-center justify-between p-3 rounded-2xl bg-black/10 dark:bg-white/5 text-xs font-semibold">
                <span>{t('videoStory.perk2', 'Global Medical & Evac Cover')}</span>
                <span className={`font-bold ${isSapphire ? 'text-amber-400' : isEmerald ? 'text-emerald-400' : 'text-emerald-800'}`}>{t('videoStory.perk2Badge', 'Tier 1 Sovereign')}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Recent Blogs & Journal Section */}
        <div>
          <div className="flex items-end justify-between gap-4 mb-6 pr-0 sm:pr-24">
            <div>
              <p className={`text-xs font-semibold uppercase tracking-widest mb-1 ${
                isSapphire ? 'text-amber-400' : isEmerald ? 'text-emerald-400' : 'text-amber-800 font-bold'
              }`}>
                {t('videoStory.fieldNotesBadge', 'Field Notes & Stories')}
              </p>
              <h3 className={`${isEditorial ? 'font-editorial font-normal' : 'font-sans font-bold'} text-xl sm:text-2xl lg:text-3xl`}>
                {t('videoStory.fieldNotesHeading', 'Adventure Thrills and Excitement Await')}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onOpenJournal && onOpenJournal(null)}
              className={`hidden sm:inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider hover:underline cursor-pointer transition-all shrink-0 ${
                isSapphire ? 'text-amber-300' : isEmerald ? 'text-emerald-400' : 'text-stone-900'
              }`}
            >
              <span>{t('videoStory.viewAllArticles', 'View All Articles')}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <BlogCarousel
            articles={localizedArticles}
            currentTheme={currentTheme}
            onOpenJournal={onOpenJournal}
            t={t}
          />

          <div className="mt-4 sm:hidden">
            <button
              type="button"
              onClick={() => onOpenJournal && onOpenJournal(null)}
              className={`inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider cursor-pointer ${
                isSapphire ? 'text-amber-300' : isEmerald ? 'text-emerald-400' : 'text-stone-900'
              }`}
            >
              <span>{t('videoStory.viewAllArticles', 'View All Articles')}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

      </div>
    </section>
  );
}
