import React, { useState, useEffect, useMemo } from 'react';
import { Search, ArrowLeft, Send } from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { DestinationCard } from '../components/DestinationCarousel';
import { getActiveDestinations } from '../data/travelData';
import { getLocalizedDestinationsList, ensureMissingTranslations } from '../i18n/localizedTravelData';
import { useCurrency } from '../context/CurrencyContext';
import { useLanguage } from '../context/LanguageContext';

export default function InternationalDestinationsPage({
  currentTheme = 'editorial',
  onSelectTheme,
  onSelectDestination,
  onNavigateHome,
  onNavigate,
  onOpenInquiry,
  onOpenJournal,
  onOpenVisa
}) {
  const { formatPrice } = useCurrency();
  const { t, language } = useLanguage();

  const isEmerald = currentTheme === 'emerald';
  const isSapphire = currentTheme === 'sapphire';
  const isDark = isEmerald || isSapphire;

  const [destinationsList, setDestinationsList] = useState(getActiveDestinations);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    window.scrollTo(0, 0);
    document.title = language === 'zh'
      ? "全球奢华度假臻选 | Zentrevo 尊贵旅行"
      : language === 'es'
        ? "Destinos Internacionales Curados | Zentrevo"
        : language === 'ar'
          ? "الرحلات الاستكشافية الدولية | رحلات زينتريفو"
          : "International Curated Expeditions | Zentrevo";
  }, [language]);

  useEffect(() => {
    const handleSync = () => {
      setDestinationsList(getActiveDestinations());
    };
    window.addEventListener('zentrevo_destinations_updated', handleSync);
    window.addEventListener('storage', handleSync);
    return () => {
      window.removeEventListener('zentrevo_destinations_updated', handleSync);
      window.removeEventListener('storage', handleSync);
    };
  }, []);

  useEffect(() => {
    ensureMissingTranslations(destinationsList, language);
  }, [destinationsList, language]);

  const localizedList = useMemo(() => {
    return getLocalizedDestinationsList(destinationsList, language);
  }, [destinationsList, language]);

  const internationalDestinations = useMemo(() => {
    return localizedList.filter((d) => (d.region || 'international') === 'international');
  }, [localizedList]);

  const filteredDestinations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return internationalDestinations;
    return internationalDestinations.filter((d) => {
      const haystack = [
        d.title,
        d.location,
        d.state,
        d.country,
        d.region,
        d.badge,
        d.category,
        d.description,
        Array.isArray(d.highlights) ? d.highlights.join(' ') : ''
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [internationalDestinations, searchQuery]);

  return (
    <div className={`min-h-screen font-sans-clean transition-colors duration-500 ${
      isSapphire
        ? 'bg-[#050a16] text-stone-100'
        : isEmerald
          ? 'bg-[#061813] text-stone-100'
          : 'bg-[#faf9f6] text-stone-900'
    }`}>
      <Navbar
        currentTheme={currentTheme}
        onSelectTheme={onSelectTheme}
        onOpenInquiry={() => onOpenInquiry('International Expedition Itinerary')}
        onSelectRegion={(reg) => {
          if (reg === 'national' && onNavigate) {
            onNavigate('/destinations/national');
          } else if (reg === 'international') {
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }
        }}
        onOpenJournal={onOpenJournal}
        onOpenVisa={onOpenVisa}
        onNavigate={onNavigate}
      />

      <main className="max-w-7xl mx-auto px-4 sm:px-8 py-3 sm:py-5">
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs mb-3 opacity-75">
          <button
            type="button"
            onClick={onNavigateHome}
            className="hover:underline flex items-center gap-1 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{t('internationalPage.breadcrumbHome', 'Home')}</span>
          </button>
          <span>/</span>
          <button
            type="button"
            onClick={onNavigateHome}
            className="hover:underline cursor-pointer"
          >
            {t('internationalPage.breadcrumbDest', 'Destinations')}
          </button>
          <span>/</span>
          <span className="font-semibold text-amber-500">{t('internationalPage.breadcrumbCurrent', 'International')}</span>
        </nav>

        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6 sm:mb-8 border-b pb-5 border-stone-200/40">
          <div>
            <h1 className={`font-editorial text-2xl sm:text-4xl lg:text-5xl font-bold tracking-tight leading-tight ${
              isDark ? 'text-white' : 'text-stone-950'
            }`}>
              {t('internationalPage.title', 'Curated International Escapes')}
            </h1>

            <p className={`text-xs sm:text-sm max-w-2xl mt-1.5 leading-relaxed ${
              isDark ? 'text-stone-300' : 'text-stone-600'
            }`}>
              {t('internationalPage.subtitle', 'Handcrafted journeys across Amalfi cliffs, Kyoto zen sanctuaries, Swiss alpine passes, and Turkish balloon valleys.')}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onOpenInquiry('Custom Global Expedition')}
              className={`px-4 py-2.5 rounded-full text-xs font-bold uppercase tracking-wider transition-all shadow-md flex items-center gap-2 cursor-pointer ${
                isSapphire
                  ? 'bg-amber-400 text-stone-950 hover:bg-amber-300 shadow-amber-950/30'
                  : isEmerald
                    ? 'bg-emerald-400 text-stone-950 hover:bg-emerald-300 shadow-emerald-950/30'
                    : 'bg-stone-950 text-white hover:bg-stone-800 shadow-stone-900/20'
              }`}
            >
              <Send className="w-3 h-3" />
              <span>{t('internationalPage.commissionBtn', 'Contact Us')}</span>
            </button>
          </div>
        </div>

        <div className={`mb-6 sm:mb-8 rounded-2xl border px-4 py-3 flex items-center gap-3 ${
          isSapphire
            ? 'bg-[#0c1a38]/80 border-amber-500/30'
            : isEmerald
              ? 'bg-[#0d2b23]/80 border-emerald-800/50'
              : 'bg-white border-stone-200 shadow-sm'
        }`}>
          <Search className={`w-4 h-4 shrink-0 ${
            isSapphire ? 'text-amber-400' : isEmerald ? 'text-emerald-400' : 'text-stone-500'
          }`} />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('internationalPage.searchPlaceholder', 'Search international destinations...')}
            className={`w-full bg-transparent text-sm outline-none placeholder:opacity-60 ${
              isDark ? 'text-stone-100 placeholder:text-stone-400' : 'text-stone-900 placeholder:text-stone-400'
            }`}
            aria-label={t('internationalPage.searchPlaceholder', 'Search international destinations...')}
          />
        </div>

        <section id="international-grid" className="scroll-mt-24 mb-10">
          {filteredDestinations.length === 0 ? (
            <p className={`text-sm text-center py-16 ${isDark ? 'text-stone-400' : 'text-stone-500'}`}>
              {t('destinations.noResults', 'No journeys match your search.')}
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
              {filteredDestinations.map((item) => (
                <DestinationCard
                  key={item.id}
                  item={item}
                  currentTheme={currentTheme}
                  onSelectDestination={onSelectDestination}
                  formatPrice={formatPrice}
                  t={t}
                  fullWidth
                />
              ))}
            </div>
          )}
        </section>
      </main>

      <Footer
        currentTheme={currentTheme}
        onSelectTheme={onSelectTheme}
        onNavigate={onNavigate}
      />
    </div>
  );
}
