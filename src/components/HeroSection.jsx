import React, { useState, useEffect, useMemo } from 'react';
import { Search, MapPin, Calendar, Users, ArrowUpRight, Play, ChevronDown, ChevronLeft, X } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { destinations, getActiveDestinations } from '../data/travelData';
import { getLocalizedDestinationsList } from '../i18n/localizedTravelData';

// Compute dynamic initial upcoming date range outside component for React compiler purity
const computeInitialDates = () => {
  const today = new Date();
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 7);
  const end = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 14);
  const opts = { month: 'short', day: 'numeric' };
  const year = end.getFullYear();
  return {
    text: `${start.toLocaleDateString('en-US', opts)} - ${end.toLocaleDateString('en-US', opts)}, ${year}`,
    start,
    end
  };
};

const getPresetDates = (type) => {
  const today = new Date();
  let s, e;
  if (type === '7days') {
    s = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 7);
    e = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 14);
  } else if (type === '14days') {
    s = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 7);
    e = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 21);
  } else if (type === 'spring') {
    s = new Date(today.getFullYear() + (today.getMonth() > 4 ? 1 : 0), 2, 15);
    e = new Date(today.getFullYear() + (today.getMonth() > 4 ? 1 : 0), 3, 15);
  } else if (type === 'summer') {
    s = new Date(today.getFullYear() + (today.getMonth() > 7 ? 1 : 0), 5, 10);
    e = new Date(today.getFullYear() + (today.getMonth() > 7 ? 1 : 0), 6, 10);
  } else if (type === 'autumn') {
    s = new Date(today.getFullYear() + (today.getMonth() > 10 ? 1 : 0), 8, 15);
    e = new Date(today.getFullYear() + (today.getMonth() > 10 ? 1 : 0), 9, 15);
  } else {
    return { isFlexible: true };
  }
  return { s, e };
};

export default function HeroSection({ currentTheme, onSearchFilter, onOpenInquiry }) {
  const { t, language } = useLanguage();
  const isEmerald = currentTheme === 'emerald';
  const isSapphire = currentTheme === 'sapphire';

  // Sync active itinerary list (includes Admin-added trips)
  const [activeDestList, setActiveDestList] = useState(getActiveDestinations);

  useEffect(() => {
    const handleSync = () => {
      setActiveDestList(getActiveDestinations());
    };
    window.addEventListener('zentrevo_destinations_updated', handleSync);
    window.addEventListener('storage', handleSync);
    return () => {
      window.removeEventListener('zentrevo_destinations_updated', handleSync);
      window.removeEventListener('storage', handleSync);
    };
  }, []);

  const [initialDates] = useState(computeInitialDates);

  // Search & Filter State
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDestItem, setSelectedDestItem] = useState(null);
  const [selectedDate, setSelectedDate] = useState(initialDates.text);
  const [selectedGuests, setSelectedGuests] = useState('Select Travelers');
  const [searchDropdownOpen, setSearchDropdownOpen] = useState(false);
  const [guestsDropdownOpen, setGuestsDropdownOpen] = useState(false);
  const [dateDropdownOpen, setDateDropdownOpen] = useState(false);

  // Suggestions list based on searchQuery or popular destinations
  const searchSuggestions = useMemo(() => {
    const list = getLocalizedDestinationsList(activeDestList.length ? activeDestList : destinations, language);
    const q = (searchQuery || '').trim().toLowerCase();
    if (!q) {
      // Top 6 popular / featured escapes when search box is empty
      return list.slice(0, 6);
    }
    return list.filter((d) => {
      const title = (d.title || '').toLowerCase();
      const loc = (d.location || '').toLowerCase();
      const state = (d.state || '').toLowerCase();
      const country = (d.country || '').toLowerCase();
      const region = (d.region || '').toLowerCase();
      const cat = (d.category || d.baseCategory || '').toLowerCase();
      const highlights = Array.isArray(d.highlights) ? d.highlights.join(' ').toLowerCase() : '';
      return (
        title.includes(q) ||
        loc.includes(q) ||
        state.includes(q) ||
        country.includes(q) ||
        region.includes(q) ||
        cat.includes(q) ||
        highlights.includes(q)
      );
    }).slice(0, 8);
  }, [activeDestList, language, searchQuery]);

  // Calendar State
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [startDate, setStartDate] = useState(initialDates.start);
  const [endDate, setEndDate] = useState(initialDates.end);
  const [hoverDate, setHoverDate] = useState(null);

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (!e.target.closest('.search-dropdown-menu')) {
        setSearchDropdownOpen(false);
        setGuestsDropdownOpen(false);
        setDateDropdownOpen(false);
      }
    };
    window.addEventListener('click', handleOutsideClick);
    return () => window.removeEventListener('click', handleOutsideClick);
  }, []);

  // Calendar Range Selection Logic
  const handleDayClick = (dayDate) => {
    if (!startDate || (startDate && endDate)) {
      setStartDate(dayDate);
      setEndDate(null);
      const str = `${dayDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}, ${dayDate.getFullYear()}`;
      setSelectedDate(str);
    } else if (startDate && !endDate) {
      if (dayDate < startDate) {
        setStartDate(dayDate);
        setEndDate(null);
        const str = `${dayDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}, ${dayDate.getFullYear()}`;
        setSelectedDate(str);
      } else {
        setEndDate(dayDate);
        const opts = { month: 'short', day: 'numeric' };
        const str = `${startDate.toLocaleDateString('en-US', opts)} - ${dayDate.toLocaleDateString('en-US', opts)}, ${dayDate.getFullYear()}`;
        setSelectedDate(str);
        setTimeout(() => setDateDropdownOpen(false), 300);
      }
    }
  };

  const handleApplyPreset = (type) => {
    const result = getPresetDates(type);
    if (result.isFlexible) {
      setSelectedDate('Flexible / Any Season');
      setStartDate(null);
      setEndDate(null);
      setDateDropdownOpen(false);
      return;
    }
    const { s, e } = result;
    setStartDate(s);
    setEndDate(e);
    const opts = { month: 'short', day: 'numeric' };
    setSelectedDate(`${s.toLocaleDateString('en-US', opts)} - ${e.toLocaleDateString('en-US', opts)}, ${e.getFullYear()}`);
    setCalendarMonth(new Date(s.getFullYear(), s.getMonth(), 1));
    setDateDropdownOpen(false);
  };

  const isSameDay = (d1, d2) => {
    if (!d1 || !d2) return false;
    return d1.getFullYear() === d2.getFullYear() &&
           d1.getMonth() === d2.getMonth() &&
           d1.getDate() === d2.getDate();
  };

  const isBetweenDays = (d, start, end) => {
    if (!start || !end) return false;
    const time = d.getTime();
    const sTime = new Date(start.getFullYear(), start.getMonth(), start.getDate()).getTime();
    const eTime = new Date(end.getFullYear(), end.getMonth(), end.getDate()).getTime();
    return time > sTime && time < eTime;
  };

  // Background image carousel — ONLY inside the mountain hero box (5 slides)
  const [bgSlideIndex, setBgSlideIndex] = useState(0);

  // Dedicated high-res hero slides only (catalog thumbs are too small and look blurry when stretched)
  const heroBackgroundSlides = useMemo(
    () => [
      {
        src: 'https://images.unsplash.com/photo-1602216056096-3b40cc0c9944?ixlib=rb-4.0.3&auto=format&fit=crop&w=2400&q=90',
        alt: 'Kerala backwaters'
      },
      {
        src: 'https://images.unsplash.com/photo-1537996194471-e657df975ab4?ixlib=rb-4.0.3&auto=format&fit=crop&w=2400&q=90',
        alt: 'Bali temple at dusk'
      },
      {
        src: 'https://images.unsplash.com/photo-1524492412937-b28074a5d7da?ixlib=rb-4.0.3&auto=format&fit=crop&w=2400&q=90',
        alt: 'Taj Mahal sunrise'
      },
      {
        src: 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?ixlib=rb-4.0.3&auto=format&fit=crop&w=2400&q=90',
        alt: 'Swiss alpine peaks'
      },
      {
        src: 'https://images.unsplash.com/photo-1507608616759-54f48f0af0ee?ixlib=rb-4.0.3&auto=format&fit=crop&w=2400&q=90',
        alt: 'Cappadocia hot air balloons'
      }
    ],
    []
  );

  useEffect(() => {
    if (heroBackgroundSlides.length <= 1) return undefined;
    const timer = window.setInterval(() => {
      setBgSlideIndex((prev) => (prev + 1) % heroBackgroundSlides.length);
    }, 5500);
    return () => window.clearInterval(timer);
  }, [heroBackgroundSlides.length]);

  const handleSearchClick = () => {
    const trimmedQuery = searchQuery.trim();
    if (onSearchFilter) {
      onSearchFilter({
        destinationId: selectedDestItem ? selectedDestItem.id : null,
        destinationTitle: selectedDestItem ? selectedDestItem.title : trimmedQuery,
        destinationLocation: selectedDestItem ? selectedDestItem.location : trimmedQuery,
        label: trimmedQuery || (selectedDestItem ? `${selectedDestItem.location} (${selectedDestItem.title})` : ''),
        query: trimmedQuery,
        date: selectedDate,
        guests: selectedGuests !== 'Select Travelers' ? selectedGuests : ''
      });
    }
    const destEl = document.getElementById('destinations');
    if (destEl) {
      destEl.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <section className="relative px-1.5 sm:px-6 lg:px-8 pt-1 sm:pt-2 pb-8 sm:pb-12">
      {/* Outer Framed Canvas (Without overflow-hidden on outer container so dropdown can extend outside freely) */}
      <div 
        className={`relative max-w-7xl mx-auto rounded-[22px] sm:rounded-[40px] transition-all duration-700 border shadow-2xl min-h-[72svh] sm:min-h-[640px] lg:min-h-[720px] flex flex-col ${
          isSapphire
            ? 'bg-[#0a142c] border-amber-500/30 text-white shadow-blue-950/50'
            : isEmerald 
              ? 'bg-[#0d2b23] border-emerald-900/60 text-white shadow-emerald-950/40' 
              : 'bg-stone-50 border-stone-200/90 text-stone-900 shadow-stone-300/40'
        }`}
      >
        {/* Background carousel — clipped to this mountain box only (5 high-res images) */}
        <div className="absolute inset-0 rounded-[22px] sm:rounded-[40px] overflow-hidden pointer-events-none z-0" aria-hidden="true">
          {heroBackgroundSlides.map((slide, index) => (
            <div
              key={`${slide.src}-${index}`}
              className={`absolute inset-0 transition-opacity duration-[1200ms] ease-in-out ${
                index === bgSlideIndex ? 'opacity-100' : 'opacity-0'
              }`}
            >
              <img
                src={slide.src}
                alt=""
                width={2400}
                height={1350}
                sizes="(max-width: 1280px) 100vw, 1280px"
                fetchPriority={index === 0 ? 'high' : 'low'}
                decoding="async"
                className="w-full h-full object-cover"
              />
            </div>
          ))}

          {/* Soft theme tint only — keep photos colourful like TravelCart */}
          <div
            className={`absolute inset-0 z-10 ${
              isSapphire
                ? 'bg-gradient-to-b from-[#060e20]/45 via-[#0b1733]/25 to-[#040813]/70'
                : isEmerald
                  ? 'bg-gradient-to-b from-[#0a241d]/40 via-[#0d2b23]/20 to-[#061813]/70'
                  : 'bg-gradient-to-b from-black/25 via-transparent to-black/55'
            }`}
          />
        </div>

        {/* Inner Hero Content Grid — flex-1 keeps original tall box height without headline */}
        <div className="relative z-20 flex-1 flex flex-col px-4 sm:px-12 lg:px-16 pt-6 sm:pt-14 pb-4 sm:pb-8">
          {/* Top Social Proof */}
          <div className="flex items-center justify-end mb-4 sm:mb-8">
            {/* Template 2 Proof Counter: One Planner • One WhatsApp Chat */}
            <div className={`hidden sm:flex items-center gap-3 px-4 py-1.5 rounded-full border backdrop-blur-md text-xs font-medium ${
              isSapphire 
                ? 'bg-[#091530]/60 border-amber-500/30 text-stone-200' 
                : isEmerald 
                  ? 'bg-emerald-900/30 border-emerald-700/30 text-stone-200' 
                  : 'bg-white/80 border-stone-200 text-stone-800'
            }`}>
              <div className="flex -space-x-2">
                <img className="inline-block h-6 w-6 rounded-full ring-2 ring-amber-400 object-cover" src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=100&q=80" alt="Zentrevo traveler" loading="lazy" decoding="async" />
                <img className="inline-block h-6 w-6 rounded-full ring-2 ring-amber-400 object-cover" src="https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=100&q=80" alt="Zentrevo traveler" loading="lazy" decoding="async" />
                <img className="inline-block h-6 w-6 rounded-full ring-2 ring-amber-400 object-cover" src="https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=100&q=80" alt="Zentrevo traveler" loading="lazy" decoding="async" />
              </div>
              <span className="font-semibold">{t('hero.socialProof', 'One Planner • One WhatsApp Chat')}</span>
            </div>
          </div>

          <h1 className="sr-only">
            {t('hero.srTitle', 'Zentrevo curated journeys')}
          </h1>
          {/* Spacer keeps the tall hero box; CTAs sit above search with dots between */}
          <div className="flex-1" aria-hidden="true" />
        </div>

        {/* CTAs (higher) → carousel dots → search bar */}
        <div className="relative z-30 px-2.5 sm:px-8 max-w-5xl mx-auto pb-4 sm:pb-10 search-dropdown-menu w-full">
          <div className="flex flex-row flex-wrap items-center justify-center gap-2 sm:gap-4 mb-2.5 sm:mb-5">
            <button 
              onClick={onOpenInquiry}
              className={`group inline-flex items-center gap-2 sm:gap-3 px-4 py-2.5 sm:px-7 sm:py-3.5 rounded-full text-xs sm:text-sm font-semibold tracking-wide transition-all shadow-xl cursor-pointer ${
                isSapphire
                  ? 'bg-gradient-to-r from-amber-400 to-amber-300 text-stone-950 hover:from-amber-300 hover:to-amber-200 hover:shadow-amber-500/30'
                  : isEmerald
                    ? 'bg-emerald-400 text-stone-950 hover:bg-emerald-300 hover:shadow-emerald-500/30'
                    : 'bg-stone-950 text-white hover:bg-stone-800 hover:shadow-stone-900/30'
              }`}
            >
              <span>{t('hero.planJourneyBtn')}</span>
              <div className={`w-6 h-6 sm:w-7 sm:h-7 rounded-full flex items-center justify-center transition-transform group-hover:rotate-45 duration-300 ${
                isSapphire 
                  ? 'bg-stone-950 text-amber-300' 
                  : isEmerald 
                    ? 'bg-stone-950 text-emerald-300' 
                    : 'bg-white text-stone-950'
              }`}>
                <ArrowUpRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </div>
            </button>

            <a 
              href="#stories"
              className={`inline-flex items-center gap-2 sm:gap-2.5 px-3.5 py-2.5 sm:px-6 sm:py-3.5 rounded-full text-xs sm:text-sm font-semibold transition-all border backdrop-blur-md ${
                isSapphire
                  ? 'bg-[#091530]/60 border-amber-500/30 text-amber-200 hover:bg-[#0f214a]'
                  : isEmerald
                    ? 'bg-emerald-950/40 border-emerald-700/50 text-emerald-200 hover:bg-emerald-900/60'
                    : 'bg-white/90 border-white/70 text-stone-900 hover:bg-white'
              }`}
            >
              <div className={`w-5 h-5 sm:w-6 sm:h-6 rounded-full flex items-center justify-center ${
                isSapphire ? 'bg-amber-400/20 text-amber-400' : isEmerald ? 'bg-emerald-500/20 text-emerald-400' : 'bg-stone-200 text-stone-900'
              }`}>
                <Play className="w-2.5 h-2.5 sm:w-3 sm:h-3 fill-current ml-0.5" />
              </div>
              <span>{t('hero.exploreDestinationsBtn')}</span>
            </a>
          </div>

          {/* Carousel dots — between buttons and search bar */}
          <div className="flex items-center justify-center gap-2 mb-3 sm:mb-6" role="tablist" aria-label="Hero background slides">
            {heroBackgroundSlides.map((_, index) => (
              <button
                key={`hero-bg-dot-${index}`}
                type="button"
                onClick={() => setBgSlideIndex(index)}
                aria-label={`Show background image ${index + 1}`}
                aria-current={index === bgSlideIndex ? 'true' : undefined}
                className={`h-1.5 sm:h-2 rounded-full transition-all duration-300 cursor-pointer ${
                  index === bgSlideIndex
                    ? isSapphire
                      ? 'w-5 sm:w-6 bg-amber-400'
                      : isEmerald
                        ? 'w-5 sm:w-6 bg-emerald-400'
                        : 'w-5 sm:w-6 bg-white shadow-sm'
                    : 'w-1.5 sm:w-2 bg-white/50 hover:bg-white/80'
                }`}
              />
            ))}
          </div>

          <div 
            className={`rounded-2xl sm:rounded-3xl p-2 sm:p-4 shadow-2xl transition-all duration-300 border flex flex-col md:flex-row items-stretch md:items-center gap-1.5 sm:gap-3 ${
            isSapphire
              ? 'bg-[#081226]/95 backdrop-blur-xl border-amber-500/35 text-white shadow-blue-950/60'
              : isEmerald 
                ? 'bg-[#0a241d]/95 backdrop-blur-xl border-emerald-700/50 text-white shadow-emerald-950/60' 
                : 'bg-white/95 backdrop-blur-xl border-stone-200/90 text-stone-900 shadow-xl'
          }`}
        >
          {/* Field 1: Search Destination Input & Autocomplete */}
          <div 
            className="relative w-full md:w-1/3 px-3 py-1.5 sm:px-4 sm:py-2 hover:bg-black/5 dark:hover:bg-white/5 rounded-xl sm:rounded-2xl transition-colors cursor-pointer"
            onClick={() => {
              setSearchDropdownOpen(true);
              setDateDropdownOpen(false);
              setGuestsDropdownOpen(false);
            }}
          >
            <div className={`flex items-center gap-2 text-[10px] sm:text-xs font-semibold uppercase tracking-wider mb-0.5 sm:mb-1 ${isSapphire || isEmerald ? 'text-stone-300' : 'text-stone-700'}`}>
              <Search className={`w-3.5 h-3.5 ${isSapphire ? 'text-amber-400' : 'text-emerald-500'}`} />
              <span>{t('hero.searchDestination', 'Search Destination')}</span>
            </div>
            <div className="relative flex items-center justify-between">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSelectedDestItem(null);
                  setSearchDropdownOpen(true);
                }}
                onFocus={() => {
                  setSearchDropdownOpen(true);
                  setDateDropdownOpen(false);
                  setGuestsDropdownOpen(false);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    setSearchDropdownOpen(false);
                    handleSearchClick();
                  }
                }}
                placeholder={t('hero.searchPlaceholder', 'e.g. Kolkata, Japan, Bali, Swiss...')}
                className={`w-full bg-transparent text-sm font-medium outline-none pr-6 placeholder:font-normal ${
                  isSapphire || isEmerald 
                    ? 'text-white placeholder:text-stone-400' 
                    : 'text-stone-900 placeholder:text-stone-400'
                }`}
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSearchQuery('');
                    setSelectedDestItem(null);
                  }}
                  className="p-1 rounded-full text-stone-400 hover:text-stone-200 transition-colors shrink-0"
                  title="Clear search"
                  aria-label="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              ) : (
                <ChevronDown className={`w-4 h-4 text-stone-400 shrink-0 transition-transform duration-300 ${searchDropdownOpen ? 'rotate-180 text-amber-400' : ''}`} />
              )}
            </div>

            {/* Suggestions & Autocomplete Dropdown */}
            <div className={`absolute top-full left-0 mt-3 w-72 sm:w-80 md:w-96 rounded-2xl p-2 shadow-2xl z-50 border max-h-72 overflow-y-auto backdrop-blur-xl transition-all duration-200 ease-out origin-top ${
              searchDropdownOpen 
                ? 'opacity-100 scale-100 translate-y-0 pointer-events-auto' 
                : 'opacity-0 scale-95 -translate-y-2 pointer-events-none'
            } ${
              isSapphire ? 'bg-[#0c1a38]/98 border-amber-500/40 text-stone-100 shadow-blue-950/90' : isEmerald ? 'bg-[#0d2b23]/98 border-emerald-800 text-stone-100 shadow-emerald-950/90' : 'bg-white/98 border-stone-200 text-stone-900 shadow-2xl'
            }`}>
              <div className="px-3 py-1.5 text-[10px] font-mono uppercase tracking-wider text-stone-400 font-semibold border-b border-stone-500/20 mb-1">
                <span>{searchQuery.trim() ? 'Matching Destinations' : 'Popular Escapes'}</span>
              </div>

              {searchSuggestions.length > 0 ? (
                searchSuggestions.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      const displayVal = d.location || d.title;
                      setSearchQuery(displayVal);
                      setSelectedDestItem(d);
                      setSearchDropdownOpen(false);
                    }}
                    className={`w-full text-left px-2.5 py-2 text-xs rounded-xl transition-colors cursor-pointer flex items-center gap-2.5 ${
                      selectedDestItem?.id === d.id
                        ? isSapphire
                          ? 'bg-amber-400/20 text-amber-300 font-semibold'
                          : isEmerald
                            ? 'bg-emerald-500/20 text-emerald-300 font-semibold'
                            : 'bg-stone-900 text-white font-semibold'
                        : isSapphire || isEmerald
                          ? 'hover:bg-white/10 text-stone-200'
                          : 'hover:bg-stone-100 text-stone-800'
                    }`}
                  >
                    {d.image ? (
                      <img 
                        src={d.image} 
                        alt={d.title || d.location} 
                        className="w-8 h-8 rounded-lg object-cover shrink-0 border border-white/10" 
                        loading="lazy"
                      />
                    ) : (
                      <div className="w-8 h-8 rounded-lg bg-stone-500/20 flex items-center justify-center shrink-0">
                        <MapPin className="w-4 h-4 text-stone-400" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold truncate text-xs flex items-center gap-1.5">
                        <span>{d.location}</span>
                        {d.region && (
                          <span className={`text-[9px] uppercase px-1.5 py-0.2 rounded font-mono font-medium ${
                            d.region === 'national' 
                              ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30' 
                              : 'bg-blue-500/20 text-blue-300 border border-blue-500/30'
                          }`}>
                            {d.region}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] truncate opacity-70 font-normal">
                        {d.title}
                      </div>
                    </div>
                  </button>
                ))
              ) : (
                <div className="px-3 py-4 text-center text-xs opacity-70">
                  <p>No destination matching &ldquo;{searchQuery}&rdquo;</p>
                  <p className="mt-1 text-[10px] opacity-60">Press &ldquo;Find Journeys&rdquo; to search across all itineraries.</p>
                </div>
              )}
            </div>
          </div>

          <div className="hidden md:block h-10 w-px bg-stone-300/40" />

          {/* Field 2: Interactive Luxury Date Picker */}
          <div 
            className="relative w-full md:w-1/3 px-3 py-1.5 sm:px-4 sm:py-2 hover:bg-black/5 dark:hover:bg-white/5 rounded-xl sm:rounded-2xl transition-colors cursor-pointer"
            onClick={() => {
              setDateDropdownOpen(!dateDropdownOpen);
              setSearchDropdownOpen(false);
              setGuestsDropdownOpen(false);
            }}
          >
            <div className={`flex items-center gap-2 text-[10px] sm:text-xs font-semibold uppercase tracking-wider ${isSapphire || isEmerald ? 'text-stone-300' : 'text-stone-700'}`}>
              <Calendar className={`w-3.5 h-3.5 ${isSapphire ? 'text-amber-400' : 'text-emerald-500'}`} />
              <span>{t('hero.travelDates')}</span>
            </div>
            <div className="flex items-center justify-between mt-0.5 sm:mt-1">
              <span className={`text-sm truncate font-medium ${isSapphire || isEmerald ? 'text-stone-100' : 'text-stone-900'}`}>
                {selectedDate}
              </span>
              <ChevronDown className={`w-4 h-4 text-stone-400 transition-transform duration-300 ${dateDropdownOpen ? 'rotate-180 text-amber-400' : ''}`} />
            </div>

            {/* Interactive Luxury Datepicker Popover (Compact Edition) */}
            <div 
              onClick={(e) => e.stopPropagation()}
              className={`absolute top-full left-1/2 -translate-x-1/2 mt-2 w-[265px] sm:w-[275px] rounded-2xl p-3 shadow-xl z-50 border backdrop-blur-2xl transition-all duration-200 ease-out origin-top ${
                dateDropdownOpen 
                  ? 'opacity-100 scale-100 translate-y-0 pointer-events-auto' 
                  : 'opacity-0 scale-95 -translate-y-2 pointer-events-none'
              } ${
                isSapphire 
                  ? 'bg-[#0c1a38]/98 border-amber-500/40 text-stone-100 shadow-blue-950/90' 
                  : isEmerald 
                    ? 'bg-[#0d2b23]/98 border-emerald-800 text-stone-100 shadow-emerald-950/90' 
                    : 'bg-white/98 border-stone-200 text-stone-900 shadow-xl'
              }`}
            >
              {/* Month Header & Controls */}
              <div className="flex items-center justify-between pb-2 border-b border-stone-200/20 mb-2">
                <button
                  type="button"
                  onClick={() => {
                    const prev = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1);
                    setCalendarMonth(prev);
                  }}
                  className={`w-6 h-6 rounded-full flex items-center justify-center transition-all cursor-pointer ${
                    isSapphire || isEmerald 
                      ? 'hover:bg-white/10 text-stone-300 hover:text-white' 
                      : 'hover:bg-stone-100 text-stone-700 hover:text-stone-950'
                  }`}
                  aria-label="Previous month"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>

                <span className="font-editorial text-xs font-bold tracking-tight">
                  {calendarMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                </span>

                <button
                  type="button"
                  onClick={() => {
                    const next = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1);
                    setCalendarMonth(next);
                  }}
                  className={`w-6 h-6 rounded-full flex items-center justify-center transition-all cursor-pointer ${
                    isSapphire || isEmerald 
                      ? 'hover:bg-white/10 text-stone-300 hover:text-white' 
                      : 'hover:bg-stone-100 text-stone-700 hover:text-stone-950'
                  }`}
                  aria-label="Next month"
                >
                  <ChevronDown className="w-3.5 h-3.5 -rotate-90" />
                </button>
              </div>

              {/* Day of Week Labels */}
              <div className="grid grid-cols-7 gap-0.5 text-center text-[9px] uppercase font-mono font-bold tracking-wider mb-1 opacity-50">
                {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => (
                  <span key={d}>{d}</span>
                ))}
              </div>

              {/* Calendar Days Matrix */}
              <div className="grid grid-cols-7 gap-0.5 text-[11px] mb-2">
                {Array.from({ length: new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), 1).getDay() }).map((_, i) => (
                  <span key={`blank-${i}`} />
                ))}

                {Array.from({ length: new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 0).getDate() }).map((_, i) => {
                  const dayNum = i + 1;
                  const currentDay = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), dayNum);
                  const isSelectedStart = isSameDay(currentDay, startDate);
                  const isSelectedEnd = isSameDay(currentDay, endDate);
                  const inRange = isBetweenDays(currentDay, startDate, endDate);
                  const inHoverRange = !endDate && startDate && hoverDate && hoverDate > startDate && isBetweenDays(currentDay, startDate, hoverDate);

                  return (
                    <button
                      key={dayNum}
                      type="button"
                      onClick={() => handleDayClick(currentDay)}
                      onMouseEnter={() => !endDate && setHoverDate(currentDay)}
                      onMouseLeave={() => setHoverDate(null)}
                      className={`h-6 w-6 sm:h-6.5 sm:w-6.5 mx-auto rounded-full flex items-center justify-center font-medium transition-all cursor-pointer relative text-[10.5px] leading-none ${
                        isSelectedStart || isSelectedEnd
                          ? isSapphire
                            ? 'bg-amber-400 text-stone-950 font-bold shadow-xs scale-105'
                            : isEmerald
                              ? 'bg-emerald-400 text-stone-950 font-bold shadow-xs scale-105'
                              : 'bg-stone-950 text-white font-bold shadow-xs scale-105'
                          : inRange || inHoverRange
                            ? isSapphire
                              ? 'bg-amber-400/25 text-amber-200 font-semibold'
                              : isEmerald
                                ? 'bg-emerald-400/25 text-emerald-200 font-semibold'
                                : 'bg-stone-200 text-stone-950 font-semibold'
                            : isSapphire || isEmerald
                              ? 'hover:bg-white/10 text-stone-200'
                              : 'hover:bg-stone-100 text-stone-800'
                      }`}
                    >
                      {dayNum}
                    </button>
                  );
                })}
              </div>

              {/* Quick Luxury Season Presets (Compact) */}
              <div className="pt-2 border-t border-stone-200/20">
                <span className="text-[9px] font-mono uppercase tracking-wider font-bold block mb-1 opacity-60">
                  Quick Windows:
                </span>
                <div className="grid grid-cols-3 gap-1">
                  {[
                    { id: '7days', label: '7 Days' },
                    { id: '14days', label: '14 Days' },
                    { id: 'spring', label: '🌸 Spring' },
                    { id: 'summer', label: '☀️ Summer' },
                    { id: 'autumn', label: '🍂 Autumn' },
                    { id: 'flexible', label: '✨ Flexible' }
                  ].map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handleApplyPreset(p.id)}
                      className={`px-1.5 py-0.5 rounded-lg text-[9.5px] font-medium transition-all cursor-pointer border text-center truncate ${
                        isSapphire
                          ? 'bg-[#091530] border-amber-500/30 text-stone-200 hover:border-amber-400 hover:text-amber-300'
                          : isEmerald
                            ? 'bg-emerald-950/60 border-emerald-700/50 text-stone-200 hover:border-emerald-500 hover:text-emerald-300'
                            : 'bg-stone-50 border-stone-200 text-stone-700 hover:bg-stone-100 hover:text-stone-950'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="hidden md:block h-10 w-px bg-stone-300/40" />

          {/* Field 3: Person / Guests */}
          <div className="relative w-full md:w-1/3 px-3 py-1.5 sm:px-4 sm:py-2 hover:bg-black/5 dark:hover:bg-white/5 rounded-xl sm:rounded-2xl transition-colors cursor-pointer"
               onClick={() => {
                 setGuestsDropdownOpen(!guestsDropdownOpen);
                 setSearchDropdownOpen(false);
                 setDateDropdownOpen(false);
               }}>
            <div className={`flex items-center gap-2 text-[10px] sm:text-xs font-semibold uppercase tracking-wider ${isSapphire || isEmerald ? 'text-stone-300' : 'text-stone-700'}`}>
              <Users className={`w-3.5 h-3.5 ${isSapphire ? 'text-amber-400' : 'text-emerald-500'}`} />
              <span>{t('hero.travelersCount')}</span>
            </div>
            <div className="flex items-center justify-between mt-0.5 sm:mt-1">
              <span className={`text-sm truncate ${selectedGuests === 'Select Travelers' ? (isSapphire || isEmerald ? 'text-stone-400 font-normal' : 'text-stone-600 font-normal') : 'font-medium'}`}>
                {selectedGuests === 'Select Travelers' ? t('hero.travelersCount') : selectedGuests}
              </span>
              <ChevronDown className={`w-4 h-4 text-stone-400 transition-transform duration-300 ${guestsDropdownOpen ? 'rotate-180 text-amber-400' : ''}`} />
            </div>

            <div className={`absolute top-full left-0 mt-3 w-64 rounded-2xl p-2 shadow-2xl z-50 border max-h-60 overflow-y-auto backdrop-blur-xl transition-all duration-200 ease-out origin-top ${
              guestsDropdownOpen 
                ? 'opacity-100 scale-100 translate-y-0 pointer-events-auto' 
                : 'opacity-0 scale-95 -translate-y-2 pointer-events-none'
            } ${
              isSapphire ? 'bg-[#0c1a38]/98 border-amber-500/40 text-stone-100 shadow-blue-950/90' : isEmerald ? 'bg-[#0d2b23]/98 border-emerald-800 text-stone-100 shadow-emerald-950/90' : 'bg-white/98 border-stone-200 text-stone-900 shadow-2xl'
            }`}>
              {[
                t('hero.selectTravelers', 'Select Travelers'),
                t('hero.guestSolo', '1 Solo Explorer'),
                t('hero.guestCouple', '2 Guests (Couple)'),
                t('hero.guestThree', '3 Guests'),
                t('hero.guestGroup', '4-6 Family / Private Group')
              ].map((g, idx) => (
                <button
                  key={idx}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedGuests(g);
                    setGuestsDropdownOpen(false);
                  }}
                  className={`w-full text-left px-3 py-2 text-xs rounded-xl transition-colors cursor-pointer ${
                    selectedGuests === g
                      ? isSapphire
                        ? 'bg-amber-400/20 text-amber-300 font-semibold'
                        : isEmerald
                          ? 'bg-emerald-500/20 text-emerald-300 font-semibold'
                          : 'bg-stone-900 text-white font-semibold'
                      : isSapphire || isEmerald
                        ? 'hover:bg-white/10 text-stone-200'
                        : 'hover:bg-stone-100 text-stone-800'
                  } ${idx === 0 ? 'italic text-stone-400 font-normal' : ''}`}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>

          {/* Search CTA Button */}
          <button
            onClick={handleSearchClick}
            className={`w-full md:w-auto px-6 sm:px-8 py-3 sm:py-3.5 rounded-xl sm:rounded-2xl font-semibold text-xs tracking-wider uppercase flex items-center justify-center gap-2.5 transition-all shadow-lg shrink-0 cursor-pointer mt-0.5 sm:mt-0 ${
              isSapphire
                ? 'bg-gradient-to-r from-amber-400 to-amber-300 text-stone-950 hover:from-amber-300 hover:to-amber-200 hover:shadow-amber-500/30'
                : isEmerald
                  ? 'bg-emerald-400 text-stone-950 hover:bg-emerald-300 hover:shadow-emerald-500/30'
                  : 'bg-stone-950 text-white hover:bg-stone-800 hover:shadow-stone-900/30'
            }`}
          >
            <Search className="w-4 h-4" />
            <span>{t('hero.searchJourneysBtn')}</span>
          </button>
        </div>
      </div>
    </div>
  </section>
);
}
