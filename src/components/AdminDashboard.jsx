import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  MapPin, 
  Plus, 
  Edit3, 
  Trash2, 
  Search, 
  ArrowUpRight, 
  TrendingUp, 
  Users, 
  Star, 
  CheckCircle2, 
  Sparkles, 
  X, 
  Check, 
  Copy, 
  Layers, 
  Mail, 
  MessageSquare, 
  ChevronDown,
  ArrowLeft,
  Globe2,
  ArrowRight,
  RefreshCw,
  Menu,
  LogOut,
  PieChart,
  Activity,
  Download,
  Send,
  Smartphone,
  Monitor,
  AtSign,
  BookOpen,
  UploadCloud,
  Link2,
  Image as ImageIcon,
  ArrowUp,
  ArrowDown,
  Tag,
  Clock,
  AlertTriangle,
  ExternalLink,
  Eye,
  Handshake
} from 'lucide-react';
import {
  getActiveCategories,
  saveActiveCategories,
  syncCategoriesFromCloud,
  DEFAULT_CATEGORIES
} from '../data/categoriesData';
import {
  DEFAULT_PARTNERS as initialPartners,
  getActivePartners,
  saveActivePartners,
  resetActivePartners,
  syncPartnersFromCloud
} from '../data/partnersData';
import { 
  destinations as initialDestinations, 
  getActiveDestinations, 
  saveActiveDestinations, 
  resetActiveDestinations, 
  syncDestinationsFromCloud, 
  getDestinationPrice,
  blogArticles as initialBlogArticles,
  getActiveBlogArticles,
  saveActiveBlogArticles,
  resetActiveBlogArticles,
  syncBlogArticlesFromCloud
} from '../data/travelData';
import { resolveIndiaCoordinates, INDIAN_STATES_LIST } from '../data/indiaCityGeoResolver';
import { resolveWorldCoordinates } from '../data/worldCityGeoResolver';
import { supabase } from '../lib/supabaseClient';
import { slugify, getBlogSlug, getDestinationSlug } from '../lib/seoRoutes';
import { insertKeywordLink, normalizeHref } from '../lib/inlineContentCore';
import {
  DEFAULT_EXCHANGE_RATES as DEFAULT_RATES,
  CURRENCY_SYMBOLS,
  formatCurrencyPrice,
  formatStoredAdminPrice,
  formatEditableAdminPrice
} from '../lib/currencyUtils';

// Helper to compress uploaded images client-side into lightweight high-res data URLs
const compressImageFile = (file, maxWidth = 1600, quality = 0.85) => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new window.Image();
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve(dataUrl);
      };
      img.onerror = reject;
      img.src = event.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
};

export default function AdminDashboard({ onExit, onLogout, userRole = 'admin', userEmail = 'contact@zentrevo.in' }) {
  const isSalesRole = userRole === 'sales';

  // Navigation State: 'emails' for sales, 'analytics' (Performance Ledger) is default for admin
  const [activeTab, setActiveTab] = useState(() => (isSalesRole ? 'emails' : 'analytics'));
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [chartTimeframe, setChartTimeframe] = useState('monthly'); // 'monthly' (Default) | 'weekly'

  // Enforce sales role locking to emails directory
  useEffect(() => {
    if (isSalesRole && activeTab !== 'emails') {
      setActiveTab('emails');
    }
  }, [isSalesRole, activeTab]);

  // Currency State with Live Forex Rates: Defaults to INR (₹)
  const [currency, setCurrency] = useState('INR'); // 'INR' (Default) | 'USD' | 'EUR' | 'GBP'
  const [exchangeRates, setExchangeRates] = useState(DEFAULT_RATES);
  const [ratesLastUpdated, setRatesLastUpdated] = useState('');
  const [, setIsFetchingRates] = useState(false);
  const [isCurrencyCardOpen, setIsCurrencyCardOpen] = useState(false);
  const currencyDropdownRef = useRef(null);

  // Click outside to close currency dropdown
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (currencyDropdownRef.current && !currencyDropdownRef.current.contains(e.target)) {
        setIsCurrencyCardOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Fetch Live Real-Time Forex Conversion Rates
  useEffect(() => {
    let isMounted = true;
    const fetchLiveRates = async () => {
      try {
        setIsFetchingRates(true);
        const res = await fetch('https://open.er-api.com/v6/latest/USD');
        if (!res.ok) throw new Error('Forex API unreachable');
        const data = await res.json();
        if (data && data.rates && isMounted) {
          setExchangeRates({
            USD: 1,
            EUR: data.rates.EUR || 0.92,
            INR: data.rates.INR || 86.85,
            GBP: data.rates.GBP || 0.79
          });
          setRatesLastUpdated(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
        }
      } catch (err) {
        console.warn('Using standard fallback luxury exchange rates:', err);
        if (isMounted) {
          setRatesLastUpdated('Synced (ECB Reference)');
        }
      } finally {
        if (isMounted) setIsFetchingRates(false);
      }
    };

    fetchLiveRates();
    // Poll every 5 minutes to stay accurate with market fluctuations
    const interval = setInterval(fetchLiveRates, 5 * 60 * 1000);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, []);

  // Universal Currency Converter & Formatter (respects source symbol e.g. ₹ vs $)
  const formatPrice = (rawVal, targetCurrency = currency) => {
    return formatCurrencyPrice(rawVal, targetCurrency, exchangeRates, 'USD');
  };

  // Itineraries State (Hydrated from persistent active catalogue + synced with Supabase Cloud)
  const [trips, setTrips] = useState(getActiveDestinations);
  const [catalogCloudState, setCatalogCloudState] = useState('syncing'); // 'syncing' | 'synced' | 'local'

  useEffect(() => {
    const handleSyncTrips = () => {
      setTrips(getActiveDestinations());
    };
    window.addEventListener('zentrevo_destinations_updated', handleSyncTrips);
    window.addEventListener('storage', handleSyncTrips);

    let active = true;
    syncDestinationsFromCloud().then((result) => {
      if (!active) return;
      if (result.synced) {
        setCatalogCloudState('synced');
        if (result.destinations) {
          setTrips(result.destinations);
        }
      } else {
        setCatalogCloudState('local');
      }
    });

    return () => {
      active = false;
      window.removeEventListener('zentrevo_destinations_updated', handleSyncTrips);
      window.removeEventListener('storage', handleSyncTrips);
    };
  }, []);

  // Journal / Blog Articles State (Hydrated from active blog articles + synced with Supabase Cloud)
  const [articles, setArticles] = useState(getActiveBlogArticles);
  const [blogCloudState, setBlogCloudState] = useState('syncing'); // 'syncing' | 'synced' | 'local'
  const [articleSearch, setArticleSearch] = useState('');
  const [selectedBlogCategory, setSelectedBlogCategory] = useState('All');
  const [isBlogModalOpen, setIsBlogModalOpen] = useState(false);
  const [blogModalMode, setBlogModalMode] = useState('add'); // 'add' | 'edit'
  const [editingArticleId, setEditingArticleId] = useState(null);

  const initialBlogForm = {
    title: '',
    slug: '',
    destination: '',
    category: 'Adventure & Seclusion',
    date: 'November 13, 2026',
    readTime: '5 min read',
    image: '',
    imageAlt: '',
    authorName: 'Elena Rostova',
    authorRole: 'Private Expedition Curator',
    authorAvatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80',
    pullQuote: '',
    excerpt: '',
    content: '',
    highlights: '',
    externalLinks: [] // [{ label, url }]
  };

  const [blogFormData, setBlogFormData] = useState(initialBlogForm);
  const [blogImageInputMode, setBlogImageInputMode] = useState('upload'); // 'upload' | 'url'
  const [destImageInputMode, setDestImageInputMode] = useState('upload'); // 'upload' | 'url'
  const [isUploadingBlogImage, setIsUploadingBlogImage] = useState(false);
  const [isUploadingDestImage, setIsUploadingDestImage] = useState(false);
  const blogContentTextareaRef = useRef(null);
  const [storyKeywordLink, setStoryKeywordLink] = useState({
    keyword: '',
    url: '',
    selectionStart: null,
    selectionEnd: null
  });

  // Partners CMS State
  const [partners, setPartners] = useState(getActivePartners);
  const [partnersCloudState, setPartnersCloudState] = useState('syncing'); // 'syncing' | 'synced' | 'local'
  const [partnerSearch, setPartnerSearch] = useState('');
  const [isPartnerModalOpen, setIsPartnerModalOpen] = useState(false);
  const [partnerModalMode, setPartnerModalMode] = useState('add'); // 'add' | 'edit'
  const [editingPartnerId, setEditingPartnerId] = useState(null);
  const initialPartnerForm = {
    name: '',
    tagline: '',
    logo: '',
    website: '',
    active: true
  };
  const [partnerFormData, setPartnerFormData] = useState(initialPartnerForm);
  const [partnerLogoInputMode, setPartnerLogoInputMode] = useState('upload'); // 'upload' | 'url'
  const [isUploadingPartnerLogo, setIsUploadingPartnerLogo] = useState(false);

  // File Upload Handlers for Stories & Destinations
  const handleBlogImageFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      alert('Please upload an image file (JPG, PNG, WebP).');
      return;
    }

    setIsUploadingBlogImage(true);
    try {
      let imageUrl = null;
      if (supabase) {
        try {
          const safeName = file.name.replace(/[^a-zA-Z0-9.-]/g, '_');
          const fileName = `stories/${Date.now()}-${safeName}`;
          const { data: uploadData, error: uploadError } = await supabase.storage
            .from('zentrevo-catalog')
            .upload(fileName, file, { cacheControl: '3600', upsert: true });

          if (!uploadError && uploadData) {
            const { data: publicUrlData } = supabase.storage
              .from('zentrevo-catalog')
              .getPublicUrl(fileName);
            if (publicUrlData?.publicUrl) {
              imageUrl = publicUrlData.publicUrl;
            }
          }
        } catch (storageErr) {
          console.warn('Supabase storage upload bypassed:', storageErr);
        }
      }

      if (!imageUrl) {
        imageUrl = await compressImageFile(file, 1600, 0.85);
      }

      setBlogFormData(prev => ({
        ...prev,
        image: imageUrl,
        imageAlt: prev.imageAlt || file.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' ')
      }));
    } catch (err) {
      console.error('Image upload failed:', err);
      alert('Could not process image file. Please try another image or use an image URL.');
    } finally {
      setIsUploadingBlogImage(false);
      if (e.target) e.target.value = '';
    }
  };

  const handleDestImageFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      alert('Please upload an image file (JPG, PNG, WebP).');
      return;
    }

    setIsUploadingDestImage(true);
    try {
      let imageUrl = null;
      if (supabase) {
        try {
          const safeName = file.name.replace(/[^a-zA-Z0-9.-]/g, '_');
          const fileName = `destinations/${Date.now()}-${safeName}`;
          const { data: uploadData, error: uploadError } = await supabase.storage
            .from('zentrevo-catalog')
            .upload(fileName, file, { cacheControl: '3600', upsert: true });

          if (!uploadError && uploadData) {
            const { data: publicUrlData } = supabase.storage
              .from('zentrevo-catalog')
              .getPublicUrl(fileName);
            if (publicUrlData?.publicUrl) {
              imageUrl = publicUrlData.publicUrl;
            }
          }
        } catch (storageErr) {
          console.warn('Supabase storage upload bypassed:', storageErr);
        }
      }

      if (!imageUrl) {
        imageUrl = await compressImageFile(file, 1600, 0.85);
      }

      setFormData(prev => ({
        ...prev,
        image: imageUrl,
        imageAlt: prev.imageAlt || file.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' ')
      }));
    } catch (err) {
      console.error('Destination image upload failed:', err);
      alert('Could not process image file. Please try another image or use an image URL.');
    } finally {
      setIsUploadingDestImage(false);
      if (e.target) e.target.value = '';
    }
  };

  const handlePartnerLogoFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      alert('Please upload an image file (JPG, PNG, WebP, SVG).');
      return;
    }

    setIsUploadingPartnerLogo(true);
    try {
      let imageUrl = null;
      if (supabase) {
        try {
          const safeName = file.name.replace(/[^a-zA-Z0-9.-]/g, '_');
          const fileName = `partners/${Date.now()}-${safeName}`;
          const { data: uploadData, error: uploadError } = await supabase.storage
            .from('zentrevo-catalog')
            .upload(fileName, file, { cacheControl: '3600', upsert: true });

          if (!uploadError && uploadData) {
            const { data: publicUrlData } = supabase.storage
              .from('zentrevo-catalog')
              .getPublicUrl(fileName);
            if (publicUrlData?.publicUrl) {
              imageUrl = publicUrlData.publicUrl;
            }
          }
        } catch (storageErr) {
          console.warn('Supabase partner logo upload bypassed:', storageErr);
        }
      }

      if (!imageUrl) {
        // Keep logos sharper / smaller than destination covers
        imageUrl = await compressImageFile(file, 512, 0.92);
      }

      setPartnerFormData((prev) => ({ ...prev, logo: imageUrl }));
    } catch (err) {
      console.error('Partner logo upload failed:', err);
      alert('Could not process logo file. Please try another image or use a logo URL.');
    } finally {
      setIsUploadingPartnerLogo(false);
      if (e.target) e.target.value = '';
    }
  };

  useEffect(() => {
    const handleSyncBlogs = () => {
      setArticles(getActiveBlogArticles());
    };
    window.addEventListener('zentrevo_blogs_updated', handleSyncBlogs);
    window.addEventListener('storage', handleSyncBlogs);

    let active = true;
    syncBlogArticlesFromCloud().then((result) => {
      if (!active) return;
      if (result.synced) {
        setBlogCloudState('synced');
        if (result.articles) {
          setArticles(result.articles);
        }
      } else {
        setBlogCloudState('local');
      }
    });

    return () => {
      active = false;
      window.removeEventListener('zentrevo_blogs_updated', handleSyncBlogs);
      window.removeEventListener('storage', handleSyncBlogs);
    };
  }, []);

  useEffect(() => {
    const handleSyncPartners = () => {
      setPartners(getActivePartners());
    };
    window.addEventListener('zentrevo_partners_updated', handleSyncPartners);
    window.addEventListener('storage', handleSyncPartners);

    let active = true;
    syncPartnersFromCloud().then((result) => {
      if (!active) return;
      if (result.synced) {
        setPartnersCloudState('synced');
        if (result.partners) setPartners(result.partners);
      } else {
        setPartnersCloudState('local');
      }
    });

    return () => {
      active = false;
      window.removeEventListener('zentrevo_partners_updated', handleSyncPartners);
      window.removeEventListener('storage', handleSyncPartners);
    };
  }, []);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedRegion, setSelectedRegion] = useState('all'); // 'all' | 'national' | 'international'

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState('add'); // 'add' | 'edit'
  const [editingTripId, setEditingTripId] = useState(null);
  const [toastMessage, setToastMessage] = useState('');
  const [toastTone, setToastTone] = useState('success'); // 'success' | 'warning'
  const toastTimerRef = useRef(null);
  const [seoPreview, setSeoPreview] = useState(null); // { title, url, path, kind, cloudSaved }

  // Badge Category State & Management (Supports 15+ presets + Custom User Management)
  const [badgeDropdownOpen, setBadgeDropdownOpen] = useState(false);
  const badgeDropdownRef = useRef(null);
  const [badgeCategories, setBadgeCategories] = useState(() => getActiveCategories());
  const [isCategoryManagerOpen, setIsCategoryManagerOpen] = useState(false);
  const [newCategoryInput, setNewCategoryInput] = useState('');
  const [editingCatIndex, setEditingCatIndex] = useState(null);
  const [editingCatText, setEditingCatText] = useState('');

  useEffect(() => {
    syncCategoriesFromCloud().then((cats) => {
      if (Array.isArray(cats) && cats.length > 0) {
        setBadgeCategories(cats);
      }
    });

    const handleCatsUpdated = (e) => {
      const updated = e.detail || getActiveCategories();
      if (Array.isArray(updated) && updated.length > 0) {
        setBadgeCategories(updated);
      }
    };
    window.addEventListener('zentrevo_categories_updated', handleCatsUpdated);
    return () => window.removeEventListener('zentrevo_categories_updated', handleCatsUpdated);
  }, []);

  const handleAddCategory = async () => {
    const trimmed = newCategoryInput.trim();
    if (!trimmed) return;
    if (badgeCategories.some(c => c.toLowerCase() === trimmed.toLowerCase())) {
      showToast('Category already exists!', 'warning');
      return;
    }
    const previous = badgeCategories;
    const updated = [...badgeCategories, trimmed];
    setNewCategoryInput('');
    const result = await saveActiveCategories(updated);
    if (result.cloudSaved) {
      setBadgeCategories(updated);
      showToast(`Category "${trimmed}" added • Cloud Synced`);
    } else {
      setBadgeCategories(previous);
      showToast(result.message || `Category "${trimmed}" was NOT published — cloud sync failed.`, 'warning');
    }
  };

  const handleSaveEditCategory = async (index) => {
    const trimmed = editingCatText.trim();
    if (!trimmed) return;
    const previous = badgeCategories;
    const updated = [...badgeCategories];
    updated[index] = trimmed;
    setEditingCatIndex(null);
    setEditingCatText('');
    const result = await saveActiveCategories(updated);
    if (result.cloudSaved) {
      setBadgeCategories(updated);
      showToast(`Category updated to "${trimmed}" • Cloud Synced`);
    } else {
      setBadgeCategories(previous);
      showToast(result.message || 'Category edit was NOT published — cloud sync failed.', 'warning');
    }
  };

  const handleDeleteCategory = async (index) => {
    if (badgeCategories.length <= 1) {
      showToast('At least one category must remain.', 'warning');
      return;
    }
    const catName = badgeCategories[index];
    const previous = badgeCategories;
    const updated = badgeCategories.filter((_, i) => i !== index);
    const result = await saveActiveCategories(updated);
    if (result.cloudSaved) {
      setBadgeCategories(updated);
      showToast(`Category "${catName}" deleted • Cloud Synced`);
    } else {
      setBadgeCategories(previous);
      showToast(result.message || `Category "${catName}" was NOT deleted on cloud.`, 'warning');
    }
  };

  const handleMoveCategory = async (index, direction) => {
    const target = index + direction;
    if (target < 0 || target >= badgeCategories.length) return;
    const previous = badgeCategories;
    const updated = [...badgeCategories];
    const [moved] = updated.splice(index, 1);
    updated.splice(target, 0, moved);
    const result = await saveActiveCategories(updated);
    if (result.cloudSaved) {
      setBadgeCategories(updated);
    } else {
      setBadgeCategories(previous);
      showToast(result.message || 'Category reorder was NOT published — cloud sync failed.', 'warning');
    }
  };

  const handleResetCategories = async () => {
    if (window.confirm('Reset all categories to the 15 standard presets?')) {
      const previous = badgeCategories;
      const result = await saveActiveCategories([...DEFAULT_CATEGORIES]);
      if (result.cloudSaved) {
        setBadgeCategories([...DEFAULT_CATEGORIES]);
        showToast('Categories reset to 15 standard options • Cloud Synced');
      } else {
        setBadgeCategories(previous);
        showToast(result.message || 'Category reset was NOT published — cloud sync failed.', 'warning');
      }
    }
  };

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (badgeDropdownRef.current && !badgeDropdownRef.current.contains(e.target)) {
        setBadgeDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  // Form State
  const emptyForm = {
    title: '',
    slug: '',
    location: '',
    state: '',
    region: 'international',
    badge: 'Luxury Escapes',
    tagColor: 'bg-stone-900 text-white',
    price: '$2,500',
    duration: '7 Days / 6 Nights',
    rating: 4.95,
    reviews: 142,
    category: 'Luxury Escapes',
    image: 'https://images.unsplash.com/photo-1533105079780-92b9be482077?auto=format&fit=crop&w=1200&q=80',
    description: '',
    highlights: 'Private chartered yacht, Michelin dining, Helicopter transfer',
    externalLinks: [],
    status: 'Live',
    lat: '',
    lng: '',
    mapX: '',
    mapY: ''
  };
  const [formData, setFormData] = useState(emptyForm);

  // Curated Luxury Photography Presets
  const curatedPhotos = [
    { title: 'Amalfi Coast Villa', location: 'Italy', url: 'https://images.unsplash.com/photo-1533105079780-92b9be482077?auto=format&fit=crop&w=1200&q=80' },
    { title: 'Kyoto Temple Garden', location: 'Japan', url: 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=1200&q=80' },
    { title: 'Swiss Alpine Chalet', location: 'Switzerland', url: 'https://images.unsplash.com/photo-1530122037265-a5f1f91d3b99?auto=format&fit=crop&w=1200&q=80' },
    { title: 'Cappadocia Dawn Balloon', location: 'Turkey', url: 'https://images.unsplash.com/photo-1527838832700-5059252407fa?auto=format&fit=crop&w=1200&q=80' },
    { title: 'Santorini Cliffside', location: 'Greece', url: 'https://images.unsplash.com/photo-1570077188670-e3a8d69ac5ff?auto=format&fit=crop&w=1200&q=80' },
    { title: 'Iceland Aurora Igloo', location: 'Iceland', url: 'https://images.unsplash.com/photo-1509316975850-ff9c5deb0cd9?auto=format&fit=crop&w=1200&q=80' },
    { title: 'Uluwatu River Sanctuary', location: 'Bali', url: 'https://images.unsplash.com/photo-1537996194471-e657df975ab4?auto=format&fit=crop&w=1200&q=80' },
    { title: 'Maldives Overwater Haven', location: 'Maldives', url: 'https://images.unsplash.com/photo-1514282401047-d79a71a590e8?auto=format&fit=crop&w=1200&q=80' }
  ];

  // Live Supabase Leads Ledger with zero-flash cache hydration
  const [inquiries, setInquiries] = useState(() => {
    try {
      const cached = localStorage.getItem('zentrevo_cached_inquiries');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [];
  });

  const [isLoadingInquiries, setIsLoadingInquiries] = useState(() => {
    try {
      return !localStorage.getItem('zentrevo_cached_inquiries');
    } catch {
      return true;
    }
  });

  const [, setIsSupabaseConnected] = useState(false);
  const [inquirySearch, setInquirySearch] = useState('');
  const [inquiryStatusFilter, setInquiryStatusFilter] = useState('All');

  // PWA install tracking (mobile "Install as App")
  const [pwaInstallCount, setPwaInstallCount] = useState(0);
  const [pwaInstalls, setPwaInstalls] = useState([]);
  const [isLoadingPwaInstalls, setIsLoadingPwaInstalls] = useState(true);
  const [showPwaInstallModal, setShowPwaInstallModal] = useState(false);

  // Dedicated Newsletter Subscribers State
  const [newsletterSubscribers, setNewsletterSubscribers] = useState(() => {
    try {
      const cached = localStorage.getItem('zentrevo_cached_subscribers');
      return cached ? JSON.parse(cached) : [];
    } catch {
      return [];
    }
  });

  // Emails Directory State
  const [emailSearch, setEmailSearch] = useState('');
  const [emailFilter, setEmailFilter] = useState('All'); // 'All' | 'Newsletter Subscribers' | 'Booking Inquiries'
  const [isSyncingEmails, setIsSyncingEmails] = useState(false);

  // Interactive Status Dropdown State for Inquiries
  const [openStatusDropdownId, setOpenStatusDropdownId] = useState(null);

  const STATUS_CONFIG = {
    'New Inquiry': {
      bg: 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100',
      dot: 'bg-amber-500'
    },
    'In Consultation': {
      bg: 'bg-sky-50 text-sky-900 border-sky-300 hover:bg-sky-100',
      dot: 'bg-sky-500'
    },
    'Proposal Dispatched': {
      bg: 'bg-indigo-50 text-indigo-900 border-indigo-300 hover:bg-indigo-100',
      dot: 'bg-indigo-500'
    },
    'Booking Confirmed': {
      bg: 'bg-emerald-50 text-emerald-900 border-emerald-300 hover:bg-emerald-100',
      dot: 'bg-emerald-500'
    },
    'Archived': {
      bg: 'bg-stone-100 text-stone-700 border-stone-300 hover:bg-stone-200',
      dot: 'bg-stone-400'
    }
  };

  const statusOptions = [
    'New Inquiry',
    'In Consultation',
    'Proposal Dispatched',
    'Booking Confirmed',
    'Archived'
  ];

  // Click outside to close status dropdown
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (!e.target.closest('.status-dropdown-container')) {
        setOpenStatusDropdownId(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const formatTimeAgo = (dateStr) => {
    if (!dateStr) return 'Recent';
    try {
      const seconds = Math.floor((new Date() - new Date(dateStr)) / 1000);
      if (seconds < 60) return 'Just now';
      const minutes = Math.floor(seconds / 60);
      if (minutes < 60) return `${minutes}m ago`;
      const hours = Math.floor(minutes / 60);
      if (hours < 24) return `${hours}h ago`;
      const days = Math.floor(hours / 24);
      return `${days}d ago`;
    } catch {
      return 'Recent';
    }
  };

  // Fetch live inquiries from Supabase
  const fetchSupabaseInquiries = async () => {
    if (!supabase) return;
    try {
      const { data, error } = await supabase
        .from('inquiries')
        .select('*')
        .order('created_at', { ascending: false });

      if (!error && data) {
        setIsSupabaseConnected(true);

        // Auto-cleanup legacy broadcast records from inquiries table if any exist
        const hasBroadcastRecords = data.some(item => 
          item.status === 'Newsletter Broadcasted' || 
          item.status === 'Newsletter Sent' || 
          item.name === 'Private Journal Dispatch'
        );
        if (hasBroadcastRecords) {
          try {
            await supabase
              .from('inquiries')
              .delete()
              .or('status.eq.Newsletter Broadcasted,status.eq.Newsletter Sent,name.eq.Private Journal Dispatch');
          } catch (delErr) {
            console.warn('Auto-cleanup broadcast notice:', delErr);
          }
        }

        // Strictly filter to real customer booking inquiries only (exclude any newsletter records)
        const travelerLeads = data.filter(item => 
          item.status !== 'Newsletter Broadcasted' &&
          item.status !== 'Newsletter Sent' &&
          item.name !== 'Private Journal Dispatch' &&
          item.email !== 'newsletter@zentrevo.in'
        );

        if (travelerLeads.length > 0) {
          const formatted = travelerLeads.map((item, idx) => {
            const planPrice = (item.plan_price != null && !isNaN(Number(item.plan_price)) && Number(item.plan_price) > 0)
              ? Number(item.plan_price)
              : getDestinationPrice(item.destination, trips);

            return {
              id: item.id ? `ZEN-${item.id.slice(0, 8).toUpperCase()}` : `ZEN-LEAD-${idx + 1}`,
              rawId: item.id,
              traveler: item.name || 'Valued Guest',
              email: item.email || '',
              phone: item.phone || '',
              destination: item.destination || 'Custom Itinerary',
              guests: item.guests || '2 Guests',
              dates: item.created_at ? new Date(item.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'Recent',
              rawCreatedAt: item.created_at || new Date().toISOString(),
              planPrice: planPrice,
              budgetUsd: planPrice,
              status: item.status || 'New Inquiry',
              time: formatTimeAgo(item.created_at),
              notes: item.message || 'No additional note provided.',
              newsletterSubscribed: item.newsletter_subscribed ?? true,
              isLive: true
            };
          });
          setInquiries(formatted);
          try { localStorage.setItem('zentrevo_cached_inquiries', JSON.stringify(formatted)); } catch {}
        } else {
          // Connected, table exists, but 0 submissions yet
          setInquiries([]);
          try { localStorage.setItem('zentrevo_cached_inquiries', JSON.stringify([])); } catch {}
        }
      } else if (error) {
        console.warn('Supabase fetch note:', error.message);
      }
    } catch (err) {
      console.warn('Supabase connection catch:', err);
    } finally {
      setIsLoadingInquiries(false);
    }
  };

  const fetchNewsletterSubscribers = async () => {
    let subs = [];

    // Prefer server API (service role) so RLS never blanks the Admin Newsletter panel
    try {
      const res = await fetch('/api/newsletter?action=subscribers', { cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.success && Array.isArray(data.subscribers)) {
        subs = data.subscribers;
      }
    } catch (err) {
      console.warn('Newsletter subscribers API note:', err?.message || err);
    }

    // Fallback: direct Supabase client read
    if (subs.length === 0 && supabase) {
      try {
        const { data, error } = await supabase
          .from('newsletter_subscribers')
          .select('*')
          .order('subscribed_at', { ascending: false });

        if (!error && Array.isArray(data)) {
          subs = data;
        }
      } catch (err) {
        console.warn('Newsletter subscribers fetch note:', err);
      }
    }

    // Merge any local subscriber submissions so nothing is lost if RLS policy is pending
    try {
      const localSubs = JSON.parse(localStorage.getItem('zentrevo_local_subscribers') || '[]');
      if (Array.isArray(localSubs) && localSubs.length > 0) {
        const existingEmails = new Set(subs.map(s => String(s.email || '').trim().toLowerCase()));
        localSubs.forEach(ls => {
          if (ls.email && !existingEmails.has(ls.email.trim().toLowerCase())) {
            subs.push({
              id: 'local-' + Date.now(),
              email: ls.email,
              name: ls.name || 'Journal Subscriber',
              source: ls.source || 'Website Footer',
              is_active: true,
              subscribed_at: ls.subscribed_at || new Date().toISOString()
            });
          }
        });
      }
    } catch {}

    setNewsletterSubscribers(subs);
    try { localStorage.setItem('zentrevo_cached_subscribers', JSON.stringify(subs)); } catch {}
  };

  const fetchPwaInstalls = async () => {
    setIsLoadingPwaInstalls(true);
    try {
      const res = await fetch('/api/pwa-installs', { cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.success) {
        const installs = Array.isArray(data.installs) ? data.installs : [];
        // Newest -> oldest
        installs.sort((a, b) => new Date(b.installed_at).getTime() - new Date(a.installed_at).getTime());
        setPwaInstalls(installs);
        setPwaInstallCount(typeof data.count === 'number' ? data.count : installs.length);
      }
    } catch (err) {
      console.warn('PWA installs fetch notice:', err?.message || err);
    } finally {
      setIsLoadingPwaInstalls(false);
    }
  };

  useEffect(() => {
    fetchSupabaseInquiries();
    fetchNewsletterSubscribers();
    fetchPwaInstalls();

    // Setup Supabase Realtime channel to auto-refresh whenever an inquiry or subscriber is submitted
    if (supabase) {
      const inquiriesChannel = supabase
        .channel('admin_inquiries_realtime')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'inquiries' }, () => {
          fetchSupabaseInquiries();
        })
        .subscribe();

      const subscribersChannel = supabase
        .channel('admin_subscribers_realtime')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'newsletter_subscribers' }, () => {
          fetchNewsletterSubscribers();
        })
        .subscribe();

      const pwaChannel = supabase
        .channel('admin_pwa_installs_realtime')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'pwa_installs' }, () => {
          fetchPwaInstalls();
        })
        .subscribe();

      return () => {
        supabase.removeChannel(inquiriesChannel);
        supabase.removeChannel(subscribersChannel);
        supabase.removeChannel(pwaChannel);
      };
    }
  }, []);

  const handleUpdateInquiryStatus = async (inquiryId, rawId, newStatus) => {
    setInquiries(prev => {
      const updated = prev.map(inq => (inq.id === inquiryId || inq.rawId === rawId) ? { ...inq, status: newStatus } : inq);
      try { localStorage.setItem('zentrevo_cached_inquiries', JSON.stringify(updated)); } catch {}
      return updated;
    });
    showToast(`Status updated to "${newStatus}"`);
    if (rawId && supabase) {
      try {
        await supabase.from('inquiries').update({ status: newStatus }).eq('id', rawId);
      } catch (e) {
        console.warn('Supabase status update error:', e);
      }
    }
  };

  const handleDeleteInquiry = async (inquiryId, rawId) => {
    if (!window.confirm('Are you sure you want to remove this inquiry?')) return;
    setInquiries(prev => {
      const updated = prev.filter(inq => inq.id !== inquiryId && inq.rawId !== rawId);
      try { localStorage.setItem('zentrevo_cached_inquiries', JSON.stringify(updated)); } catch {}
      return updated;
    });
    showToast('Inquiry removed');
    if (rawId && supabase) {
      try {
        await supabase.from('inquiries').delete().eq('id', rawId);
      } catch (e) {
        console.warn('Supabase delete error:', e);
      }
    }
  };

  // Dynamic Weekly Inquiries Metrics
  const inquiryMetrics = useMemo(() => {
    const total = inquiries.length;
    const now = Date.now();
    const oneWeekMs = 7 * 24 * 60 * 60 * 1000;
    const twoWeeksMs = 14 * 24 * 60 * 60 * 1000;

    let thisWeek = 0;
    let pastWeek = 0;

    inquiries.forEach((inq) => {
      const timeMs = inq.rawCreatedAt ? new Date(inq.rawCreatedAt).getTime() : (now - 1000 * 60 * 60);
      const diff = now - timeMs;
      if (diff <= oneWeekMs && diff >= 0) {
        thisWeek++;
      } else if (diff <= twoWeeksMs && diff > oneWeekMs) {
        pastWeek++;
      }
    });

    let percentText = '+0% this week';
    let isPositive = true;

    if (pastWeek === 0) {
      if (thisWeek > 0) {
        percentText = `+100% this week`;
        isPositive = true;
      } else {
        percentText = `0% this week`;
        isPositive = true;
      }
    } else {
      const pct = Math.round(((thisWeek - pastWeek) / pastWeek) * 100);
      percentText = `${pct >= 0 ? '+' : ''}${pct}% this week`;
      isPositive = pct >= 0;
    }

    const pending = inquiries.filter(i => i.status === 'New Inquiry').length;
    const pendingText = pending === 0
      ? 'All inquiries responded to'
      : `${pending} new ${pending === 1 ? 'inquiry' : 'inquiries'} waiting for reply`;

    return {
      total,
      percentText,
      isPositive,
      pendingText
    };
  }, [inquiries]);

  // Estimated Bookings Value = sum of Plan Value for Booking Confirmed inquiries only
  const bookingMetrics = useMemo(() => {
    const confirmed = (inquiries || []).filter((inq) => {
      const s = String(inq.status || '').toLowerCase().trim();
      return s === 'booking confirmed' || s === 'confirmed';
    });

    if (confirmed.length === 0) {
      return { totalValue: 0, avgValue: 0, totalGuests: 0, confirmedCount: 0 };
    }

    let totalValue = 0;
    let totalGuests = 0;

    confirmed.forEach((inq) => {
      const price = Number(inq.planPrice || inq.budgetUsd || 0) || 0;
      totalValue += price;

      const guestsMatch = String(inq.guests || '').match(/\d+/);
      const guestNum = guestsMatch ? parseInt(guestsMatch[0], 10) : 1;
      totalGuests += guestNum > 0 ? guestNum : 1;
    });

    const avgValue = totalGuests > 0 ? Math.round(totalValue / totalGuests) : totalValue;

    return {
      totalValue,
      avgValue,
      totalGuests,
      confirmedCount: confirmed.length
    };
  }, [inquiries]);

  // Dynamic breakdown of realized revenue from inquiries with 'Booking Confirmed' status
  const confirmedRevenueBreakdown = useMemo(() => {
    const confirmed = (inquiries || []).filter(inq => {
      const s = String(inq.status || '').toLowerCase().trim();
      return s === 'booking confirmed' || s === 'confirmed';
    });

    let totalRevenue = 0;
    const destMap = {};

    confirmed.forEach(inq => {
      const dest = inq.destination && inq.destination !== 'Select Destination' 
        ? inq.destination 
        : 'Bespoke Private Journey';
      const price = (inq.planPrice != null && !isNaN(inq.planPrice) && Number(inq.planPrice) > 0)
        ? Number(inq.planPrice)
        : getDestinationPrice(dest, trips);

      totalRevenue += price;

      if (!destMap[dest]) {
        destMap[dest] = {
          destination: dest,
          revenue: 0,
          count: 0
        };
      }
      destMap[dest].revenue += price;
      destMap[dest].count += 1;
    });

    const sorted = Object.values(destMap).sort((a, b) => b.revenue - a.revenue);

    const items = sorted.map(item => {
      const percentage = totalRevenue > 0 ? Math.round((item.revenue / totalRevenue) * 100) : 0;
      return {
        ...item,
        percentage
      };
    });

    return {
      totalRevenue,
      totalCount: confirmed.length,
      items,
      topDestination: items[0] || null
    };
  }, [inquiries, trips]);

  // Dynamic Inquiries Trend Chart Data (Monthly vs Weekly)
  const chartTrendData = useMemo(() => {
    const currentYear = new Date().getFullYear();

    if (chartTimeframe === 'monthly') {
      const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const months = monthNames.map((name, index) => ({
        label: name,
        fullLabel: `${name} ${currentYear}`,
        monthIndex: index,
        count: 0,
        value: 0
      }));

      (inquiries || []).forEach(inq => {
        const d = inq.rawCreatedAt ? new Date(inq.rawCreatedAt) : new Date();
        const m = d.getMonth();
        const val = Number(inq.planPrice || inq.budgetUsd || 0);
        if (m >= 0 && m < 12) {
          months[m].count += 1;
          months[m].value += val;
        }
      });

      const maxCount = Math.max(...months.map(m => m.count), 1);
      const busiest = [...months].filter(m => m.count > 0).sort((a, b) => b.count - a.count)[0] || null;

      return {
        data: months,
        maxCount,
        busiest,
        isWeekly: false
      };
    } else {
      // Weekly timeframe: Recent 8 weeks ending on current day
      const weeks = [];
      const now = new Date();
      const currentDay = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);

      for (let i = 7; i >= 0; i--) {
        const end = new Date(currentDay.getTime() - i * 7 * 24 * 60 * 60 * 1000);
        const start = new Date(end.getTime() - 6 * 24 * 60 * 60 * 1000);
        start.setHours(0, 0, 0, 0);

        const formatShort = (date) => date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        const label = i === 0 ? 'This Wk' : i === 1 ? 'Last Wk' : `Wk -${i}`;
        const rangeText = `${formatShort(start)} - ${formatShort(end)}`;

        weeks.push({
          label,
          rangeText,
          startTime: start.getTime(),
          endTime: end.getTime(),
          count: 0,
          value: 0
        });
      }

      (inquiries || []).forEach(inq => {
        const time = inq.rawCreatedAt ? new Date(inq.rawCreatedAt).getTime() : Date.now();
        const val = Number(inq.planPrice || inq.budgetUsd || 0);

        const targetWeek = weeks.find(w => time >= w.startTime && time <= w.endTime);
        if (targetWeek) {
          targetWeek.count += 1;
          targetWeek.value += val;
        } else if (time > weeks[weeks.length - 1].endTime) {
          weeks[weeks.length - 1].count += 1;
          weeks[weeks.length - 1].value += val;
        }
      });

      const maxCount = Math.max(...weeks.map(w => w.count), 1);
      const busiest = [...weeks].filter(w => w.count > 0).sort((a, b) => b.count - a.count)[0] || null;

      return {
        data: weeks,
        maxCount,
        busiest,
        isWeekly: true
      };
    }
  }, [inquiries, chartTimeframe]);

  const handleExportNewsletterCSV = () => {
    const subscribers = inquiries.filter(inq => inq.newsletterSubscribed !== false);
    const headers = ['Full Name', 'Email Address', 'Phone', 'Desired Destination', 'Inquiry Date', 'Status'];
    const rows = subscribers.map(inq => [
      `"${inq.traveler}"`,
      `"${inq.email}"`,
      `"${inq.phone || ''}"`,
      `"${inq.destination || ''}"`,
      `"${inq.dates || ''}"`,
      `"${inq.status || ''}"`
    ]);
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `zentrevo_newsletter_leads_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast(`Exported ${subscribers.length} leads for Newsletter!`);
  };

  const showToast = (msg, tone = 'success', durationMs) => {
    setToastMessage(msg);
    setToastTone(tone === 'warning' ? 'warning' : 'success');
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    const ms = durationMs ?? (tone === 'warning' ? 7000 : 3500);
    toastTimerRef.current = setTimeout(() => setToastMessage(''), ms);
  };

  const openSeoPreview = ({ title, slug, kind, cloudSaved }) => {
    const cleanSlug = String(slug || '').trim();
    if (!cleanSlug) return;
    const path = kind === 'journal' ? `/journal/${cleanSlug}` : `/destinations/${cleanSlug}`;
    setSeoPreview({
      title: title || cleanSlug,
      slug: cleanSlug,
      kind: kind === 'journal' ? 'journal' : 'destination',
      path,
      url: `https://www.zentrevo.in${path}`,
      cloudSaved: !!cloudSaved
    });
  };

  // ─── NEWSLETTER STUDIO STATE & DISPATCH HANDLERS ─────────────────────────
  const [newsletterTemplate, setNewsletterTemplate] = useState({
    subject: 'Zentrevo Private Journal: Autumn Escapes & Villa Privileges',
    issueTag: 'The Private Journal • Edition 14',
    headline: 'Sublime Sanctuaries: Unhurried Stays from the Amalfi Coast to the Swiss Alps',
    editorialText: `Dear Traveller,\n\nAs the autumn light softens across Europe, we have secured private charter availability and premier villa buyouts across our most sought-after destinations.\n\nWhether you desire an unhurried morning overlooking Positano's cliffside or a secluded alpine wellness retreat in Zermatt, our concierge team is standing by to customize every moment to your exact cadence.`,
    pullQuote: 'True luxury is the quiet mastery of time, place, and absolute serenity.',
    featuredTripId: 1,
    perksText: 'Complimentary Riva yacht sunset charter, champagne welcome, and guaranteed early check-in.',
    ctaText: 'Inquire for Bespoke Reservation',
    ctaUrl: 'https://zentrevo.in/#booking'
  });
  const [previewDevice, setPreviewDevice] = useState('desktop'); // 'desktop' | 'mobile'
  const [previewPersona, setPreviewPersona] = useState('named'); // 'named' | 'anonymous'
  const [isSendingTest, setIsSendingTest] = useState(false);
  const [isBroadcasting, setIsBroadcasting] = useState(false);
  const [isRunningWeeklyCron, setIsRunningWeeklyCron] = useState(false);
  const [testEmailInput, setTestEmailInput] = useState('contact@zentrevo.in');
  const [showBroadcastConfirm, setShowBroadcastConfirm] = useState(false);

  // Weekly Schedule State
  const formatIstLabel = (timeStr = '15:30') => {
    const parts = String(timeStr || '15:30').split(':');
    const h = Number(parts[0]);
    const m = Number(parts[1] || 0);
    if (!Number.isFinite(h)) return '—';
    const ampm = h >= 12 ? 'PM' : 'AM';
    const h12 = h % 12 || 12;
    return `${h12}:${String(Number.isFinite(m) ? m : 0).padStart(2, '0')} ${ampm} IST`;
  };
  const normalizeAdminSchedule = (raw) => {
    const day = raw?.day || 'Monday';
    const tz = String(raw?.timezone || '').toLowerCase();
    const isIst = tz === 'asia/kolkata' || tz === 'ist' || tz === 'in';
    let time = String(raw?.time || '15:30');
    if (!isIst && raw?.time) {
      // Legacy Admin/local UTC values → IST for display
      const [uh, um] = time.split(':').map(Number);
      const total = ((((uh || 0) * 60 + (um || 0)) + 330) % (24 * 60) + 24 * 60) % (24 * 60);
      time = `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
    }
    const hh = String(Math.min(23, Math.max(0, parseInt(time.split(':')[0], 10) || 15))).padStart(2, '0');
    const mm = String(Math.min(59, Math.max(0, parseInt(time.split(':')[1], 10) || 0))).padStart(2, '0');
    const normalizedTime = `${hh}:${mm}`;
    return {
      day,
      time: normalizedTime,
      timezone: 'Asia/Kolkata',
      label: `Every ${day} at ${formatIstLabel(normalizedTime)}`
    };
  };
  const [newsletterSchedule, setNewsletterSchedule] = useState(() => {
    try {
      const saved = localStorage.getItem('zentrevo_newsletter_schedule');
      return normalizeAdminSchedule(
        saved ? JSON.parse(saved) : { day: 'Monday', time: '15:30', timezone: 'Asia/Kolkata' }
      );
    } catch {
      return normalizeAdminSchedule({ day: 'Monday', time: '15:30', timezone: 'Asia/Kolkata' });
    }
  });
  const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);
  const [editScheduleDay, setEditScheduleDay] = useState(newsletterSchedule.day);
  const [editScheduleTime, setEditScheduleTime] = useState(newsletterSchedule.time);

  // Total Newsletters Sent Counter (persisted and live-synced)
  const [totalNewslettersSent, setTotalNewslettersSent] = useState(() => {
    try {
      const saved = localStorage.getItem('zentrevo_newsletters_sent_count');
      const parsed = saved ? parseInt(saved, 10) : 1;
      // Clear out old demo fallback value (18) and default to 1
      if (parsed === 18 || isNaN(parsed) || parsed < 1) {
        localStorage.setItem('zentrevo_newsletters_sent_count', '1');
        return 1;
      }
      return parsed;
    } catch {
      return 1;
    }
  });

  // Sync newsletter schedule & sent count from Cloud (/api/newsletter?action=settings)
  useEffect(() => {
    let isMounted = true;
    const syncNewsletterSettings = async () => {
      try {
        const res = await fetch('/api/newsletter?action=settings', { cache: 'no-store' });
        if (!res.ok) return;
        const data = await res.json();
        if (!isMounted || !data?.success || !data?.settings) return;

        if (data.settings.schedule) {
          const normalized = normalizeAdminSchedule(data.settings.schedule);
          setNewsletterSchedule(normalized);
          setEditScheduleDay(normalized.day);
          setEditScheduleTime(normalized.time);
          try {
            localStorage.setItem('zentrevo_newsletter_schedule', JSON.stringify(normalized));
          } catch {}
        }

        if (typeof data.settings.sentCount === 'number') {
          setTotalNewslettersSent(data.settings.sentCount);
          try {
            localStorage.setItem('zentrevo_newsletters_sent_count', String(data.settings.sentCount));
          } catch {}
        }
      } catch {}
    };
    syncNewsletterSettings();
    return () => { isMounted = false; };
  }, []);

  // Sync newsletter count from inquiries table if broadcast records exist
  useEffect(() => {
    if (inquiries && inquiries.length > 0) {
      const dbBroadcasts = inquiries.filter(inq => 
        inq.status === 'Newsletter Broadcasted' || inq.status === 'Newsletter Sent'
      ).length;
      if (dbBroadcasts > 0) {
        setTotalNewslettersSent(prev => {
          const maxVal = Math.max(prev, dbBroadcasts);
          try { localStorage.setItem('zentrevo_newsletters_sent_count', String(maxVal)); } catch {}
          return maxVal;
        });
      }
    }
  }, [inquiries]);

  const handleSaveSchedule = async (e) => {
    if (e) e.preventDefault();
    // Persist IST time; cron matches this IST clock hour (e.g. 16:30 → sends 4:00–4:59 PM IST)
    const updated = normalizeAdminSchedule({
      day: editScheduleDay,
      time: editScheduleTime || '15:30',
      timezone: 'Asia/Kolkata'
    });
    setEditScheduleTime(updated.time);
    setNewsletterSchedule(updated);
    try {
      localStorage.setItem('zentrevo_newsletter_schedule', JSON.stringify(updated));
    } catch {}
    setIsScheduleModalOpen(false);

    try {
      const res = await fetch('/api/newsletter?action=settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ schedule: updated })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.cloudSaved) {
        showToast(`Schedule live: Every ${updated.day} ~${formatIstLabel(updated.time)} (that IST hour)`);
        return;
      }
    } catch {}
    showToast(`Schedule saved locally: Every ${updated.day} ~${formatIstLabel(updated.time)}`);
  };

  // Unified Directory of all Client Emails (Newsletter Subscribers + Inquiries Deduplicated)
  const unifiedEmails = useMemo(() => {
    const map = new Map();

    // 1. Ingest all booking inquiries
    inquiries.forEach((inq) => {
      const cleanEmail = String(inq.email || '').trim().toLowerCase();
      if (!cleanEmail || !cleanEmail.includes('@') || cleanEmail.includes('zentrevo.in')) return;

      map.set(cleanEmail, {
        email: cleanEmail,
        name: inq.traveler || 'Valued Guest',
        phone: inq.phone || '',
        destination: inq.destination || 'Custom Itinerary',
        planPrice: inq.planPrice || inq.budgetUsd || 0,
        isInquiry: true,
        isSubscriber: inq.newsletterSubscribed !== false,
        source: inq.newsletterSubscribed !== false ? 'Client & Subscriber' : 'Booking Inquiry',
        date: inq.dates || inq.time || 'Recent',
        status: inq.status || 'Active Client',
        inquiryId: inq.id
      });
    });

    // 2. Ingest dedicated newsletter subscribers
    newsletterSubscribers.forEach((sub) => {
      const cleanEmail = String(sub.email || '').trim().toLowerCase();
      if (!cleanEmail || !cleanEmail.includes('@') || cleanEmail.includes('zentrevo.in')) return;

      if (map.has(cleanEmail)) {
        const existing = map.get(cleanEmail);
        existing.isSubscriber = true;
        existing.source = 'Client & Subscriber';
        if (sub.name && sub.name !== 'Journal Subscriber' && sub.name !== 'Traveler' && (!existing.name || existing.name === 'Valued Guest')) {
          existing.name = sub.name;
        }
      } else {
        map.set(cleanEmail, {
          email: cleanEmail,
          name: sub.name || 'Journal Subscriber',
          phone: '',
          destination: 'The Private Journal',
          planPrice: 0,
          isInquiry: false,
          isSubscriber: true,
          source: sub.source || 'Newsletter Subscriber',
          date: sub.subscribed_at ? new Date(sub.subscribed_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'Recent',
          status: sub.is_active !== false ? 'Active Subscriber' : 'Unsubscribed',
          inquiryId: null
        });
      }
    });

    return Array.from(map.values());
  }, [inquiries, newsletterSubscribers]);

  const subscriberCount = useMemo(() => {
    return unifiedEmails.filter(u => u.isSubscriber).length;
  }, [unifiedEmails]);

  // Copy missing inquiries emails into newsletter_subscribers table if they don't already exist
  const handleSyncInquiriesToNewsletter = async () => {
    if (!supabase) {
      showToast('Supabase connection not active');
      return;
    }
    setIsSyncingEmails(true);
    try {
      // 1. Fetch current emails already in newsletter_subscribers
      const { data: existingSubs } = await supabase
        .from('newsletter_subscribers')
        .select('email');

      const existingSet = new Set((existingSubs || []).map(s => String(s.email || '').trim().toLowerCase()));

      // 2. Filter inquiries that are NOT in existingSet
      const toInsert = [];
      inquiries.forEach(inq => {
        const em = String(inq.email || '').trim().toLowerCase();
        if (em && em.includes('@') && !em.includes('zentrevo.in') && !existingSet.has(em)) {
          existingSet.add(em);
          toInsert.push({
            email: em,
            name: inq.traveler || 'Traveler',
            source: 'Inquiry Sync'
          });
        }
      });

      if (toInsert.length === 0) {
        showToast('All client emails already exist in newsletter table');
        setIsSyncingEmails(false);
        return;
      }

      const { error } = await supabase
        .from('newsletter_subscribers')
        .insert(toInsert.map((row) => ({
          ...row,
          is_active: true,
          subscribed_at: row.subscribed_at || new Date().toISOString()
        })));

      if (!error) {
        showToast(`Copied ${toInsert.length} new ${toInsert.length === 1 ? 'client email' : 'client emails'} to newsletter`);
        await fetchNewsletterSubscribers();
      } else {
        showToast(`Sync note: ${error.message}`);
      }
    } catch (err) {
      console.warn('Sync error:', err);
      showToast('Could not sync to newsletter table');
    } finally {
      setIsSyncingEmails(false);
    }
  };

  const handleExportUnifiedEmailsCSV = () => {
    const headers = ['Email Address', 'Name', 'Phone', 'Source', 'Newsletter Subscribed', 'Target Destination', 'Plan Price USD', 'Status', 'Date Joined'];
    const rows = unifiedEmails.map(u => [
      `"${u.email}"`,
      `"${u.name}"`,
      `"${u.phone || ''}"`,
      `"${u.source}"`,
      `"${u.isSubscriber ? 'Yes' : 'No'}"`,
      `"${u.destination}"`,
      `"${u.planPrice}"`,
      `"${u.status}"`,
      `"${u.date}"`
    ]);
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `zentrevo_clients_and_subscribers_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Exported complete clients directory CSV');
  };

  const selectedFeaturedTrip = useMemo(() => {
    return trips.find(t => String(t.id) === String(newsletterTemplate.featuredTripId)) || trips[0];
  }, [trips, newsletterTemplate.featuredTripId]);

  const parseNewsletterApiResponse = async (res) => {
    const contentType = String(res.headers.get('content-type') || '');
    if (!contentType.includes('application/json')) {
      const text = await res.text().catch(() => '');
      const looksHtml = /^\s*</.test(text);
      throw new Error(
        looksHtml
          ? 'Newsletter API returned a web page instead of JSON. Redeploy so /api/newsletter?action=broadcast is live.'
          : (text.slice(0, 180) || `Newsletter API failed (${res.status}).`)
      );
    }
    return res.json();
  };

  const handleSendTestEmail = async () => {
    if (!testEmailInput || !testEmailInput.includes('@')) {
      showToast('Please enter a valid email address for the test dispatch.');
      return;
    }
    setIsSendingTest(true);
    try {
      const res = await fetch('/api/newsletter?action=broadcast', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          isTest: true,
          testRecipient: testEmailInput,
          template: {
            ...newsletterTemplate,
            featuredTrip: selectedFeaturedTrip ? {
              title: selectedFeaturedTrip.title,
              image: selectedFeaturedTrip.image,
              location: selectedFeaturedTrip.location,
              price: formatPrice(selectedFeaturedTrip.price),
              duration: selectedFeaturedTrip.duration,
              description: selectedFeaturedTrip.description || selectedFeaturedTrip.highlights,
              perks: newsletterTemplate.perksText
            } : null
          }
        })
      });
      const data = await parseNewsletterApiResponse(res);
      if (res.ok && data.success) {
        setTotalNewslettersSent(prev => {
          const nextVal = prev + 1;
          try { localStorage.setItem('zentrevo_newsletters_sent_count', String(nextVal)); } catch {}
          return nextVal;
        });
        showToast(`Test dispatch successfully delivered to ${testEmailInput}`);
      } else {
        showToast(data.message || 'Failed to dispatch test email.');
      }
    } catch (err) {
      showToast(err.message || 'Error dispatching test email.');
    } finally {
      setIsSendingTest(false);
    }
  };

  const handleRunWeeklyCronNow = async () => {
    if (
      !window.confirm(
        `Send the automatic weekly newsletter now to all active subscribers?\n\nThis uses the weekly cron template (not the custom editor draft).`
      )
    ) {
      return;
    }
    setIsRunningWeeklyCron(true);
    try {
      const res = await fetch('/api/newsletter?action=cron&force=true', { cache: 'no-store' });
      const data = await parseNewsletterApiResponse(res);
      if (res.ok && data.success) {
        if (typeof data.count === 'number' && data.count > 0) {
          setTotalNewslettersSent((prev) => {
            const nextVal = prev + data.count;
            try { localStorage.setItem('zentrevo_newsletters_sent_count', String(nextVal)); } catch {}
            return nextVal;
          });
        }
        showToast(data.message || `Weekly cron sent to ${data.count || 0} readers.`);
      } else {
        showToast(data.message || 'Weekly cron did not send emails.');
      }
    } catch (err) {
      showToast(err.message || 'Error running weekly cron.');
    } finally {
      setIsRunningWeeklyCron(false);
    }
  };

  const handleBroadcastNewsletter = async () => {
    setShowBroadcastConfirm(false);
    setIsBroadcasting(true);
    try {
      const res = await fetch('/api/newsletter?action=broadcast', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          isTest: false,
          template: {
            ...newsletterTemplate,
            featuredTrip: selectedFeaturedTrip ? {
              title: selectedFeaturedTrip.title,
              image: selectedFeaturedTrip.image,
              location: selectedFeaturedTrip.location,
              price: formatPrice(selectedFeaturedTrip.price),
              duration: selectedFeaturedTrip.duration,
              description: selectedFeaturedTrip.description || selectedFeaturedTrip.highlights,
              perks: newsletterTemplate.perksText
            } : null
          }
        })
      });
      const data = await parseNewsletterApiResponse(res);
      if (res.ok && data.success) {
        const sent = data.count || subscriberCount || 1;
        setTotalNewslettersSent(prev => {
          const nextVal = typeof data.totalSentCount === 'number' ? data.totalSentCount : prev + sent;
          try { localStorage.setItem('zentrevo_newsletters_sent_count', String(nextVal)); } catch {}
          return nextVal;
        });
        showToast(data.message || `Dispatched to ${sent} subscribers!`);
      } else {
        showToast(data.message || 'Newsletter broadcast encountered an issue.');
      }
    } catch (err) {
      showToast(err.message || 'Error broadcasting newsletter.');
    } finally {
      setIsBroadcasting(false);
    }
  };

  const nationalTripsCount = useMemo(
    () => trips.filter(t => (t.region || 'international') === 'national').length,
    [trips]
  );
  const internationalTripsCount = useMemo(
    () => trips.filter(t => (t.region || 'international') === 'international').length,
    [trips]
  );

  // Filtered List
  const filteredTrips = useMemo(() => {
    return trips.filter((trip) => {
      const q = searchQuery.toLowerCase();
      const tripRegion = (trip.region || 'international').toLowerCase();
      const matchesRegion = selectedRegion === 'all' || tripRegion === selectedRegion;
      const matchesSearch = 
        trip.title.toLowerCase().includes(q) ||
        trip.location.toLowerCase().includes(q) ||
        (trip.badge && trip.badge.toLowerCase().includes(q));
      const matchesCategory = 
        selectedCategory === 'All' || 
        trip.category === selectedCategory || 
        trip.badge === selectedCategory;
      return matchesRegion && matchesSearch && matchesCategory;
    });
  }, [trips, searchQuery, selectedCategory, selectedRegion]);

  const handleOpenAdd = () => {
    setModalMode('add');
    setEditingTripId(null);
    setFormData({
      ...emptyForm,
      region: selectedRegion === 'national' ? 'national' : 'international',
      price: formatEditableAdminPrice('$2,500', currency, exchangeRates)
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (trip) => {
    setModalMode('edit');
    setEditingTripId(trip.id);
    const tripLinks = Array.isArray(trip.externalLinks)
      ? trip.externalLinks.map((l) => ({
          label: l?.label || l?.title || '',
          url: l?.url || l?.href || ''
        }))
      : [];
    setFormData({
      title: trip.title || '',
      slug: trip.slug || getDestinationSlug(trip) || '',
      location: trip.location || '',
      state: trip.state || '',
      region: trip.region || 'international',
      badge: trip.badge || 'Luxury Escapes',
      tagColor: trip.tagColor || 'bg-stone-900 text-white',
      price: formatEditableAdminPrice(trip.price || '$2,500', currency, exchangeRates),
      duration: trip.duration || '7 Days / 6 Nights',
      rating: trip.rating !== undefined ? trip.rating : 4.95,
      reviews: trip.reviews !== undefined ? trip.reviews : 120,
      category: trip.category || 'Luxury Escapes',
      image: trip.image || '',
      description: trip.description || '',
      highlights: Array.isArray(trip.highlights) ? trip.highlights.join(', ') : (trip.highlights || ''),
      externalLinks: tripLinks,
      status: trip.status || 'Live',
      lat: trip.lat || '',
      lng: trip.lng || '',
      mapX: trip.mapX || '',
      mapY: trip.mapY || ''
    });
    setIsModalOpen(true);
  };

  const handleSaveTrip = async (e) => {
    e.preventDefault();
    const highlightsList = typeof formData.highlights === 'string' 
      ? formData.highlights.split(',').map(s => s.trim()).filter(Boolean)
      : formData.highlights;

    const externalLinks = (Array.isArray(formData.externalLinks) ? formData.externalLinks : [])
      .map((l) => {
        const url = String(l?.url || '').trim();
        if (!url) return null;
        const href = /^https?:\/\//i.test(url) ? url : `https://${url}`;
        const label = String(l?.label || '').trim() || href;
        return { label, url: href };
      })
      .filter(Boolean);

    const parsedRating = parseFloat(formData.rating) || 4.95;
    const parsedReviews = parseInt(formData.reviews, 10) || 0;
    const storedPrice = formatStoredAdminPrice(formData.price, currency);

    // Strip direction characters like "° N" / "° W" cleanly before persisting numeric lat/lng
    const parseSignedCoord = (rawCoord) => {
      if (!rawCoord) return '';
      const str = String(rawCoord).trim();
      const numMatch = str.match(/-?[0-9]+(?:\.[0-9]+)?/);
      if (!numMatch) return '';
      const val = Math.abs(parseFloat(numMatch[0]));
      const signed = (/[SW]/i.test(str) || str.startsWith('-')) ? -val : val;
      return String(signed);
    };

    // Auto-resolve coordinates for National & International trips if not manually set
    let geoCoords = {};
    if (formData.region === 'national') {
      const resolved = resolveIndiaCoordinates(
        formData.location, 
        formData.title, 
        formData.lat, 
        formData.lng, 
        formData.mapX, 
        formData.mapY,
        formData.state
      );
      const [rawLat = '', rawLng = ''] = (resolved.coordinates || '').split('/');
      geoCoords = {
        mapX: resolved.mapX,
        mapY: resolved.mapY,
        lat: parseSignedCoord(formData.lat || rawLat),
        lng: parseSignedCoord(formData.lng || rawLng),
        state: formData.state || resolved.state,
        shortTitle: resolved.shortTitle
      };
    } else {
      const resolved = resolveWorldCoordinates(
        formData.location,
        formData.title,
        formData.lat,
        formData.lng,
        formData.mapX,
        formData.mapY
      );
      const [rawLat = '', rawLng = ''] = (resolved.coordinates || '').split('/');
      geoCoords = {
        mapX: formData.mapX ? parseInt(formData.mapX, 10) : resolved.mapX,
        mapY: formData.mapY ? parseInt(formData.mapY, 10) : resolved.mapY,
        lat: parseSignedCoord(formData.lat || rawLat),
        lng: parseSignedCoord(formData.lng || rawLng),
        country: resolved.country,
        shortTitle: resolved.shortTitle
      };
    }

    // Auto-translate card fields into en/zh/es/ar so visitors in any language see translated content
    let autoTranslations = null;
    try {
      const trRes = await fetch('/api/translate-trip', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          trip: {
            title: formData.title,
            location: formData.location,
            badge: formData.badge,
            category: formData.category,
            duration: formData.duration,
            description: formData.description,
            highlights: highlightsList
          }
        })
      });
      if (trRes.ok) {
        const trData = await trRes.json();
        if (trData?.success && trData?.translations) {
          autoTranslations = trData.translations;
        }
      }
    } catch {}

    const finalSlug = (formData.slug || '').trim() 
      ? slugify(formData.slug) 
      : getDestinationSlug(formData);

    let updatedTrips;
    const isAdding = modalMode === 'add';
    if (isAdding) {
      const newTrip = {
        ...formData,
        ...geoCoords,
        slug: finalSlug,
        price: storedPrice,
        baseCurrency: currency,
        id: Date.now(),
        rating: parsedRating,
        reviews: parsedReviews,
        highlights: highlightsList,
        externalLinks,
        ...(autoTranslations ? { translations: autoTranslations } : {})
      };
      updatedTrips = [newTrip, ...trips];
    } else {
      updatedTrips = trips.map(t => t.id === editingTripId ? {
        ...t,
        ...formData,
        ...geoCoords,
        slug: finalSlug,
        price: storedPrice,
        baseCurrency: currency,
        rating: parsedRating,
        reviews: parsedReviews,
        highlights: highlightsList,
        externalLinks,
        ...(autoTranslations ? { translations: autoTranslations } : {})
      } : t);
    }

    setCatalogCloudState('syncing');
    const persistResult = await saveActiveDestinations(updatedTrips);
    setCatalogCloudState(persistResult.cloudSaved ? 'synced' : 'local');
    const actionLabel = isAdding ? `Created & published "${formData.title}"` : `Updated "${formData.title}"`;
    if (persistResult.cloudSaved) {
      setTrips(updatedTrips);
      setIsModalOpen(false);
      showToast(`${actionLabel} • Synced to Cloud • SEO notified`);
      openSeoPreview({
        title: formData.title,
        slug: finalSlug,
        kind: 'destination',
        cloudSaved: true
      });
    } else {
      showToast(
        `NOT published — "${formData.title}" was NOT saved to cloud. Public visitors will not see this change. ${persistResult.message || ''}`.trim(),
        'warning'
      );
    }
  };

  const handleDeleteTrip = async (id, title) => {
    if (window.confirm(`Are you sure you want to remove "${title}" from the public catalogue?`)) {
      const previous = trips;
      const updatedTrips = trips.filter(t => t.id !== id);
      setCatalogCloudState('syncing');
      const persistResult = await saveActiveDestinations(updatedTrips);
      setCatalogCloudState(persistResult.cloudSaved ? 'synced' : 'local');
      if (persistResult.cloudSaved) {
        setTrips(updatedTrips);
        showToast(`Removed "${title}" • Cloud Updated`);
      } else {
        setTrips(previous);
        showToast(`NOT published — "${title}" was NOT removed from cloud. ${persistResult.message || ''}`.trim(), 'warning');
      }
    }
  };

  const handleDuplicateTrip = async (trip) => {
    const copy = {
      ...trip,
      id: Date.now(),
      title: `${trip.title} (Bespoke Edition)`,
      slug: trip.slug ? `${trip.slug}-copy` : undefined
    };
    const updatedTrips = [copy, ...trips];
    setCatalogCloudState('syncing');
    const persistResult = await saveActiveDestinations(updatedTrips);
    setCatalogCloudState(persistResult.cloudSaved ? 'synced' : 'local');
    if (persistResult.cloudSaved) {
      setTrips(updatedTrips);
      showToast(`Duplicated "${trip.title}" • Cloud Synced • SEO notified`);
      const dupSlug = copy.slug || getDestinationSlug(copy);
      openSeoPreview({
        title: copy.title,
        slug: dupSlug,
        kind: 'destination',
        cloudSaved: true
      });
    } else {
      showToast(`NOT published — duplicate of "${trip.title}" was NOT saved to cloud.`, 'warning');
    }
  };

  const handleResetTrips = async () => {
    if (window.confirm('Reset all itinerary cards to original curated catalog defaults? Any custom cards will be cleared.')) {
      setCatalogCloudState('syncing');
      const resetResult = await resetActiveDestinations();
      setCatalogCloudState(resetResult.cloudReset ? 'synced' : 'local');
      if (resetResult.cloudReset) {
        setTrips(initialDestinations);
        showToast('Restored default itinerary cards • Cloud Synced');
      } else {
        showToast('Reset NOT published — cloud sync failed. Catalog unchanged for public visitors.', 'warning');
      }
    }
  };

  // ─── BLOG / JOURNAL CMS HANDLERS ───────────────────────────────────────────
  const resetStoryKeywordLink = () => {
    setStoryKeywordLink({
      keyword: '',
      url: '',
      selectionStart: null,
      selectionEnd: null
    });
  };

  const captureStorySelection = () => {
    const el = blogContentTextareaRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    if (typeof start !== 'number' || typeof end !== 'number' || end <= start) return;
    const selected = String(blogFormData.content || '').slice(start, end);
    if (!selected.trim()) return;
    setStoryKeywordLink((prev) => ({
      ...prev,
      keyword: selected,
      selectionStart: start,
      selectionEnd: end
    }));
  };

  const handleInsertStoryKeywordLink = () => {
    const keyword = String(storyKeywordLink.keyword || '').trim();
    const url = String(storyKeywordLink.url || '').trim();
    if (!keyword) {
      showToast('Select or type a keyword from the story paragraphs first.');
      return;
    }
    if (!url) {
      showToast('Enter a URL to attach to that keyword.');
      return;
    }

    const nextContent = insertKeywordLink(blogFormData.content, {
      keyword,
      url,
      selectionStart: storyKeywordLink.selectionStart,
      selectionEnd: storyKeywordLink.selectionEnd
    });
    setBlogFormData({ ...blogFormData, content: nextContent });
    resetStoryKeywordLink();
    showToast(`Linked “${keyword}” in the story.`);

    // Restore focus near the inserted markdown
    requestAnimationFrame(() => {
      const el = blogContentTextareaRef.current;
      if (!el) return;
      el.focus();
      const href = normalizeHref(url);
      const markdown = `[${keyword}](${href})`;
      const pos = nextContent.indexOf(markdown);
      if (pos >= 0) {
        const caret = pos + markdown.length;
        el.setSelectionRange(caret, caret);
      }
    });
  };

  const handleOpenAddBlogModal = () => {
    setBlogModalMode('add');
    setEditingArticleId(null);
    setBlogFormData({
      ...initialBlogForm,
      slug: '',
      date: new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
    });
    resetStoryKeywordLink();
    setIsBlogModalOpen(true);
  };

  const handleOpenEditBlogModal = (article) => {
    setBlogModalMode('edit');
    setEditingArticleId(article.id);
    resetStoryKeywordLink();
    const contentText = Array.isArray(article.content) ? article.content.join('\n\n') : (article.content || '');
    const highlightsText = Array.isArray(article.highlights) ? article.highlights.join('\n') : (article.highlights || '');
    const links = Array.isArray(article.externalLinks)
      ? article.externalLinks.map((l) => ({
          label: l?.label || l?.title || '',
          url: l?.url || l?.href || ''
        }))
      : [];

    setBlogFormData({
      title: article.title || '',
      slug: article.slug || getBlogSlug(article) || '',
      destination: article.destination || '',
      category: article.category || 'Adventure & Seclusion',
      date: article.date || new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }),
      readTime: article.readTime || '5 min read',
      image: article.image || '',
      imageAlt: article.imageAlt || '',
      authorName: article.author?.name || 'Elena Rostova',
      authorRole: article.author?.role || 'Private Expedition Curator',
      authorAvatar: article.author?.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80',
      pullQuote: article.pullQuote || '',
      excerpt: article.excerpt || '',
      content: contentText,
      highlights: highlightsText,
      externalLinks: links
    });
    setIsBlogModalOpen(true);
  };

  const handleSaveBlog = async (e) => {
    e.preventDefault();
    if (!blogFormData.title.trim()) {
      showToast('Please provide an article title.');
      return;
    }

    const contentParagraphs = blogFormData.content
      ? blogFormData.content.split(/\n+/).map(p => p.trim()).filter(Boolean)
      : [];

    const highlightsList = blogFormData.highlights
      ? blogFormData.highlights.split(/\n|,/).map(h => h.trim()).filter(Boolean)
      : [];

    const externalLinks = (Array.isArray(blogFormData.externalLinks) ? blogFormData.externalLinks : [])
      .map((l) => {
        const url = String(l?.url || '').trim();
        if (!url) return null;
        const href = /^https?:\/\//i.test(url) ? url : `https://${url}`;
        const label = String(l?.label || '').trim() || href;
        return { label, url: href };
      })
      .filter(Boolean);

    const finalSlug = slugify(blogFormData.slug || getBlogSlug(blogFormData) || blogFormData.title);

    const articlePayload = {
      id: blogModalMode === 'edit' && editingArticleId ? editingArticleId : Date.now(),
      slug: finalSlug,
      title: blogFormData.title.trim(),
      destination: blogFormData.destination.trim() || 'Global Expedition',
      category: blogFormData.category || 'Adventure & Seclusion',
      date: blogFormData.date || new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }),
      readTime: blogFormData.readTime || '5 min read',
      image: blogFormData.image || 'https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=720&q=75',
      imageAlt: blogFormData.imageAlt || `${blogFormData.title} - Zentrevo Journal`,
      author: {
        name: blogFormData.authorName || 'Elena Rostova',
        role: blogFormData.authorRole || 'Private Expedition Curator',
        avatar: blogFormData.authorAvatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80'
      },
      pullQuote: blogFormData.pullQuote || '',
      excerpt: blogFormData.excerpt || '',
      content: contentParagraphs.length > 0 ? contentParagraphs : [blogFormData.excerpt || 'Bespoke narrative from Zentrevo private curators.'],
      highlights: highlightsList,
      externalLinks
    };

    let updated;
    if (blogModalMode === 'add') {
      updated = [articlePayload, ...articles];
    } else {
      updated = articles.map(a => a.id === editingArticleId ? { ...a, ...articlePayload } : a);
    }

    setBlogCloudState('syncing');

    const result = await saveActiveBlogArticles(updated);
    setBlogCloudState(result.cloudSaved ? 'synced' : 'local');
    const actionLabel = blogModalMode === 'add' ? `Published "${articlePayload.title}"` : `Updated "${articlePayload.title}"`;
    if (result.cloudSaved) {
      setArticles(updated);
      setIsBlogModalOpen(false);
      showToast(`${actionLabel} • Synced to Cloud • SEO notified`);
      openSeoPreview({
        title: articlePayload.title,
        slug: finalSlug,
        kind: 'journal',
        cloudSaved: true
      });
    } else {
      showToast(
        `NOT published — "${articlePayload.title}" was NOT saved to cloud. Public visitors will not see this change. ${result.message || ''}`.trim(),
        'warning'
      );
    }
  };

  const handleDeleteBlog = async (id, title) => {
    if (window.confirm(`Are you sure you want to remove "${title}" from the Private Journal?`)) {
      const previous = articles;
      const updated = articles.filter(a => a.id !== id);
      setBlogCloudState('syncing');
      const result = await saveActiveBlogArticles(updated);
      setBlogCloudState(result.cloudSaved ? 'synced' : 'local');
      if (result.cloudSaved) {
        setArticles(updated);
        showToast(`Removed "${title}" • Cloud Synced`);
      } else {
        setArticles(previous);
        showToast(`NOT published — "${title}" was NOT removed from cloud.`, 'warning');
      }
    }
  };

  const handleDuplicateBlog = async (article) => {
    const copy = {
      ...article,
      id: Date.now(),
      title: `${article.title} (Curator's Cut)`,
      slug: article.slug ? `${article.slug}-copy` : undefined
    };
    const updated = [copy, ...articles];
    setBlogCloudState('syncing');
    const result = await saveActiveBlogArticles(updated);
    setBlogCloudState(result.cloudSaved ? 'synced' : 'local');
    if (result.cloudSaved) {
      setArticles(updated);
      showToast(`Duplicated "${article.title}" • Cloud Synced • SEO notified`);
      openSeoPreview({
        title: copy.title,
        slug: copy.slug || getBlogSlug(copy),
        kind: 'journal',
        cloudSaved: true
      });
    } else {
      showToast(`NOT published — duplicate of "${article.title}" was NOT saved to cloud.`, 'warning');
    }
  };

  const handleResetBlogs = async () => {
    if (window.confirm('Reset all Journal articles to original curated editorial defaults? Any custom articles will be restored.')) {
      setBlogCloudState('syncing');
      const result = await resetActiveBlogArticles();
      setBlogCloudState(result.cloudReset ? 'synced' : 'local');
      if (result.cloudReset) {
        setArticles(initialBlogArticles);
        showToast('Restored default Journal articles • Cloud Synced');
      } else {
        showToast('Reset NOT published — cloud sync failed. Public journal unchanged.', 'warning');
      }
    }
  };

  const handleOpenAddPartner = () => {
    setPartnerModalMode('add');
    setEditingPartnerId(null);
    setPartnerFormData({ ...initialPartnerForm });
    setPartnerLogoInputMode('upload');
    setIsPartnerModalOpen(true);
  };

  const handleOpenEditPartner = (partner) => {
    setPartnerModalMode('edit');
    setEditingPartnerId(partner.id);
    setPartnerFormData({
      name: partner.name || '',
      tagline: partner.tagline || '',
      logo: partner.logo || '',
      website: partner.website || '',
      active: partner.active !== false
    });
    // Prefer URL mode when an external http(s) logo is already set
    const logo = String(partner.logo || '');
    setPartnerLogoInputMode(logo.startsWith('http') && !logo.includes('zentrevo-catalog') ? 'url' : 'upload');
    setIsPartnerModalOpen(true);
  };

  const handleSavePartner = async (e) => {
    e.preventDefault();
    if (!partnerFormData.name.trim()) {
      alert('Partner name is required.');
      return;
    }

    const website = String(partnerFormData.website || '').trim();
    const normalizedWebsite = website
      ? (/^https?:\/\//i.test(website) ? website : `https://${website}`)
      : '';

    const entry = {
      id: partnerModalMode === 'edit' && editingPartnerId ? editingPartnerId : Date.now(),
      name: partnerFormData.name.trim(),
      tagline: partnerFormData.tagline.trim(),
      logo: partnerFormData.logo.trim(),
      website: normalizedWebsite,
      active: partnerFormData.active !== false
    };

    let updated;
    if (partnerModalMode === 'edit') {
      updated = partners.map((p) => (p.id === editingPartnerId ? entry : p));
    } else {
      updated = [entry, ...partners];
    }

    setPartnersCloudState('syncing');
    const result = await saveActivePartners(updated);
    setPartnersCloudState(result.cloudSaved ? 'synced' : 'local');
    if (result.cloudSaved) {
      setPartners(updated);
      setIsPartnerModalOpen(false);
      showToast(`${partnerModalMode === 'add' ? 'Added' : 'Updated'} "${entry.name}" • Cloud Synced`);
    } else {
      showToast(`NOT published — "${entry.name}" was NOT saved to cloud. ${result.message || ''}`.trim(), 'warning');
    }
  };

  const handleDeletePartner = async (id, name) => {
    if (!window.confirm(`Remove partner "${name}" from the homepage carousel?`)) return;
    const previous = partners;
    const updated = partners.filter((p) => p.id !== id);
    setPartnersCloudState('syncing');
    const result = await saveActivePartners(updated);
    setPartnersCloudState(result.cloudSaved ? 'synced' : 'local');
    if (result.cloudSaved) {
      setPartners(updated);
      showToast(`Removed "${name}" • Cloud Synced`);
    } else {
      setPartners(previous);
      showToast(`NOT published — "${name}" was NOT removed from cloud.`, 'warning');
    }
  };

  const handleMovePartner = async (index, direction) => {
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= partners.length) return;
    const previous = partners;
    const updated = [...partners];
    const [item] = updated.splice(index, 1);
    updated.splice(nextIndex, 0, item);
    setPartnersCloudState('syncing');
    const result = await saveActivePartners(updated);
    setPartnersCloudState(result.cloudSaved ? 'synced' : 'local');
    if (result.cloudSaved) {
      setPartners(updated);
      showToast(`Reordered "${item.name}" • Homepage carousel updated`);
    } else {
      setPartners(previous);
      showToast(`NOT published — reorder of "${item.name}" was NOT saved to cloud.`, 'warning');
    }
  };

  const handleResetPartners = async () => {
    if (!window.confirm('Reset all partners to the dummy curated defaults?')) return;
    setPartnersCloudState('syncing');
    const result = await resetActivePartners();
    setPartnersCloudState(result.cloudReset ? 'synced' : 'local');
    if (result.cloudReset) {
      setPartners(initialPartners);
      showToast('Restored default partners • Cloud Synced');
    } else {
      showToast('Reset NOT published — cloud sync failed. Public partners unchanged.', 'warning');
    }
  };

  return (
    <div className="min-h-screen bg-[#fcfbf9] text-stone-900 font-sans-clean antialiased selection:bg-stone-900 selection:text-white flex">
      
      {/* ─── 1. FIXED LEFT PANEL (Desktop fixed, Mobile Slide-out Drawer) ─────── */}
      {mobileMenuOpen && (
        <div 
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 z-40 bg-stone-950/40 backdrop-blur-xs lg:hidden transition-opacity"
        />
      )}

      <aside className={`fixed inset-y-0 left-0 z-50 w-60 max-w-[85vw] bg-white border-r border-stone-200/90 p-4 sm:p-5 flex flex-col justify-between transition-transform duration-300 lg:translate-x-0 ${
        mobileMenuOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'
      }`}>
        
        <div className="space-y-6">
          {/* Top Brand Identity */}
          <div className="flex items-center justify-between pb-4 border-b border-stone-100">
            <div className="flex items-center gap-2">
              <img 
                src="/zentrevo-logo.png" 
                alt="Zentrevo Curated Journeys" 
                className="h-8 w-auto object-contain"
              />
              <span className="text-[8px] uppercase tracking-widest font-bold text-stone-600 bg-stone-100 px-2 py-0.5 rounded-md">
                Admin
              </span>
            </div>
            
            <button 
              onClick={() => setMobileMenuOpen(false)}
              className="lg:hidden p-1.5 rounded-lg text-stone-400 hover:text-stone-900"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Navigation Panel */}
          <div className="space-y-1.5">
            <p className="text-[10px] uppercase font-bold tracking-widest text-stone-600 px-2.5 mb-2">
              {isSalesRole ? 'Sales Portal' : 'Management Suite'}
            </p>

            {!isSalesRole && (
              <>
                {/* Panel Tab 1: Performance Ledger (Default for Admin) */}
                <button
                  onClick={() => {
                    setActiveTab('analytics');
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    activeTab === 'analytics'
                      ? 'bg-stone-950 text-white shadow-sm font-bold'
                      : 'text-stone-700 hover:text-stone-950 hover:bg-stone-100'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <TrendingUp className="w-4 h-4" />
                    <span>Performance</span>
                  </div>
                  <span className={`w-2 h-2 rounded-full ${activeTab === 'analytics' ? 'bg-amber-400' : 'bg-stone-300'}`}></span>
                </button>

                {/* Panel Tab 2: Itinerary Cards */}
                <button
                  onClick={() => {
                    setActiveTab('itineraries');
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    activeTab === 'itineraries'
                      ? 'bg-stone-950 text-white shadow-sm font-bold'
                      : 'text-stone-700 hover:text-stone-950 hover:bg-stone-100'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <Layers className="w-4 h-4" />
                    <span>Cards</span>
                  </div>
                  <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                    activeTab === 'itineraries' ? 'bg-white/20 text-white' : 'bg-stone-100 text-stone-700'
                  }`}>
                    {trips.length}
                  </span>
                </button>

                {/* Panel Tab 3: Journal & Stories CMS */}
                <button
                  onClick={() => {
                    setActiveTab('blogs');
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    activeTab === 'blogs'
                      ? 'bg-stone-950 text-white shadow-sm font-bold'
                      : 'text-stone-700 hover:text-stone-950 hover:bg-stone-100'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <BookOpen className="w-4 h-4" />
                    <span>Journal CMS</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                      activeTab === 'blogs' ? 'bg-amber-400 text-stone-950' : 'bg-stone-100 text-stone-700'
                    }`}>
                      {articles.length}
                    </span>
                  </div>
                </button>

                {/* Panel Tab: Partners CMS */}
                <button
                  onClick={() => {
                    setActiveTab('partners');
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    activeTab === 'partners'
                      ? 'bg-stone-950 text-white shadow-sm font-bold'
                      : 'text-stone-700 hover:text-stone-950 hover:bg-stone-100'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <Handshake className="w-4 h-4" />
                    <span>Partners</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                      activeTab === 'partners' ? 'bg-amber-400 text-stone-950' : 'bg-stone-100 text-stone-700'
                    }`}>
                      {partners.length}
                    </span>
                  </div>
                </button>

                {/* Panel Tab 4: Guest Inquiries */}
                <button
                  onClick={() => {
                    setActiveTab('inquiries');
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    activeTab === 'inquiries'
                      ? 'bg-stone-950 text-white shadow-sm font-bold'
                      : 'text-stone-700 hover:text-stone-950 hover:bg-stone-100'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <Mail className="w-4 h-4" />
                    <span>Inquiries</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                      activeTab === 'inquiries' ? 'bg-white/20 text-white' : 'bg-stone-200 text-stone-800'
                    }`}>
                      {isLoadingInquiries && inquiries.length === 0 ? '·' : inquiries.length}
                    </span>
                    <span className="w-2 h-2 rounded-full bg-emerald-600 animate-pulse"></span>
                  </div>
                </button>

                {/* Panel Tab 4: Newsletter */}
                <button
                  onClick={() => {
                    setActiveTab('newsletter');
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    activeTab === 'newsletter'
                      ? 'bg-stone-950 text-white shadow-sm font-bold'
                      : 'text-stone-700 hover:text-stone-950 hover:bg-stone-100'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <Send className="w-4 h-4" />
                    <span>Newsletter</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                      activeTab === 'newsletter' ? 'bg-amber-400 text-stone-950' : 'bg-amber-100 text-amber-900'
                    }`}>
                      {subscriberCount}
                    </span>
                  </div>
                </button>
              </>
            )}

            {/* Panel Tab 5: Emails (Accessible to Sales & Admin) */}
            <button
              onClick={() => {
                setActiveTab('emails');
                setMobileMenuOpen(false);
              }}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                activeTab === 'emails'
                  ? 'bg-stone-950 text-white shadow-sm font-bold'
                  : 'text-stone-700 hover:text-stone-950 hover:bg-stone-100'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <AtSign className="w-4 h-4" />
                <span>Emails</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                  activeTab === 'emails' ? 'bg-amber-400 text-stone-950' : 'bg-stone-100 text-stone-700'
                }`}>
                  {unifiedEmails.length}
                </span>
              </div>
            </button>
          </div>
        </div>

        {/* Bottom Actions: Public Site Link & Role Info */}
        <div className="pt-4 border-t border-stone-100 space-y-2.5">
          <button
            onClick={onExit}
            className="w-full py-2 px-3 rounded-xl border border-stone-200 bg-stone-50 hover:bg-stone-100 text-xs font-semibold text-stone-800 flex items-center justify-between transition-all cursor-pointer"
          >
            <div className="flex items-center gap-2">
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Public Site</span>
            </div>
            <ArrowUpRight className="w-3.5 h-3.5 text-stone-400" />
          </button>

          <div className="flex items-center gap-2.5 p-2 rounded-xl bg-stone-50 border border-stone-100">
            <div className={`w-7 h-7 rounded-lg font-bold flex items-center justify-center text-[10px] ${
              isSalesRole ? 'bg-amber-400 text-stone-950 font-black' : 'bg-stone-950 text-white'
            }`}>
              {isSalesRole ? 'SL' : 'AD'}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5">
                <p className="text-xs font-bold text-stone-900 truncate">
                  {isSalesRole ? 'Sales Team' : 'Admin'}
                </p>
                {isSalesRole && (
                  <span className="text-[9px] bg-amber-100 text-amber-900 font-bold px-1.5 py-0.2 rounded">
                    Sales
                  </span>
                )}
              </div>
              <p className="text-[9px] text-stone-600 truncate">
                {userEmail || (isSalesRole ? 'sales@zentrevo.in' : 'contact@zentrevo.in')}
              </p>
            </div>
            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                className="w-7 h-7 rounded-lg text-stone-400 hover:text-stone-900 hover:bg-stone-200/70 flex items-center justify-center transition-colors cursor-pointer"
                title="Lock Console / Sign Out"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

      </aside>

      {/* ─── 2. MAIN WORKSPACE (Offset by Fixed Left Panel) ──────────────────── */}
      <div className="flex-1 lg:pl-60 flex flex-col min-h-screen w-full max-w-full overflow-x-hidden">
        
        {/* Top Header */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-stone-200/90 px-3 sm:px-6 lg:px-8 py-3 sm:py-3.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-xl bg-stone-100 text-stone-800 hover:text-stone-950 cursor-pointer shrink-0"
              aria-label="Toggle navigation drawer"
            >
              <Menu className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
            <div className="flex items-center gap-1.5 sm:gap-2 text-xs text-stone-500 font-medium min-w-0">
              <span className="font-editorial text-xs sm:text-sm font-bold text-stone-900 truncate">
                {isSalesRole ? 'Sales Desk' : 'Catalogue'}
              </span>
              <span className="text-stone-400">•</span>
              <span className="capitalize truncate text-[11px] sm:text-xs font-semibold text-stone-700">
                {isSalesRole 
                  ? 'Clients & Leads Directory' 
                  : activeTab === 'analytics' 
                    ? 'Performance' 
                    : activeTab === 'itineraries' 
                      ? 'Cards' 
                      : activeTab === 'blogs'
                        ? 'Journal CMS'
                        : activeTab === 'partners'
                          ? 'Partners'
                          : activeTab === 'inquiries' 
                            ? 'Inquiries' 
                            : activeTab === 'emails' 
                              ? 'Emails' 
                              : 'Newsletter'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Live Currency Trigger Button & Popover Card (Screenshot 1) */}
            <div className="relative" ref={currencyDropdownRef}>
              <button
                type="button"
                onClick={() => setIsCurrencyCardOpen(!isCurrencyCardOpen)}
                className={`flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                  isCurrencyCardOpen
                    ? 'bg-stone-950 text-white border-stone-950 shadow-sm'
                    : 'bg-white hover:bg-stone-50 text-stone-800 border-stone-200/90 shadow-2xs'
                }`}
                title="Open Live Currency Converter"
              >
                <span className="font-mono font-bold text-xs bg-stone-100 text-stone-900 w-5 h-5 rounded flex items-center justify-center shrink-0">
                  {CURRENCY_SYMBOLS[currency]}
                </span>
                <span className="font-bold">{currency}</span>
                <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${isCurrencyCardOpen ? 'rotate-180' : 'text-stone-400'}`} />
              </button>

              {/* Exact Card from Screenshot 1 */}
              {isCurrencyCardOpen && (
                <div className="absolute right-0 top-12 z-50 w-[calc(100vw-1.5rem)] max-w-xs sm:w-80 p-4 sm:p-5 rounded-2xl bg-white border border-stone-200/90 shadow-2xl space-y-3.5 animate-fadeIn">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] uppercase font-bold tracking-wider text-stone-600">
                      LIVE CURRENCY
                    </span>
                    <span className="text-[10px] text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200 font-semibold flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse"></span>
                      <span>Live Forex</span>
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {['USD', 'EUR', 'INR', 'GBP'].map((code) => (
                      <button
                        key={code}
                        type="button"
                        onClick={() => setCurrency(code)}
                        className={`py-2 px-3 rounded-xl text-xs font-semibold flex items-center justify-between transition-all cursor-pointer ${
                          currency === code
                            ? 'bg-stone-950 text-white font-bold shadow-sm'
                            : 'bg-white border border-stone-200/80 text-stone-700 hover:border-stone-400'
                        }`}
                      >
                        <span>{code}</span>
                        <span className="font-mono text-xs opacity-90">{CURRENCY_SYMBOLS[code]}</span>
                      </button>
                    ))}
                  </div>

                  <div className="text-[10px] text-stone-600 space-y-1 pt-2 border-t border-stone-100">
                    <div className="flex items-center justify-between">
                      <span className="text-stone-500">Active Rate:</span>
                      <span className="font-semibold text-stone-900 font-mono">
                        1 USD = {CURRENCY_SYMBOLS[currency]}{exchangeRates[currency]} {currency}
                      </span>
                    </div>
                    <p className="text-[9px] text-stone-600">
                      {ratesLastUpdated ? `Last updated: ${ratesLastUpdated}` : 'Real-time sync active'}
                    </p>
                  </div>
                </div>
              )}
            </div>

            <span className="hidden md:inline-flex text-[11px] font-semibold text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200 items-center gap-1.5 shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-600"></span>
              <span>Production Live</span>
            </span>
          </div>
        </header>

        {/* Dynamic Workspace Body */}
        <div className="p-3.5 sm:p-6 lg:p-8 space-y-6 sm:space-y-8 flex-1 max-w-full">
          
          {/* ─── COUTURE KPI SUMMARY TILES (Live Converted Currency - Hidden for Sales Role) ───────────── */}
          {!isSalesRole && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3 gap-3 sm:gap-4">
              
              <div className="p-5 rounded-2xl bg-white border border-stone-200/90 shadow-sm space-y-2">
                <span className="text-[10px] uppercase font-bold tracking-widest text-stone-600 block">
                  Active Cards
                </span>
                <div className="flex items-baseline justify-between">
                  <span className="font-editorial text-3xl font-bold text-stone-950">
                    {trips.length}
                  </span>
                  <span className="text-[11px] font-semibold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                    Live on Website
                  </span>
                </div>
                <p className="text-[11px] text-stone-600 border-t border-stone-100 pt-2">
                  Itinerary cards visible on website
                </p>
              </div>

              <div className="p-5 rounded-2xl bg-white border border-stone-200/90 shadow-sm space-y-2">
                <span className="text-[10px] uppercase font-bold tracking-widest text-stone-600 block">
                  Total Inquiries
                </span>
                <div className="flex items-baseline justify-between">
                  <span className="font-editorial text-3xl font-bold text-stone-950">
                    {isLoadingInquiries && inquiries.length === 0 ? (
                      <span className="inline-block w-8 h-8 rounded-lg bg-stone-100 animate-pulse" />
                    ) : (
                      inquiryMetrics.total
                    )}
                  </span>
                  <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${
                    inquiryMetrics.isPositive
                      ? 'text-emerald-800 bg-emerald-50 border-emerald-200'
                      : 'text-amber-800 bg-amber-50 border-amber-200'
                  }`}>
                    {isLoadingInquiries && inquiries.length === 0 ? 'Loading...' : inquiryMetrics.percentText}
                  </span>
                </div>
                <p className="text-[11px] text-stone-600 border-t border-stone-100 pt-2">
                  {isLoadingInquiries && inquiries.length === 0 ? 'Syncing inquiries...' : inquiryMetrics.pendingText}
                </p>
              </div>

              <div className="p-5 rounded-2xl bg-white border border-stone-200/90 shadow-sm space-y-2">
                <span className="text-[10px] uppercase font-bold tracking-widest text-stone-600 block">
                  Estimated Bookings Value
                </span>
                <div className="flex flex-wrap items-baseline justify-between gap-1">
                  <span className="font-editorial text-2xl sm:text-3xl font-bold text-stone-950">
                    {isLoadingInquiries && inquiries.length === 0 ? (
                      <span className="inline-block w-24 h-8 rounded-lg bg-stone-100 animate-pulse" />
                    ) : (
                      formatPrice(bookingMetrics.totalValue)
                    )}
                  </span>
                  <span className="text-[11px] font-semibold text-amber-800 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200 shrink-0">
                    Avg {isLoadingInquiries && inquiries.length === 0 ? '...' : formatPrice(bookingMetrics.avgValue)}/guest
                  </span>
                </div>
                <p className="text-[11px] text-stone-600 border-t border-stone-100 pt-2">
                  {isLoadingInquiries && inquiries.length === 0 ? (
                    'Calculating live bookings...'
                  ) : (
                    `From ${bookingMetrics.confirmedCount} confirmed ${bookingMetrics.confirmedCount === 1 ? 'booking' : 'bookings'}`
                  )}
                </p>
              </div>

              <div className="p-5 rounded-2xl bg-white border border-stone-200/90 shadow-sm space-y-2">
                <span className="text-[10px] uppercase font-bold tracking-widest text-stone-600 block">
                  Guest Reviews & Rating
                </span>
                <div className="flex items-baseline justify-between">
                  <span className="font-editorial text-3xl font-bold text-stone-950">
                    4.95 ★
                  </span>
                  <span className="text-[11px] font-semibold text-stone-700 bg-stone-100 px-2 py-0.5 rounded-full">
                    1,200+ Reviews
                  </span>
                </div>
                <p className="text-[11px] text-stone-600 border-t border-stone-100 pt-2">
                  Average rating from traveler feedback
                </p>
              </div>

              <div className="p-5 rounded-2xl bg-white border border-stone-200/90 shadow-sm space-y-2">
                <span className="text-[10px] uppercase font-bold tracking-widest text-stone-600 block">
                  Newsletters Sent
                </span>
                <div className="flex items-baseline justify-between">
                  <span className="font-editorial text-3xl font-bold text-stone-950">
                    {totalNewslettersSent}
                  </span>
                  <span className="text-[11px] font-semibold text-amber-800 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                    Delivered
                  </span>
                </div>
                <p className="text-[11px] text-stone-600 border-t border-stone-100 pt-2">
                  Total newsletter emails sent till date
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setShowPwaInstallModal(true);
                  fetchPwaInstalls();
                }}
                className="p-5 rounded-2xl bg-white border border-stone-200/90 shadow-sm space-y-2 text-left transition-all hover:border-stone-400 hover:shadow-md hover:-translate-y-0.5 cursor-pointer focus:outline-none focus:ring-2 focus:ring-stone-900/20"
              >
                <span className="text-[10px] uppercase font-bold tracking-widest text-stone-600 block">
                  App Installs
                </span>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-editorial text-3xl font-bold text-stone-950">
                    {isLoadingPwaInstalls && pwaInstallCount === 0 ? (
                      <span className="inline-block w-8 h-8 rounded-lg bg-stone-100 animate-pulse" />
                    ) : (
                      pwaInstallCount
                    )}
                  </span>
                  <span className="text-[11px] font-semibold text-blue-800 bg-blue-50 px-2 py-0.5 rounded-full border border-blue-200 inline-flex items-center gap-1">
                    <Smartphone className="w-3 h-3" />
                    PWA
                  </span>
                </div>
                <p className="text-[11px] text-stone-600 border-t border-stone-100 pt-2">
                  Tap to view install timestamps (newest first)
                </p>
              </button>

            </div>
          )}

          {/* ─── TAB 1: PERFORMANCE LEDGER (DEFAULT ACTIVE VIEW) ──────────────── */}
          {activeTab === 'analytics' && !isSalesRole && (
            <div className="space-y-6">
              
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-stone-200/80 pb-3">
                <div>
                  <h2 className="font-editorial text-xl sm:text-2xl font-bold text-stone-950">Performance Ledger</h2>
                  <p className="text-xs text-stone-600">Real-time booking inquiry velocity, seasonal pacing, and revenue distribution.</p>
                </div>
                <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
                  <span className="text-xs font-semibold text-stone-600">Currency:</span>
                  <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-stone-950 text-white font-mono">
                    {currency} ({CURRENCY_SYMBOLS[currency]})
                  </span>
                </div>
              </div>

              

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                
                {/* Monthly / Weekly Inquiry Volume Bar Chart */}
                <div className="lg:col-span-2 p-4 sm:p-6 lg:p-8 rounded-3xl bg-white border border-stone-200/90 shadow-sm space-y-6 overflow-hidden">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h3 className="font-editorial text-lg sm:text-xl font-bold text-stone-950">
                        {chartTimeframe === 'monthly' ? 'Monthly Inquiries & Travel Trends' : 'Weekly Inquiries & Travel Trends'}
                      </h3>
                      <p className="text-xs text-stone-600">
                        {chartTimeframe === 'monthly' 
                          ? 'Number of guest inquiries received each month (2026)' 
                          : 'Number of guest inquiries received each week (Recent Weeks)'}
                      </p>
                    </div>

                    {/* Monthly vs Weekly Filter Switcher (Default: Monthly) */}
                    <div className="flex items-center gap-1 p-1 rounded-full bg-stone-100 border border-stone-200/90 self-start sm:self-auto shrink-0 shadow-xs">
                      <button
                        type="button"
                        onClick={() => setChartTimeframe('monthly')}
                        className={`px-3.5 py-1 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                          chartTimeframe === 'monthly'
                            ? 'bg-stone-950 text-white font-bold shadow-xs'
                            : 'text-stone-600 hover:text-stone-950'
                        }`}
                      >
                        Monthly
                      </button>
                      <button
                        type="button"
                        onClick={() => setChartTimeframe('weekly')}
                        className={`px-3.5 py-1 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                          chartTimeframe === 'weekly'
                            ? 'bg-stone-950 text-white font-bold shadow-xs'
                            : 'text-stone-600 hover:text-stone-950'
                        }`}
                      >
                        Weekly
                      </button>
                    </div>
                  </div>

                  <div className="overflow-x-auto pb-2 no-scrollbar scrollbar-none [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
                    <div className="h-60 min-w-[420px] flex items-end justify-between gap-2 pt-10 px-2 border-b border-stone-200">
                      {chartTrendData.data.map((item, idx) => {
                        const hasData = item.count > 0;
                        const heightPx = hasData
                          ? Math.max(Math.round((item.count / chartTrendData.maxCount) * 150), 28)
                          : 4;

                        return (
                          <div key={idx} className="flex-1 flex flex-col items-center gap-2 group relative">
                            {/* Hover Tooltip in Live Selected Currency */}
                            <div className="absolute -top-10 opacity-0 group-hover:opacity-100 transition-opacity bg-stone-900 text-white px-2.5 py-1 rounded-lg text-[10px] whitespace-nowrap pointer-events-none z-30 font-medium shadow-xl flex items-center gap-1.5 border border-stone-800">
                              <span className="font-bold">{item.count} {item.count === 1 ? 'inquiry' : 'inquiries'}</span>
                              {hasData && (
                                <>
                                  <span className="text-stone-500">•</span>
                                  <span className="text-amber-400 font-mono font-bold">{formatPrice(item.value)}</span>
                                </>
                              )}
                            </div>

                            {/* Inquiries Count Number above active bar */}
                            {hasData && (
                              <span className="text-[10px] font-bold text-stone-900 mb-0.5 animate-in fade-in">
                                {item.count}
                              </span>
                            )}

                            {/* The Bar */}
                            <div 
                              className={`w-full max-w-[28px] rounded-t-lg transition-all duration-500 ${
                                hasData 
                                  ? 'bg-stone-950 group-hover:bg-amber-600 shadow-sm' 
                                  : 'bg-stone-200/80 group-hover:bg-stone-300'
                              }`}
                              style={{ height: `${heightPx}px` }}
                            />
                            
                            {/* Label below bar */}
                            <span 
                              className={`text-[10px] font-medium transition-colors ${
                                hasData ? 'text-stone-900 font-bold' : 'text-stone-500'
                              }`} 
                              title={item.rangeText || item.fullLabel || item.label}
                            >
                              {item.label}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-stone-600 pt-1">
                    <span>
                      Busiest {chartTimeframe === 'monthly' ? 'Month' : 'Week'}:{' '}
                      <strong className="text-stone-900 font-semibold">
                        {chartTrendData.busiest 
                          ? `${chartTrendData.busiest.label} (${chartTrendData.busiest.count} ${chartTrendData.busiest.count === 1 ? 'inquiry' : 'inquiries'})` 
                          : 'Awaiting incoming inquiries'}
                      </strong>
                    </span>
                    <span className="font-bold text-stone-900">
                      Total Inquiries Value: {formatPrice(bookingMetrics.totalValue)}
                    </span>
                  </div>
                </div>

                {/* Geographic Popularity: Confirmed Bookings Revenue Breakdown */}
                <div className="p-6 sm:p-8 rounded-3xl bg-white border border-stone-200/90 shadow-sm flex flex-col justify-between space-y-6">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-editorial text-xl font-bold text-stone-950">Most Popular Destinations</h3>
                      <p className="text-xs text-stone-600">Breakdown of confirmed booking revenue by destination plan</p>
                    </div>
                    {confirmedRevenueBreakdown.totalRevenue > 0 && (
                      <div className="text-right shrink-0">
                        <span className="text-[10px] text-stone-500 uppercase font-bold tracking-wider block">Confirmed Total</span>
                        <span className="font-editorial text-lg font-bold text-emerald-800">
                          {formatPrice(confirmedRevenueBreakdown.totalRevenue)}
                        </span>
                      </div>
                    )}
                  </div>

                  {confirmedRevenueBreakdown.items.length > 0 ? (
                    <div className="space-y-4">
                      {confirmedRevenueBreakdown.items.map((d, i) => (
                        <div key={i} className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <div className="flex items-center gap-2 min-w-0 pr-2">
                              <span className="font-semibold text-stone-900 truncate" title={d.destination}>
                                {d.destination}
                              </span>
                              <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-stone-100 text-stone-600 font-medium shrink-0">
                                {d.count} {d.count === 1 ? 'booking' : 'bookings'}
                              </span>
                            </div>
                            <div className="flex items-center gap-2.5 shrink-0">
                              <span className="font-editorial text-sm font-bold text-stone-950">
                                {formatPrice(d.revenue)}
                              </span>
                              <span className="font-mono text-[11px] text-stone-500 font-bold w-9 text-right">
                                {d.percentage}%
                              </span>
                            </div>
                          </div>
                          <div className="h-2 w-full bg-stone-100 rounded-full overflow-hidden">
                            <div 
                              className="h-full bg-stone-900 rounded-full transition-all duration-500" 
                              style={{ width: `${Math.max(d.percentage, 4)}%` }} 
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="py-7 px-4 text-center rounded-2xl bg-stone-50 border border-dashed border-stone-200">
                      <div className="w-10 h-10 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center mx-auto mb-2 border border-emerald-100">
                        <CheckCircle2 className="w-5 h-5" />
                      </div>
                      <p className="text-xs font-bold text-stone-900">No Confirmed Bookings Yet</p>
                      <p className="text-[11px] text-stone-500 max-w-xs mx-auto mt-1 leading-relaxed">
                        Revenue only counts inquiries with status <strong className="text-emerald-800 bg-emerald-100/70 px-1 py-0.5 rounded font-semibold">Booking Confirmed</strong>. Change an inquiry status to view its live financial breakdown.
                      </p>
                    </div>
                  )}

                  <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200 text-xs text-stone-600 leading-relaxed">
                    {confirmedRevenueBreakdown.topDestination ? (
                      <>
                        <strong className="text-stone-900 font-semibold">{confirmedRevenueBreakdown.topDestination.destination}</strong> generates the highest confirmed revenue with <strong className="text-stone-900 font-semibold">{formatPrice(confirmedRevenueBreakdown.topDestination.revenue)}</strong> ({confirmedRevenueBreakdown.topDestination.percentage}% of all confirmed bookings across {confirmedRevenueBreakdown.topDestination.count} {confirmedRevenueBreakdown.topDestination.count === 1 ? 'client journey' : 'client journeys'}).
                      </>
                    ) : (
                      <>
                        Total confirmed bookings: <strong className="text-stone-900 font-semibold">{formatPrice(0)}</strong>. Once client inquiries are marked as <span className="font-semibold text-emerald-800">Booking Confirmed</span> in the Inquiries tab, their respective plan revenue and popularity share are allocated here in real time.
                      </>
                    )}
                  </div>
                </div>

              </div>

              {/* ─── ADDITIONAL VISUAL ANALYTICS: RADIAL DONUT & CONVERSION VELOCITY ─── */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                
                {/* Visual Card 1: Radial Donut Portfolio Distribution */}
                <div className="p-6 sm:p-8 rounded-3xl bg-white border border-stone-200/90 shadow-sm flex flex-col justify-between space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-stone-100 pb-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <PieChart className="w-4 h-4 text-amber-600" />
                        <h3 className="font-editorial text-xl font-bold text-stone-950">
                          Revenue by Travel Experience
                        </h3>
                      </div>
                      <p className="text-xs text-stone-600 mt-0.5">
                        Estimated revenue split across vacation categories
                      </p>
                    </div>
                    <span className="text-[11px] font-bold text-stone-700 bg-stone-100 px-3 py-1 rounded-full self-start sm:self-auto font-mono">
                      FY 2026 Live
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 items-center">
                    {/* SVG Radial Donut Chart */}
                    <div className="relative flex items-center justify-center">
                      <svg className="w-48 h-48 transform -rotate-90" viewBox="0 0 160 160">
                        {/* Background Ring */}
                        <circle
                          cx="80"
                          cy="80"
                          r="62"
                          stroke="#f3f4f6"
                          strokeWidth="16"
                          fill="transparent"
                        />
                        {/* Segment 1: Yacht & Island Charters (42% -> 163.6 / 389.5) */}
                        <circle
                          cx="80"
                          cy="80"
                          r="62"
                          stroke="#d97706"
                          strokeWidth="16"
                          strokeDasharray="163.6 389.5"
                          strokeDashoffset="0"
                          strokeLinecap="round"
                          fill="transparent"
                          className="hover:opacity-85 transition-opacity cursor-pointer"
                        />
                        {/* Segment 2: Clifftop Villas & Estates (32% -> 124.6 / 389.5) */}
                        <circle
                          cx="80"
                          cy="80"
                          r="62"
                          stroke="#059669"
                          strokeWidth="16"
                          strokeDasharray="124.6 389.5"
                          strokeDashoffset="-163.6"
                          strokeLinecap="round"
                          fill="transparent"
                          className="hover:opacity-85 transition-opacity cursor-pointer"
                        />
                        {/* Segment 3: Alpine Sanctuaries (18% -> 70.1 / 389.5) */}
                        <circle
                          cx="80"
                          cy="80"
                          r="62"
                          stroke="#0284c7"
                          strokeWidth="16"
                          strokeDasharray="70.1 389.5"
                          strokeDashoffset="-288.2"
                          strokeLinecap="round"
                          fill="transparent"
                          className="hover:opacity-85 transition-opacity cursor-pointer"
                        />
                        {/* Segment 4: Wilderness Expeditions (8% -> 31.2 / 389.5) */}
                        <circle
                          cx="80"
                          cy="80"
                          r="62"
                          stroke="#6366f1"
                          strokeWidth="16"
                          strokeDasharray="31.2 389.5"
                          strokeDashoffset="-358.3"
                          strokeLinecap="round"
                          fill="transparent"
                          className="hover:opacity-85 transition-opacity cursor-pointer"
                        />
                      </svg>

                      {/* Donut Hole Center Stats */}
                      <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
                        <span className="text-[10px] uppercase font-bold tracking-widest text-stone-600">
                          Total Revenue
                        </span>
                        <span className="font-editorial text-lg sm:text-xl font-bold text-stone-950 font-mono">
                          {formatPrice(1482500)}
                        </span>
                        <span className="text-[9px] font-semibold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200 mt-0.5">
                          +24.6% YoY
                        </span>
                      </div>
                    </div>

                    {/* Donut Legend Breakdown */}
                    <div className="space-y-3">
                      {[
                        { label: 'Yacht & Private Islands', pct: '42%', val: 622650, color: 'bg-amber-600' },
                        { label: 'Clifftop Villas & Estates', pct: '32%', val: 474400, color: 'bg-emerald-600' },
                        { label: 'Alpine Glaciers & Spas', pct: '18%', val: 266850, color: 'bg-sky-600' },
                        { label: 'Wilderness & Cultural', pct: '8%', val: 118600, color: 'bg-indigo-600' }
                      ].map((item, idx) => (
                        <div key={idx} className="flex items-center justify-between text-xs p-2 rounded-xl hover:bg-stone-50 transition-colors">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${item.color}`} />
                            <span className="font-medium text-stone-800 truncate">{item.label}</span>
                          </div>
                          <div className="text-right shrink-0 pl-2">
                            <span className="font-bold text-stone-900 block font-mono">{formatPrice(item.val)}</span>
                            <span className="text-[10px] text-stone-600 font-mono">{item.pct}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-stone-50 border border-stone-200/80 flex items-center justify-between text-xs text-stone-600">
                    <span className="flex items-center gap-1.5 font-medium">
                      <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                      <span>Top Category: Private Yacht Charters</span>
                    </span>
                    <span className="font-bold text-stone-900 font-mono">Avg {formatPrice(34800)} per booking</span>
                  </div>
                </div>

                {/* Visual Card 2: Stepped Funnel & Conversion Velocity */}
                <div className="p-6 sm:p-8 rounded-3xl bg-white border border-stone-200/90 shadow-sm flex flex-col justify-between space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-stone-100 pb-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <Activity className="w-4 h-4 text-emerald-600" />
                        <h3 className="font-editorial text-xl font-bold text-stone-950">
                          Inquiry to Booking Funnel
                        </h3>
                      </div>
                      <p className="text-xs text-stone-600 mt-0.5">
                        Track how guest inquiries convert into confirmed bookings
                      </p>
                    </div>
                    <span className="text-[11px] font-semibold text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200 flex items-center gap-1.5 self-start sm:self-auto shrink-0">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse" />
                      <span>18 min Avg Response Time</span>
                    </span>
                  </div>

                  {/* Funnel Steps */}
                  <div className="space-y-3">
                    {[
                      { 
                        stage: '01. Inquiries Received', 
                        count: `${inquiries.length} ${inquiries.length === 1 ? 'Traveler' : 'Travelers'}`, 
                        rate: '100%', 
                        bar: 'w-full', 
                        bg: 'bg-stone-950 text-white',
                        note: 'Direct booking submissions' 
                      },
                      { 
                        stage: '02. Custom Proposals Sent', 
                        count: '46 Itineraries', 
                        rate: '80.7%', 
                        bar: 'w-[80.7%]', 
                        bg: 'bg-gradient-to-r from-amber-600 to-amber-500 text-white',
                        note: 'Within 24h of inquiry' 
                      },
                      { 
                        stage: '03. Consultations Scheduled', 
                        count: '34 VIP Guests', 
                        rate: '59.6%', 
                        bar: 'w-[59.6%]', 
                        bg: 'bg-gradient-to-r from-teal-700 to-teal-600 text-white',
                        note: 'Direct phone & video concierge' 
                      },
                      { 
                        stage: '04. Trips Confirmed & Booked', 
                        count: '26 Voyages', 
                        rate: '45.6%', 
                        bar: 'w-[45.6%]', 
                        bg: 'bg-gradient-to-r from-emerald-600 to-emerald-500 text-white',
                        note: 'Completed booking settlement' 
                      }
                    ].map((step, idx) => (
                      <div key={idx} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-stone-900">{step.stage}</span>
                          <div className="flex items-center gap-2">
                            <span className="text-stone-600 font-mono">{step.count}</span>
                            <span className="font-mono font-bold text-stone-900 bg-stone-100 px-2 py-0.5 rounded-full text-[10px]">
                              {step.rate}
                            </span>
                          </div>
                        </div>
                        <div className="h-4 w-full bg-stone-100 rounded-lg overflow-hidden p-0.5">
                          <div 
                            className={`h-full rounded-md transition-all duration-700 ${step.bar} ${step.bg}`} 
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Real-time Global Concierge Desks */}
                  <div className="pt-2 border-t border-stone-100 grid grid-cols-3 gap-2 text-center">
                    <div className="p-2.5 rounded-xl bg-stone-50 border border-stone-200/60">
                      <span className="text-[10px] uppercase font-bold text-stone-600 block">Monaco Team</span>
                      <span className="text-xs font-bold text-emerald-800 flex items-center justify-center gap-1 mt-0.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                        <span>Active</span>
                      </span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-stone-50 border border-stone-200/60">
                      <span className="text-[10px] uppercase font-bold text-stone-600 block">Kyoto Team</span>
                      <span className="text-xs font-bold text-amber-700 flex items-center justify-center gap-1 mt-0.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-600" />
                        <span>High Demand</span>
                      </span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-stone-50 border border-stone-200/60">
                      <span className="text-[10px] uppercase font-bold text-stone-600 block">New York Team</span>
                      <span className="text-xs font-bold text-teal-800 flex items-center justify-center gap-1 mt-0.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-teal-600" />
                        <span>High Demand</span>
                      </span>
                    </div>
                  </div>
                </div>

              </div>
            </div>
          )}

          {/* ─── TAB 2: ITINERARY CARDS (WITH LIVE CURRENCY CONVERSION) ────────── */}
          {activeTab === 'itineraries' && !isSalesRole && (
            <div className="space-y-6">
              
              {/* Filter & Action Bar */}
              <div className="flex flex-col gap-3.5 p-4 rounded-2xl bg-white border border-stone-200/90 shadow-sm">
                
                {/* Top Row: Territory Selector (All / National / International) + Primary Actions */}
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  {/* Region Territory Pills */}
                  <div className="inline-flex items-center gap-1 p-1 rounded-2xl bg-stone-100 border border-stone-200/80 w-fit">
                    <button
                      type="button"
                      onClick={() => setSelectedRegion('all')}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                        selectedRegion === 'all'
                          ? 'bg-stone-950 text-white shadow-xs font-bold'
                          : 'text-stone-600 hover:text-stone-950'
                      }`}
                    >
                      <Layers className="w-3.5 h-3.5" />
                      <span>All Cards ({trips.length})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedRegion('national')}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                        selectedRegion === 'national'
                          ? 'bg-amber-400 text-stone-950 shadow-xs font-bold'
                          : 'text-stone-600 hover:text-stone-950'
                      }`}
                    >
                      <MapPin className="w-3.5 h-3.5" />
                      <span>National (India) ({nationalTripsCount})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedRegion('international')}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                        selectedRegion === 'international'
                          ? 'bg-stone-950 text-white shadow-xs font-bold'
                          : 'text-stone-600 hover:text-stone-950'
                      }`}
                    >
                      <Globe2 className="w-3.5 h-3.5" />
                      <span>International ({internationalTripsCount})</span>
                    </button>
                  </div>

                  {/* Cloud Status + Counter + Reset + "+ New Card" Button */}
                  <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
                    <span
                      title={catalogCloudState === 'local' ? 'Local only — Google / View Source will not see new cards until cloud sync succeeds' : undefined}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border whitespace-nowrap ${
                      catalogCloudState === 'synced'
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        : catalogCloudState === 'syncing'
                          ? 'bg-amber-50 text-amber-800 border-amber-200'
                          : 'bg-rose-50 text-rose-800 border-rose-200'
                    }`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${
                        catalogCloudState === 'synced' ? 'bg-emerald-500' : catalogCloudState === 'syncing' ? 'bg-amber-500 animate-pulse' : 'bg-rose-500'
                      }`} />
                      <span>
                        {catalogCloudState === 'synced' ? 'Cloud Synced' : catalogCloudState === 'syncing' ? 'Syncing Cloud...' : 'Local Only — SEO Offline'}
                      </span>
                    </span>

                    <span className="text-xs text-stone-500 font-medium whitespace-nowrap">
                      Showing <strong className="text-stone-900">{filteredTrips.length}</strong> of {trips.length}
                    </span>

                    <button
                      onClick={handleResetTrips}
                      title="Restore catalog to original defaults"
                      className="px-3.5 py-1.5 rounded-full text-xs font-semibold text-stone-600 hover:text-stone-900 border border-stone-200 hover:border-stone-400 bg-white hover:bg-stone-50 transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-xs shrink-0"
                    >
                      <RefreshCw className="w-3 h-3 text-stone-500" />
                      <span>Reset Defaults</span>
                    </button>

                    <button
                      onClick={handleOpenAdd}
                      className="px-4 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider bg-stone-950 text-white hover:bg-stone-800 transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-sm shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5 stroke-[3]" />
                      <span>New Card</span>
                    </button>
                  </div>
                </div>

                {/* Bottom Row: Category Pills + Search Bar */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-stone-100">
                  <div className="flex items-center flex-wrap gap-1.5">
                    {['All', ...badgeCategories].map((cat) => (
                      <button
                        key={cat}
                        onClick={() => setSelectedCategory(cat)}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                          selectedCategory === cat
                            ? 'bg-stone-950 text-white font-bold'
                            : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setIsCategoryManagerOpen(true)}
                      className="px-3 py-1.5 rounded-full text-xs font-bold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 flex items-center gap-1 transition-all cursor-pointer shrink-0"
                      title="Manage categories (add, edit, delete, reorder)"
                    >
                      <Tag className="w-3 h-3" />
                      <span>Manage Categories</span>
                    </button>
                  </div>

                  <div className="relative w-full sm:w-64">
                    <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Search cards..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full bg-stone-50 border border-stone-200/90 rounded-full pl-9 pr-4 py-1.5 text-xs text-stone-900 placeholder-stone-500 focus:outline-none focus:border-stone-900 focus:bg-white transition-all font-medium"
                    />
                  </div>
                </div>

              </div>

              {/* Editorial Grid View: Identical to Live Website Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-6">
                {filteredTrips.map((trip) => (
                  <div 
                    key={trip.id}
                    className="bg-white rounded-3xl border border-stone-200/90 overflow-hidden shadow-sm hover:shadow-md transition-all flex flex-col group relative"
                  >
                    {/* Top Image Canvas with Country Tag & Duration */}
                    <div className="relative aspect-[16/10] overflow-hidden bg-stone-100">
                      <img 
                        src={trip.image} 
                        alt={trip.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700" 
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent" />

                      {/* Top Left: Country & Duration Tags */}
                      <div className="absolute top-3.5 left-3.5 flex items-center gap-1.5 flex-wrap max-w-[75%]">
                        <span className="px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-white/95 text-stone-900 shadow-sm backdrop-blur-md">
                          {trip.location}
                        </span>
                        {trip.state && (trip.region || '').toLowerCase() === 'national' && (
                          <span className="px-2 py-0.5 rounded-full text-[9px] font-mono font-bold bg-amber-400 text-stone-950 shadow-sm">
                            {trip.state}
                          </span>
                        )}
                        <span className="px-2.5 py-1 rounded-full text-[10px] font-semibold bg-stone-950/70 text-white backdrop-blur-md">
                          {trip.duration}
                        </span>
                      </div>

                      {/* Top Right: Quick Edit / SEO / Duplicate / Delete Actions */}
                      <div className="absolute top-3.5 right-3.5 flex items-center gap-1.5">
                        <button
                          onClick={() => handleOpenEdit(trip)}
                          title="Edit Itinerary Details"
                          className="w-8 h-8 rounded-full bg-white/90 hover:bg-white text-stone-900 flex items-center justify-center transition-all cursor-pointer shadow-md hover:scale-110"
                        >
                          <Edit3 className="w-3.5 h-3.5 text-stone-800" />
                        </button>
                        <button
                          onClick={() => openSeoPreview({
                            title: trip.title,
                            slug: trip.slug || getDestinationSlug(trip),
                            kind: 'destination',
                            cloudSaved: catalogCloudState === 'synced'
                          })}
                          title="Preview SEO / View Source URL"
                          className="w-8 h-8 rounded-full bg-white/90 hover:bg-white text-stone-900 flex items-center justify-center transition-all cursor-pointer shadow-md hover:scale-110"
                        >
                          <Eye className="w-3.5 h-3.5 text-amber-700" />
                        </button>
                        <button
                          onClick={() => handleDuplicateTrip(trip)}
                          title="Duplicate Card"
                          className="w-8 h-8 rounded-full bg-white/90 hover:bg-white text-stone-900 flex items-center justify-center transition-all cursor-pointer shadow-md hover:scale-110"
                        >
                          <Copy className="w-3.5 h-3.5 text-stone-800" />
                        </button>
                        <button
                          onClick={() => handleDeleteTrip(trip.id, trip.title)}
                          title="Delete Card"
                          className="w-8 h-8 rounded-full bg-white/90 hover:bg-rose-500 hover:text-white text-rose-600 flex items-center justify-center transition-all cursor-pointer shadow-md hover:scale-110"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {/* Bottom Image Strip: Rating & Live Converted Price */}
                      <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between text-white text-xs">
                        <span className="flex items-center gap-1 font-semibold text-amber-300 drop-shadow">
                          <Star className="w-3.5 h-3.5 fill-current" />
                          {trip.rating} ({trip.reviews} reviews)
                        </span>
                        <span className="font-editorial text-lg font-bold text-white drop-shadow">
                          {formatPrice(trip.price)} <span className="text-[11px] font-normal opacity-90">/guest</span>
                        </span>
                      </div>
                    </div>

                    {/* Card Content */}
                    <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-[10px] uppercase font-bold tracking-widest text-stone-600">
                            {trip.badge}
                          </span>
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                            <CheckCircle2 className="w-3 h-3 text-emerald-700" />
                            <span>Live On Site</span>
                          </span>
                        </div>

                        <h3 className="font-editorial text-xl font-bold text-stone-950 group-hover:text-amber-800 transition-colors leading-snug">
                          {trip.title}
                        </h3>

                        <p className="text-xs text-stone-600 mt-2 line-clamp-2 leading-relaxed">
                          {trip.description}
                        </p>
                      </div>

                      {/* Signature Highlights */}
                      <div className="space-y-1.5 pt-3 border-t border-stone-100">
                        {(Array.isArray(trip.highlights) ? trip.highlights : []).slice(0, 3).map((h, i) => (
                          <div key={i} className="flex items-center gap-2 text-xs text-stone-700 truncate">
                            <Check className="w-3 h-3 text-stone-900 shrink-0" />
                            <span className="truncate">{h}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

            </div>
          )}

          {/* ─── TAB 3: GUEST INQUIRIES JOURNEYS (SUPABASE LIVE + NEWSLETTER) ──────── */}
          {activeTab === 'inquiries' && !isSalesRole && (
            <div className="space-y-6">
              {/* Header with Live DB indicator and Export Button */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <h2 className="font-editorial text-2xl font-bold text-stone-950">Direct Traveler Inquiries</h2>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse"></span>
                      <span>Live Synced</span>
                    </span>
                  </div>
                  <p className="text-xs text-stone-600">Submissions received via website booking concierge, synced in real-time.</p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleExportNewsletterCSV}
                    className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-stone-950 hover:bg-stone-800 text-white flex items-center gap-1.5 transition-all cursor-pointer shadow-sm"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export Newsletter Leads (CSV)</span>
                  </button>

                  <button
                    type="button"
                    onClick={fetchSupabaseInquiries}
                    title="Refresh inquiries"
                    className="p-2 rounded-xl border border-stone-200 hover:bg-stone-100 text-stone-700 transition-all cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>

                  <span className="px-3 py-1 rounded-full text-xs font-bold bg-amber-400 text-stone-950">
                    {inquiries.length} Active Leads
                  </span>
                </div>
              </div>

              

              {/* Inquiries Filter & Search Bar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 bg-stone-50 rounded-2xl border border-stone-200/80">
                <div className="relative flex-1 max-w-md">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
                  <input
                    type="text"
                    placeholder="Search traveler, email, destination..."
                    value={inquirySearch}
                    onChange={(e) => setInquirySearch(e.target.value)}
                    className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl bg-white border border-stone-200 text-stone-900 focus:outline-none focus:border-stone-800"
                  />
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto text-xs">
                  {['All', 'New Inquiry', 'In Consultation', 'Proposal Dispatched', 'Booking Confirmed'].map((status) => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => setInquiryStatusFilter(status)}
                      className={`px-3 py-1 rounded-lg font-medium whitespace-nowrap transition-all cursor-pointer ${
                        inquiryStatusFilter === status
                          ? 'bg-stone-950 text-white font-bold'
                          : 'bg-white text-stone-600 border border-stone-200 hover:bg-stone-100'
                      }`}
                    >
                      {status}
                    </button>
                  ))}
                </div>
              </div>

              

              {/* Inquiries Cards Grid */}
              <div className="grid grid-cols-1 gap-4">
                {inquiries
                  .filter((inq) => {
                    const isNotBroadcast = inq.status !== 'Newsletter Broadcasted' && 
                      inq.status !== 'Newsletter Sent' && 
                      inq.traveler !== 'Private Journal Dispatch' &&
                      inq.email !== 'newsletter@zentrevo.in';
                    const q = inquirySearch.toLowerCase().trim();
                    const matchesSearch = !q ||
                      inq.traveler?.toLowerCase().includes(q) ||
                      inq.email?.toLowerCase().includes(q) ||
                      inq.destination?.toLowerCase().includes(q) ||
                      inq.id?.toLowerCase().includes(q);
                    const matchesStatus = inquiryStatusFilter === 'All' || inq.status === inquiryStatusFilter;
                    return isNotBroadcast && matchesSearch && matchesStatus;
                  })
                  .map((inq) => (
                    <div key={inq.id} className="p-6 rounded-3xl bg-white border border-stone-200/90 shadow-sm space-y-4 hover:border-stone-400/80 transition-all">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-stone-100 pb-3">
                        <div className="flex items-center gap-3 flex-wrap">
                          <span className="font-mono text-xs text-stone-600 font-semibold">{inq.id}</span>
                          <h3 className="font-editorial text-lg font-bold text-stone-950">{inq.traveler}</h3>
                          
                          {/* Smooth Luxury Status Dropdown */}
                          <div className="relative status-dropdown-container">
                            <button
                              type="button"
                              onClick={() => setOpenStatusDropdownId(openStatusDropdownId === inq.id ? null : inq.id)}
                              className={`px-3 py-1 rounded-full text-[11px] font-bold border flex items-center gap-1.5 transition-all cursor-pointer shadow-2xs ${
                                STATUS_CONFIG[inq.status]?.bg || 'bg-amber-50 text-amber-900 border-amber-300'
                              }`}
                            >
                              <span className={`w-1.5 h-1.5 rounded-full ${STATUS_CONFIG[inq.status]?.dot || 'bg-amber-500'}`} />
                              <span>{inq.status}</span>
                              <ChevronDown className={`w-3 h-3 transition-transform duration-200 ${openStatusDropdownId === inq.id ? 'rotate-180' : ''}`} />
                            </button>

                            {/* Floating Smooth Animated Dropdown Menu */}
                            {openStatusDropdownId === inq.id && (
                              <div className="absolute left-0 top-full mt-1.5 w-48 rounded-2xl bg-white border border-stone-200/90 shadow-2xl p-1.5 z-40 animate-in fade-in zoom-in-95 duration-150 origin-top-left">
                                <div className="space-y-0.5">
                                  {statusOptions.map((st) => {
                                    const isSelected = inq.status === st;
                                    const conf = STATUS_CONFIG[st];
                                    return (
                                      <button
                                        key={st}
                                        type="button"
                                        onClick={() => {
                                          handleUpdateInquiryStatus(inq.id, inq.rawId, st);
                                          setOpenStatusDropdownId(null);
                                        }}
                                        className={`w-full text-left px-2.5 py-1.5 rounded-xl text-xs font-semibold flex items-center justify-between transition-all cursor-pointer ${
                                          isSelected ? 'bg-stone-950 text-white font-bold' : 'text-stone-800 hover:bg-stone-100 font-medium'
                                        }`}
                                      >
                                        <div className="flex items-center gap-2">
                                          <span className={`w-1.5 h-1.5 rounded-full ${isSelected ? 'bg-amber-400' : conf?.dot || 'bg-stone-400'}`} />
                                          <span>{st}</span>
                                        </div>
                                        {isSelected && <Check className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <span className="text-xs text-stone-500">{inq.time}</span>
                          <button
                            type="button"
                            onClick={() => handleDeleteInquiry(inq.id, inq.rawId)}
                            title="Delete inquiry"
                            className="p-1 rounded-lg text-stone-400 hover:text-red-500 hover:bg-red-50 transition-all cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3.5 text-xs">
                        <div>
                          <span className="text-stone-500 block text-[10px] uppercase font-bold">Target Voyage</span>
                          <span className="font-semibold text-stone-900 truncate block">{inq.destination}</span>
                        </div>
                        <div>
                          <span className="text-stone-500 block text-[10px] uppercase font-bold">Party / Dates</span>
                          <span className="text-stone-700">{inq.guests} • {inq.dates}</span>
                        </div>
                        <div>
                          <span className="text-stone-500 block text-[10px] uppercase font-bold">Plan Value</span>
                          <span className="font-bold text-amber-900 font-mono text-xs bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200/70 inline-block mt-0.5">
                            {formatPrice(inq.planPrice || inq.budgetUsd)}
                          </span>
                        </div>
                        <div>
                          <span className="text-stone-500 block text-[10px] uppercase font-bold">Email</span>
                          <span className="text-stone-700 font-mono text-[11px] truncate block">{inq.email}</span>
                        </div>
                        <div>
                          <span className="text-stone-500 block text-[10px] uppercase font-bold">Newsletter Status</span>
                          <span className="text-emerald-700 font-bold flex items-center gap-1">
                            <Check className="w-3 h-3" />
                            <span>Subscribed</span>
                          </span>
                        </div>
                      </div>

                      <p className="text-xs text-stone-700 bg-stone-50 p-3 rounded-2xl border border-stone-200/80 leading-relaxed">
                        <strong className="text-stone-900">Guest Note:</strong> {inq.notes}
                      </p>

                      <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                        <a 
                          href={`mailto:${inq.email}?subject=Zentrevo%20Bespoke%20Proposal%20for%20${encodeURIComponent(inq.destination)}`}
                          className="px-4 py-2 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-semibold flex items-center gap-1.5 transition-all"
                        >
                          <Mail className="w-3.5 h-3.5" />
                          <span>Send Proposal</span>
                        </a>
                        <a 
                          href={`https://wa.me/${(inq.phone || '').replace(/[^0-9]/g, '')}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-4 py-2 rounded-full bg-[#25D366] hover:bg-[#20ba59] text-white text-xs font-bold flex items-center gap-1.5 transition-all shadow-sm"
                        >
                          <MessageSquare className="w-3.5 h-3.5 fill-current" />
                          <span>Direct WhatsApp</span>
                        </a>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {/* ─── 4. NEWSLETTER STUDIO TAB ────────────────────────────────────────── */}
          {activeTab === 'newsletter' && !isSalesRole && (
            <div className="space-y-6">
              
              {/* Top Banner & Status Ribbon (Clean White Admin Card UI) */}
              <div className="bg-white rounded-2xl sm:rounded-3xl p-5 sm:p-6 border border-stone-200/90 shadow-sm space-y-4">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div>
                    <h2 className="font-editorial text-xl sm:text-2xl font-bold tracking-tight text-stone-950">
                      Weekly Newsletter
                    </h2>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    <button
                      onClick={handleExportNewsletterCSV}
                      className="px-3.5 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 border border-stone-200/80 text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 text-stone-500" />
                      <span>Export Subscribers ({subscriberCount})</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleRunWeeklyCronNow}
                      disabled={isRunningWeeklyCron || isBroadcasting}
                      className="px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-200 text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
                      title="Force-run the Monday weekly auto-send now"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{isRunningWeeklyCron ? 'Sending weekly...' : 'Send Weekly Now'}</span>
                    </button>
                    <button
                      onClick={() => setShowBroadcastConfirm(true)}
                      disabled={isBroadcasting}
                      className="px-4 py-2 rounded-xl bg-stone-950 hover:bg-stone-800 text-white text-xs font-bold uppercase tracking-wider flex items-center gap-2 transition-all shadow-sm cursor-pointer disabled:opacity-50"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{isBroadcasting ? 'Broadcasting...' : `Send Newsletter (${subscriberCount})`}</span>
                    </button>
                  </div>
                </div>

                {/* Sub-Metrics Ribbon */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-stone-100">
                  <div className="bg-stone-50 p-3 rounded-xl border border-stone-200/70">
                    <span className="text-[10px] text-stone-500 uppercase font-bold tracking-wider block">Subscribed Guests</span>
                    <span className="text-base font-bold text-stone-950 mt-0.5 block">{subscriberCount} Readers</span>
                  </div>
                  <div className="bg-stone-50 p-3 rounded-xl border border-stone-200/70 flex flex-col justify-between">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] text-stone-500 uppercase font-bold tracking-wider block">Weekly Schedule</span>
                      <button
                        type="button"
                        onClick={() => {
                          setEditScheduleDay(newsletterSchedule.day);
                          setEditScheduleTime(newsletterSchedule.time);
                          setIsScheduleModalOpen(true);
                        }}
                        className="text-[10px] font-bold text-amber-800 hover:text-amber-950 underline flex items-center gap-0.5 cursor-pointer"
                        title="Edit sending day and time"
                      >
                        <Edit3 className="w-2.5 h-2.5" />
                        <span>Edit</span>
                      </button>
                    </div>
                    <span className="text-base font-bold text-stone-900 mt-0.5 block">
                      Every {newsletterSchedule.day}
                    </span>
                    <span className="text-[10px] text-stone-500 block truncate">
                      ~{formatIstLabel(newsletterSchedule.time)}
                    </span>
                  </div>
                </div>
              </div>

              

              {/* Two-Column Editor & Live Simulator */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                
                {/* ─── COLUMN 1: TEMPLATE COMPOSER (XL: 6 cols) ──────────────── */}
                <div className="xl:col-span-6 space-y-6">
                  
                  {/* Content Inputs */}
                  <div className="bg-white rounded-3xl p-6 sm:p-7 border border-stone-200/90 shadow-sm space-y-5">
                    <div className="flex items-center justify-between pb-4 border-b border-stone-100">
                      <div>
                        <h3 className="text-sm font-bold text-stone-950 uppercase tracking-wider">Editorial Content Controls</h3>
                        <p className="text-xs text-stone-500 mt-0.5">Customize the narrative and highlighted itinerary for this dispatch.</p>
                      </div>
                      <span className="text-xs font-mono px-2 py-0.5 rounded bg-stone-100 text-stone-700">HTML 5.0</span>
                    </div>

                    {/* Subject Line */}
                    <div>
                      <label className="text-xs font-semibold text-stone-700 uppercase tracking-wider block mb-1.5">
                        Email Subject Line *
                      </label>
                      <input
                        type="text"
                        value={newsletterTemplate.subject}
                        onChange={(e) => setNewsletterTemplate({ ...newsletterTemplate, subject: e.target.value })}
                        placeholder="e.g. Zentrevo Private Journal: Autumn Escapes & Villa Privileges"
                        className="w-full bg-stone-50 border border-stone-300 rounded-2xl px-4 py-2.5 text-xs text-stone-900 focus:outline-none focus:border-stone-900 focus:bg-white transition-all font-medium"
                      />
                    </div>

                    {/* Issue Tag & Headline */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="text-xs font-semibold text-stone-700 uppercase tracking-wider block mb-1.5">
                          Issue Header Tag
                        </label>
                        <input
                          type="text"
                          value={newsletterTemplate.issueTag}
                          onChange={(e) => setNewsletterTemplate({ ...newsletterTemplate, issueTag: e.target.value })}
                          placeholder="e.g. The Private Journal • Edition 14"
                          className="w-full bg-stone-50 border border-stone-300 rounded-2xl px-4 py-2.5 text-xs text-stone-900 focus:outline-none focus:border-stone-900 focus:bg-white transition-all font-medium"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-semibold text-stone-700 uppercase tracking-wider block mb-1.5">
                          Featured Itinerary
                        </label>
                        <select
                          value={newsletterTemplate.featuredTripId}
                          onChange={(e) => setNewsletterTemplate({ ...newsletterTemplate, featuredTripId: e.target.value })}
                          className="w-full bg-stone-50 border border-stone-300 rounded-2xl px-4 py-2.5 text-xs text-stone-900 focus:outline-none focus:border-stone-900 focus:bg-white transition-all font-medium cursor-pointer"
                        >
                          {trips.map(trip => (
                            <option key={trip.id} value={trip.id}>
                              {trip.title} ({trip.location}) - {formatPrice(trip.price)}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Headline */}
                    <div>
                      <label className="text-xs font-semibold text-stone-700 uppercase tracking-wider block mb-1.5">
                        Story Headline *
                      </label>
                      <input
                        type="text"
                        value={newsletterTemplate.headline}
                        onChange={(e) => setNewsletterTemplate({ ...newsletterTemplate, headline: e.target.value })}
                        placeholder="e.g. Sublime Sanctuaries: Unhurried Stays from Positano to Zermatt"
                        className="w-full bg-stone-50 border border-stone-300 rounded-2xl px-4 py-2.5 text-xs text-stone-900 focus:outline-none focus:border-stone-900 focus:bg-white transition-all font-medium"
                      />
                    </div>

                    {/* Editorial Story */}
                    <div>
                      <label className="text-xs font-semibold text-stone-700 uppercase tracking-wider block mb-1.5">
                        Editorial Body Narrative *
                      </label>
                      <textarea
                        rows={5}
                        value={newsletterTemplate.editorialText}
                        onChange={(e) => setNewsletterTemplate({ ...newsletterTemplate, editorialText: e.target.value })}
                        placeholder="Write the concierge dispatch letter to your travellers..."
                        className="w-full bg-stone-50 border border-stone-300 rounded-2xl p-3.5 text-xs text-stone-900 focus:outline-none focus:border-stone-900 focus:bg-white transition-all leading-relaxed font-sans"
                      />
                      <div className="flex items-start gap-2 mt-2 p-2.5 rounded-xl bg-amber-50/70 border border-amber-200/60 text-stone-700 text-[11px] leading-relaxed">
                        <Sparkles className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                        <span>
                          <strong>Smart Greeting:</strong> Starting your letter with <em>"Dear Traveller,"</em> (or <em>"Dear Patron,"</em>) will automatically personalize on dispatch to the traveler's registered name (e.g. <em>"Dear {inquiries[0]?.traveler || 'Julian Vance'},"</em>) or show <em>"Dear Traveller,"</em> if the name is not present in the database.
                        </span>
                      </div>
                    </div>

                    {/* Pull Quote */}
                    <div>
                      <label className="text-xs font-semibold text-stone-700 uppercase tracking-wider block mb-1.5">
                        Editorial Pull Quote (Golden Highlight)
                      </label>
                      <input
                        type="text"
                        value={newsletterTemplate.pullQuote}
                        onChange={(e) => setNewsletterTemplate({ ...newsletterTemplate, pullQuote: e.target.value })}
                        placeholder='e.g. "True luxury is the quiet mastery of time, place, and absolute serenity."'
                        className="w-full bg-stone-50 border border-stone-300 rounded-2xl px-4 py-2.5 text-xs text-stone-900 focus:outline-none focus:border-stone-900 focus:bg-white transition-all font-medium italic"
                      />
                    </div>

                    {/* Perks & CTA */}
                    <div className="space-y-4 pt-2 border-t border-stone-100">
                      <div>
                        <label className="text-xs font-semibold text-stone-700 uppercase tracking-wider block mb-1.5">
                          VIP Privileges / Perks Highlight
                        </label>
                        <input
                          type="text"
                          value={newsletterTemplate.perksText}
                          onChange={(e) => setNewsletterTemplate({ ...newsletterTemplate, perksText: e.target.value })}
                          placeholder="e.g. Complimentary Riva yacht sunset charter, champagne welcome..."
                          className="w-full bg-stone-50 border border-stone-300 rounded-2xl px-4 py-2.5 text-xs text-stone-900 focus:outline-none focus:border-stone-900 focus:bg-white transition-all font-medium"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="text-xs font-semibold text-stone-700 uppercase tracking-wider block mb-1.5">
                            Button Call To Action Text
                          </label>
                          <input
                            type="text"
                            value={newsletterTemplate.ctaText}
                            onChange={(e) => setNewsletterTemplate({ ...newsletterTemplate, ctaText: e.target.value })}
                            placeholder="e.g. Inquire for Bespoke Reservation"
                            className="w-full bg-stone-50 border border-stone-300 rounded-2xl px-4 py-2.5 text-xs text-stone-900 focus:outline-none focus:border-stone-900 focus:bg-white transition-all font-medium"
                          />
                        </div>
                        <div>
                          <label className="text-xs font-semibold text-stone-700 uppercase tracking-wider block mb-1.5">
                            Button Link Destination
                          </label>
                          <input
                            type="text"
                            value={newsletterTemplate.ctaUrl}
                            onChange={(e) => setNewsletterTemplate({ ...newsletterTemplate, ctaUrl: e.target.value })}
                            placeholder="https://zentrevo.in/#booking"
                            className="w-full bg-stone-50 border border-stone-300 rounded-2xl px-4 py-2.5 text-xs text-stone-900 focus:outline-none focus:border-stone-900 focus:bg-white transition-all font-medium"
                          />
                        </div>
                      </div>
                    </div>

                  </div>

                  {/* Test Dispatch Console */}
                  <div className="bg-stone-50 rounded-3xl p-5 sm:p-6 border border-stone-200/90 space-y-4">
                    <div className="flex items-center gap-2">
                      <Mail className="w-4 h-4 text-amber-600" />
                      <h4 className="text-xs font-bold text-stone-900 uppercase tracking-wider">
                        Send Test Dispatch Preview
                      </h4>
                    </div>
                    <p className="text-xs text-stone-600 leading-relaxed">
                      Deliver a full live test of this template directly to your inbox to check typography, image alignment, and links before broadcasting.
                    </p>
                    <div className="flex flex-col sm:flex-row items-center gap-3">
                      <input
                        type="email"
                        value={testEmailInput}
                        onChange={(e) => setTestEmailInput(e.target.value)}
                        placeholder="your-email@zentrevo.in"
                        className="w-full sm:flex-1 bg-white border border-stone-300 rounded-2xl px-4 py-2.5 text-xs text-stone-900 focus:outline-none focus:border-stone-900 transition-all font-medium"
                      />
                      <button
                        onClick={handleSendTestEmail}
                        disabled={isSendingTest}
                        className="w-full sm:w-auto px-5 py-2.5 rounded-2xl bg-stone-950 hover:bg-stone-800 text-white text-xs font-bold transition-all shadow-md cursor-pointer disabled:opacity-50 shrink-0"
                      >
                        {isSendingTest ? 'Delivering...' : 'Send Test to Me'}
                      </button>
                    </div>
                  </div>

                </div>

                {/* ─── COLUMN 2: LIVE SIMULATOR (XL: 6 cols) ─────────────────── */}
                <div className="xl:col-span-6 space-y-4">
                  
                  {/* Simulator Controls */}
                  <div className="bg-white rounded-2xl p-3 border border-stone-200/90 flex items-center justify-between shadow-2xs">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
                      <span className="text-xs font-bold text-stone-800 uppercase tracking-wider">
                        Live Client Email Simulator
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap">
                      <button
                        type="button"
                        onClick={() => setPreviewPersona(previewPersona === 'named' ? 'anonymous' : 'named')}
                        className="px-2.5 py-1.5 rounded-lg text-[10px] font-bold border border-stone-200 bg-stone-50 hover:bg-stone-100 text-stone-800 transition-all cursor-pointer flex items-center gap-1 shrink-0"
                        title="Toggle smart greeting personalized preview"
                      >
                        <Sparkles className="w-3 h-3 text-amber-600" />
                        <span>{previewPersona === 'named' && inquiries[0]?.traveler ? `Greeting: "Dear ${inquiries[0].traveler.split(' ')[0]},"` : 'Greeting: "Dear Traveller,"'}</span>
                      </button>

                      <div className="flex items-center gap-1 bg-stone-100 p-1 rounded-xl">
                        <button
                          onClick={() => setPreviewDevice('desktop')}
                          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                            previewDevice === 'desktop'
                              ? 'bg-white text-stone-950 shadow-xs'
                              : 'text-stone-600 hover:text-stone-950'
                          }`}
                        >
                          <Monitor className="w-3.5 h-3.5" />
                          <span>Desktop</span>
                        </button>
                        <button
                          onClick={() => setPreviewDevice('mobile')}
                          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                            previewDevice === 'mobile'
                              ? 'bg-white text-stone-950 shadow-xs'
                              : 'text-stone-600 hover:text-stone-950'
                          }`}
                        >
                          <Smartphone className="w-3.5 h-3.5" />
                          <span>Mobile</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Simulator Frame (Simulates Email Client Body) */}
                  <div className="bg-[#050b18] p-4 sm:p-8 rounded-3xl border border-stone-800 shadow-2xl flex justify-center overflow-x-auto min-h-[700px]">
                    <div
                      className={`transition-all duration-300 w-full ${
                        previewDevice === 'mobile' ? 'max-w-[390px]' : 'max-w-[620px]'
                      }`}
                    >
                      {/* Email Card Container */}
                      <div className="bg-[#0b1528] border border-amber-600/35 rounded-3xl overflow-hidden shadow-2xl text-stone-200">
                        
                        {/* Masthead */}
                        <div className="p-6 sm:p-8 text-center bg-gradient-to-b from-[#0d1c3a] to-[#0b1528] border-b border-white/10">
                          <span className="text-[10px] uppercase font-bold tracking-[3px] text-amber-400 block mb-2">
                            {newsletterTemplate.issueTag || 'The Private Journal • Weekly Edition'}
                          </span>
                          <h3 className="font-editorial text-xl sm:text-2xl font-bold text-white leading-snug">
                            {newsletterTemplate.headline || 'Curated Itineraries, Hidden Sanctuaries & Private Access'}
                          </h3>
                          <p className="text-[11px] text-stone-400 mt-2 uppercase tracking-widest font-mono">
                            Dispatched from Zentrevo Global Concierge
                          </p>
                        </div>

                        {/* Body Narrative */}
                        <div className="p-6 sm:p-8 space-y-5 text-xs sm:text-sm text-stone-300 leading-relaxed">
                          <p className="whitespace-pre-line">
                            {previewPersona === 'named' && inquiries[0]?.traveler
                              ? (newsletterTemplate.editorialText || '').replace(/^Dear\s+[^,\n]+,/i, `Dear ${inquiries[0].traveler},`)
                              : (newsletterTemplate.editorialText || '').replace(/^Dear\s+[^,\n]+,/i, 'Dear Traveller,')}
                          </p>

                          {/* Pull Quote */}
                          {newsletterTemplate.pullQuote && (
                            <div className="my-5 p-4 bg-[#081020] border-l-4 border-amber-500 rounded-xl">
                              <p className="italic text-xs sm:text-sm text-amber-100 font-serif leading-relaxed">
                                "{newsletterTemplate.pullQuote}"
                              </p>
                            </div>
                          )}

                          {/* Featured Trip Card */}
                          {selectedFeaturedTrip && (
                            <div className="my-6 border border-amber-500/30 rounded-2xl overflow-hidden bg-[#07101e]">
                              {selectedFeaturedTrip.image && (
                                <div className="h-44 sm:h-52 w-full overflow-hidden relative">
                                  <img
                                    src={selectedFeaturedTrip.image}
                                    alt={selectedFeaturedTrip.title}
                                    className="w-full h-full object-cover"
                                  />
                                  <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-black/75 backdrop-blur-sm text-[10px] uppercase tracking-wider text-amber-300 font-bold border border-amber-400/30">
                                    {selectedFeaturedTrip.badge || 'Curator Highlight'}
                                  </span>
                                </div>
                              )}
                              <div className="p-4 sm:p-5 space-y-3">
                                <div>
                                  <span className="text-[10px] uppercase tracking-widest text-amber-400 font-bold block mb-1">
                                    {selectedFeaturedTrip.location}
                                  </span>
                                  <h4 className="font-editorial text-lg font-bold text-white">
                                    {selectedFeaturedTrip.title}
                                  </h4>
                                </div>

                                <p className="text-xs text-stone-400 line-clamp-2 leading-relaxed">
                                  {selectedFeaturedTrip.description || 'Private chartered transfers, clifftop villa sanctuary, and tailored cultural immersion.'}
                                </p>

                                {newsletterTemplate.perksText && (
                                  <div className="bg-amber-950/30 border border-amber-500/20 rounded-xl p-2.5">
                                    <span className="text-[10px] text-amber-300 font-bold uppercase tracking-wider block">Exclusive Member Privilege:</span>
                                    <p className="text-xs text-stone-300 mt-0.5">{newsletterTemplate.perksText}</p>
                                  </div>
                                )}

                                <div className="flex items-center justify-between pt-2 border-t border-white/5">
                                  <div>
                                    <span className="text-[10px] text-stone-400 block">Starting from</span>
                                    <span className="font-editorial text-base font-bold text-white">
                                      {formatPrice(selectedFeaturedTrip.price)}
                                    </span>
                                  </div>
                                  <a
                                    href={newsletterTemplate.ctaUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 text-stone-950 text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 shadow-md"
                                  >
                                    <span>{newsletterTemplate.ctaText || 'Reserve Journey'}</span>
                                    <ArrowRight className="w-3.5 h-3.5" />
                                  </a>
                                </div>
                              </div>
                            </div>
                          )}

                          {/* Concierge Sign-Off */}
                          <div className="pt-4 border-t border-white/10 text-xs text-stone-400 space-y-1">
                            <p className="font-semibold text-white">With warm regards,</p>
                            <p className="font-editorial text-amber-300 text-base font-bold">The Zentrevo Private Concierge</p>
                            <p className="text-[11px] text-stone-500">London • Paris • Mumbai • Tokyo</p>
                          </div>
                        </div>

                        {/* Email Footer */}
                        <div className="p-5 text-center bg-[#070e1c] border-t border-white/10 text-[10px] text-stone-500 space-y-1">
                          <p>© 2026 Zentrevo Journeys Private Limited. All rights reserved.</p>
                          <p>You received this dispatch because you subscribed to The Private Journal at zentrevo.in.</p>
                          <p className="text-stone-400 underline cursor-pointer">Unsubscribe from future dispatches</p>
                        </div>

                      </div>
                    </div>
                  </div>

                </div>

              </div>

              {/* ─── CONFIRMATION MODAL BEFORE MASS BROADCAST ────────────────── */}
              {showBroadcastConfirm && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-in fade-in duration-200">
                  <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-stone-200 text-stone-900 space-y-5">
                    <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center">
                      <Send className="w-6 h-6" />
                    </div>
                    <div>
                      <h3 className="text-lg font-bold text-stone-950">Confirm Mass Newsletter Broadcast?</h3>
                      <p className="text-xs text-stone-600 mt-2 leading-relaxed">
                        You are about to dispatch this edition directly to <strong>{subscriberCount} verified subscribers</strong>.
                      </p>
                    </div>

                    <div className="bg-stone-50 rounded-2xl p-3 border border-stone-200 text-xs space-y-1">
                      <p className="font-semibold text-stone-800">Subject: <span className="font-normal text-stone-600">{newsletterTemplate.subject}</span></p>
                      <p className="font-semibold text-stone-800">Sender: <span className="font-mono text-stone-600">contact@zentrevo.in</span></p>
                    </div>

                    <div className="flex items-center justify-end gap-3 pt-2">
                      <button
                        type="button"
                        onClick={() => setShowBroadcastConfirm(false)}
                        className="px-4 py-2.5 rounded-xl text-xs font-semibold text-stone-600 hover:text-stone-900 transition-colors cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={handleBroadcastNewsletter}
                        className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-stone-950 text-xs font-bold uppercase tracking-wider transition-all shadow-md cursor-pointer"
                      >
                        Authorize & Dispatch Now
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* ─── MODAL: EDIT WEEKLY NEWSLETTER SCHEDULE ─────────────────────── */}
              {isScheduleModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
                  <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-stone-200 text-stone-900 space-y-5">
                    <div className="flex items-center justify-between pb-3 border-b border-stone-100">
                      <div>
                        <span className="text-[10px] uppercase font-bold tracking-widest text-amber-800 block">Automation Timer</span>
                        <h3 className="font-editorial text-xl font-bold text-stone-950">Set Weekly Dispatch Schedule</h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => setIsScheduleModalOpen(false)}
                        className="w-8 h-8 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-700 flex items-center justify-center transition-all cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <p className="text-xs text-stone-600 leading-relaxed">
                      Time is India time (IST) only. Example: set 4:30 PM → mail goes out during 4:00–4:59 PM IST that weekday.
                    </p>

                    <form onSubmit={handleSaveSchedule} className="space-y-4">
                      <div>
                        <label className="text-xs font-semibold text-stone-700 uppercase tracking-wider block mb-1.5">
                          Day of the Week
                        </label>
                        <div className="grid grid-cols-4 gap-2">
                          {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map((day) => (
                            <button
                              key={day}
                              type="button"
                              onClick={() => setEditScheduleDay(day)}
                              className={`py-2 px-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                                editScheduleDay === day
                                  ? 'bg-stone-950 text-white font-bold'
                                  : 'bg-stone-50 border border-stone-200 text-stone-700 hover:bg-stone-100'
                              }`}
                            >
                              {day.slice(0, 3)}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="text-xs font-semibold text-stone-700 uppercase tracking-wider block mb-1.5">
                            Dispatch Time (IST)
                          </label>
                          <input
                            type="time"
                            value={editScheduleTime}
                            onChange={(e) => setEditScheduleTime(e.target.value || '15:30')}
                            className="w-full bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-xs text-stone-900 font-medium focus:outline-none focus:border-stone-900"
                          />
                        </div>
                        <div>
                          <label className="text-xs font-semibold text-stone-700 uppercase tracking-wider block mb-1.5">
                            Send Window
                          </label>
                          <div className="bg-stone-100 border border-stone-200 rounded-xl px-3 py-2 text-xs text-stone-700 font-medium truncate">
                            {(() => {
                              const h = Math.min(23, Math.max(0, parseInt(String(editScheduleTime || '15:30').split(':')[0], 10) || 15));
                              const start = formatIstLabel(`${String(h).padStart(2, '0')}:00`);
                              const endH = (h + 1) % 24;
                              const end = formatIstLabel(`${String(endH).padStart(2, '0')}:00`);
                              return `${start.replace(' IST', '')} – ${end}`;
                            })()}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-end gap-2 pt-3 border-t border-stone-100">
                        <button
                          type="button"
                          onClick={() => setIsScheduleModalOpen(false)}
                          className="px-4 py-2 rounded-xl text-xs font-semibold text-stone-600 hover:text-stone-900 transition-colors cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          className="px-5 py-2.5 rounded-xl bg-stone-950 hover:bg-stone-800 text-white text-xs font-bold uppercase tracking-wider transition-all shadow-md cursor-pointer"
                        >
                          Save Schedule
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              )}

            </div>
          )}

          {/* ─── TAB 5: CLIENTS & SUBSCRIBERS EMAILS DIRECTORY ────────────────────── */}
          {activeTab === 'emails' && (
            <div className="space-y-6 animate-in fade-in duration-200">
              
              {/* Top Banner Card */}
              <div className="bg-white rounded-2xl sm:rounded-3xl p-5 sm:p-6 border border-stone-200/90 shadow-sm space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h2 className="font-editorial text-xl sm:text-2xl font-bold tracking-tight text-stone-950">
                      Clients & Subscribers Directory
                    </h2>
                    <p className="text-xs text-stone-600 mt-1 max-w-2xl">
                      Master directory of all traveler inquiries and newsletter subscribers.
                    </p>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    <button
                      type="button"
                      onClick={handleExportUnifiedEmailsCSV}
                      className="px-3.5 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 border border-stone-200/80 text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 text-stone-500" />
                      <span>Export All CSV ({unifiedEmails.length})</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleSyncInquiriesToNewsletter}
                      disabled={isSyncingEmails}
                      className="px-4 py-2 rounded-xl bg-stone-950 hover:bg-stone-800 text-white text-xs font-bold uppercase tracking-wider flex items-center gap-2 transition-all shadow-sm cursor-pointer disabled:opacity-50"
                      title="Copy any inquiry emails that don't exist in the newsletter table"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isSyncingEmails ? 'animate-spin' : ''}`} />
                      <span>{isSyncingEmails ? 'Syncing...' : 'Sync Inquiries to Newsletter'}</span>
                    </button>
                  </div>
                </div>

                {/* Sub-Metrics Ribbon */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-stone-100">
                  <div className="bg-stone-50 p-3.5 rounded-2xl border border-stone-200/70">
                    <span className="text-[10px] text-stone-500 uppercase font-bold tracking-wider block">Total Unique Emails</span>
                    <span className="font-editorial text-2xl font-bold text-stone-950 mt-0.5 block">{unifiedEmails.length}</span>
                  </div>

                  <div className="bg-stone-50 p-3.5 rounded-2xl border border-stone-200/70">
                    <span className="text-[10px] text-stone-500 uppercase font-bold tracking-wider block">Newsletter Subscribers</span>
                    <span className="font-editorial text-2xl font-bold text-emerald-800 mt-0.5 block">
                      {unifiedEmails.filter(u => u.isSubscriber).length}
                    </span>
                  </div>

                  <div className="bg-stone-50 p-3.5 rounded-2xl border border-stone-200/70">
                    <span className="text-[10px] text-stone-500 uppercase font-bold tracking-wider block">Booking Inquiries</span>
                    <span className="font-editorial text-2xl font-bold text-sky-800 mt-0.5 block">
                      {unifiedEmails.filter(u => u.isInquiry).length}
                    </span>
                  </div>
                </div>
              </div>

              

              {/* Search & Filter Bar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 bg-stone-50 rounded-2xl border border-stone-200/80">
                <div className="relative flex-1 max-w-md">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
                  <input
                    type="text"
                    placeholder="Search by email, client name, voyage..."
                    value={emailSearch}
                    onChange={(e) => setEmailSearch(e.target.value)}
                    className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl bg-white border border-stone-200 text-stone-900 focus:outline-none focus:border-stone-800"
                  />
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto text-xs">
                  {['All', 'Newsletter Subscribers', 'Booking Inquiries'].map((filterOption) => (
                    <button
                      key={filterOption}
                      type="button"
                      onClick={() => setEmailFilter(filterOption)}
                      className={`px-3 py-1 rounded-lg font-medium whitespace-nowrap transition-all cursor-pointer ${
                        emailFilter === filterOption
                          ? 'bg-stone-950 text-white font-bold'
                          : 'bg-white text-stone-600 border border-stone-200 hover:bg-stone-100'
                      }`}
                    >
                      {filterOption}
                    </button>
                  ))}
                </div>
              </div>

              

              {/* Emails List */}
              <div className="grid grid-cols-1 gap-3">
                {unifiedEmails
                  .filter((item) => {
                    const q = emailSearch.toLowerCase().trim();
                    const matchesSearch = !q ||
                      item.email.toLowerCase().includes(q) ||
                      item.name.toLowerCase().includes(q) ||
                      item.destination.toLowerCase().includes(q);

                    let matchesFilter = true;
                    if (emailFilter === 'Newsletter Subscribers') matchesFilter = item.isSubscriber;
                    else if (emailFilter === 'Booking Inquiries') matchesFilter = item.isInquiry;

                    return matchesSearch && matchesFilter;
                  })
                  .map((item, idx) => (
                    <div
                      key={item.email + idx}
                      className="p-4 sm:p-5 rounded-2xl bg-white border border-stone-200/90 shadow-2xs hover:border-stone-400/80 transition-all flex flex-col md:flex-row md:items-center justify-between gap-4"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        {/* Avatar */}
                        <div className="w-10 h-10 rounded-full bg-stone-100 border border-stone-200 flex items-center justify-center font-editorial font-bold text-stone-800 shrink-0 text-sm">
                          {item.name ? item.name.charAt(0).toUpperCase() : item.email.charAt(0).toUpperCase()}
                        </div>

                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h4 className="font-editorial font-bold text-stone-950 text-base truncate">
                              {item.name}
                            </h4>

                            {/* Source Pills */}
                            {item.source === 'Client & Subscriber' ? (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-900 border border-amber-300">
                                Client & Subscriber
                              </span>
                            ) : item.isInquiry ? (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-50 text-sky-900 border border-sky-300">
                                Booking Inquiry
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-900 border border-emerald-300">
                                Newsletter Subscriber
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-3 text-xs text-stone-600 flex-wrap">
                            <span className="font-mono text-stone-800 font-medium">{item.email}</span>
                            {item.phone && <span>• {item.phone}</span>}
                            {item.destination && item.destination !== 'The Private Journal' && (
                              <span className="text-stone-500">• {item.destination}</span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Right Meta & Actions */}
                      <div className="flex items-center gap-2 self-end md:self-auto shrink-0">
                        <span className="text-[11px] text-stone-500 font-mono hidden sm:inline mr-2">
                          {item.date}
                        </span>

                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(item.email);
                            showToast(`Copied ${item.email}`);
                          }}
                          className="px-3 py-1.5 rounded-xl border border-stone-200 hover:bg-stone-100 text-stone-700 text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer"
                          title="Copy email address"
                        >
                          <Copy className="w-3 h-3 text-stone-400" />
                          <span>Copy</span>
                        </button>

                        <a
                          href={`mailto:${item.email}?subject=Zentrevo%20Concierge`}
                          className="px-3 py-1.5 rounded-xl bg-stone-950 hover:bg-stone-800 text-white text-xs font-semibold flex items-center gap-1.5 transition-all"
                        >
                          <Mail className="w-3 h-3" />
                          <span>Email</span>
                        </a>
                      </div>
                    </div>
                  ))}

                {unifiedEmails.length === 0 && (
                  <div className="p-12 text-center rounded-3xl bg-white border border-stone-200/90 space-y-3">
                    <AtSign className="w-8 h-8 text-stone-400 mx-auto" />
                    <h3 className="font-editorial text-lg font-bold text-stone-900">No Emails Recorded Yet</h3>
                    <p className="text-xs text-stone-500">Client booking inquiries and newsletter subscribers will appear here automatically.</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ─── TAB 6: THE PRIVATE JOURNAL / STORIES CMS ─────────────────────── */}
          {activeTab === 'blogs' && !isSalesRole && (
            <div className="space-y-6 animate-in fade-in duration-200">
              
              {/* Top Banner Card */}
              <div className="bg-white rounded-2xl sm:rounded-3xl p-5 sm:p-6 border border-stone-200/90 shadow-sm space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-[10px] uppercase font-bold tracking-widest text-amber-800">
                        Content Management System
                      </span>
                      <span className="text-stone-300">•</span>
                      <div
                        title={blogCloudState === 'local' ? 'Local only — Google / View Source will not see new journals until cloud sync succeeds' : undefined}
                        className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                          blogCloudState === 'local'
                            ? 'border-rose-200 bg-rose-50'
                            : 'border-stone-200 bg-stone-50'
                        }`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${
                          blogCloudState === 'synced' ? 'bg-emerald-500 animate-pulse' : blogCloudState === 'syncing' ? 'bg-amber-400 animate-spin' : 'bg-rose-500'
                        }`} />
                        <span className={blogCloudState === 'local' ? 'text-rose-800' : 'text-stone-600'}>
                          {blogCloudState === 'synced' ? 'Synced to Cloud (Supabase)' : blogCloudState === 'syncing' ? 'Syncing...' : 'Local Only — SEO Offline'}
                        </span>
                      </div>
                    </div>
                    <h2 className="font-editorial text-xl sm:text-2xl font-bold tracking-tight text-stone-950">
                      The Private Journal • Stories & Dispatches
                    </h2>
                    <p className="text-xs text-stone-600 mt-1 max-w-2xl">
                      Curate, publish, and edit bespoke luxury travel narratives, artisan studio profiles, and high-altitude dispatches.
                    </p>
                  </div>

                  {/* Actions: Add New Story & Reset */}
                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    <button
                      type="button"
                      onClick={handleResetBlogs}
                      className="px-3.5 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer border border-stone-200"
                      title="Restore original curated story defaults"
                    >
                      <RefreshCw className="w-3.5 h-3.5 text-stone-500" />
                      <span>Reset Defaults</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleOpenAddBlogModal}
                      className="px-4 py-2 rounded-xl bg-stone-950 hover:bg-stone-800 text-white text-xs font-bold uppercase tracking-wider flex items-center gap-2 transition-all shadow-md cursor-pointer hover:scale-[1.02]"
                    >
                      <Plus className="w-4 h-4 text-amber-400" />
                      <span>Curate New Story</span>
                    </button>
                  </div>
                </div>

                {/* KPI Metrics */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-stone-100">
                  <div className="bg-stone-50 p-3.5 rounded-2xl border border-stone-200/70">
                    <span className="text-[10px] text-stone-500 uppercase font-bold tracking-wider block">Total Published Stories</span>
                    <span className="font-editorial text-2xl font-bold text-stone-950 mt-0.5 block">{articles.length}</span>
                  </div>

                  <div className="bg-stone-50 p-3.5 rounded-2xl border border-stone-200/70">
                    <span className="text-[10px] text-stone-500 uppercase font-bold tracking-wider block">Active Categories</span>
                    <span className="font-editorial text-2xl font-bold text-amber-800 mt-0.5 block">
                      {new Set(articles.map(a => a.category)).size}
                    </span>
                  </div>

                  <div className="bg-stone-50 p-3.5 rounded-2xl border border-stone-200/70">
                    <span className="text-[10px] text-stone-500 uppercase font-bold tracking-wider block">Global Public Visibility</span>
                    <span className="font-editorial text-2xl font-bold text-emerald-800 mt-0.5 block">
                      Live on /journal
                    </span>
                  </div>
                </div>
              </div>

              {/* Search & Filter Bar */}
              <div className="bg-white rounded-2xl p-4 border border-stone-200/90 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={articleSearch}
                    onChange={(e) => setArticleSearch(e.target.value)}
                    placeholder="Search by title, destination, category, author..."
                    className="w-full pl-9 pr-4 py-2 text-xs rounded-xl bg-stone-50 border border-stone-200 text-stone-900 placeholder:text-stone-400 focus:outline-none focus:border-stone-950 focus:bg-white transition-all font-medium"
                  />
                  {articleSearch && (
                    <button
                      onClick={() => setArticleSearch('')}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 cursor-pointer text-xs"
                    >
                      Clear
                    </button>
                  )}
                </div>

                {/* Category Pills */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar scrollbar-none [scrollbar-width:none]">
                  {[
                    'All',
                    'Adventure & Seclusion',
                    'Culture & Philosophy',
                    'Artisan Heritage',
                    'Wellness Sanctuary',
                    'Culinary Expeditions'
                  ].map((cat) => (
                    <button
                      key={cat}
                      onClick={() => setSelectedBlogCategory(cat)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                        selectedBlogCategory === cat
                          ? 'bg-stone-950 text-white shadow-xs font-bold'
                          : 'bg-stone-100 text-stone-600 hover:bg-stone-200 hover:text-stone-950'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              {/* Articles Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {articles
                  .filter((item) => {
                    const q = articleSearch.toLowerCase().trim();
                    const matchesSearch = !q ||
                      (item.title && item.title.toLowerCase().includes(q)) ||
                      (item.destination && item.destination.toLowerCase().includes(q)) ||
                      (item.category && item.category.toLowerCase().includes(q)) ||
                      (item.author?.name && item.author.name.toLowerCase().includes(q)) ||
                      (item.excerpt && item.excerpt.toLowerCase().includes(q));

                    const matchesCategory = selectedBlogCategory === 'All' || item.category === selectedBlogCategory;
                    return matchesSearch && matchesCategory;
                  })
                  .map((article) => (
                    <div
                      key={article.id}
                      className="bg-white rounded-3xl overflow-hidden border border-stone-200/90 shadow-sm hover:shadow-md transition-all duration-300 flex flex-col group"
                    >
                      {/* Cover Photo */}
                      <div className="relative aspect-[16/10] overflow-hidden bg-stone-100">
                        <img
                          src={article.image || 'https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=720&q=75'}
                          alt={article.imageAlt || article.title}
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                          loading="lazy"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-stone-950/60 via-transparent to-transparent pointer-events-none" />

                        {/* Category & Read Time Tags */}
                        <div className="absolute top-3 left-3 right-3 flex items-center justify-between">
                          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-stone-950/85 text-white backdrop-blur-md border border-white/10 shadow-sm">
                            {article.category}
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-mono text-white bg-black/60 backdrop-blur-md border border-white/10">
                            {article.readTime}
                          </span>
                        </div>

                        {/* Destination */}
                        <div className="absolute bottom-3 left-3 flex items-center gap-1.5 text-xs font-semibold text-white">
                          <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                          <span className="drop-shadow-sm truncate">{article.destination}</span>
                        </div>
                      </div>

                      {/* Content Details */}
                      <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                        <div className="space-y-2">
                          <div className="flex items-center gap-1.5 text-[10px] font-mono text-amber-900 bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded-md w-fit">
                            <span className="text-stone-400 select-none">/journal/</span>
                            <span className="font-bold">{article.slug || getBlogSlug(article)}</span>
                          </div>

                          <h3 className="font-editorial text-base sm:text-lg font-bold text-stone-950 line-clamp-2 leading-snug group-hover:text-amber-800 transition-colors">
                            {article.title}
                          </h3>
                          <p className="text-xs text-stone-600 line-clamp-2 leading-relaxed font-normal">
                            {article.excerpt}
                          </p>

                          {article.pullQuote && (
                            <div className="pl-2.5 border-l-2 border-amber-500/50 italic text-[11px] text-stone-700 line-clamp-2 mt-2">
                              "{article.pullQuote}"
                            </div>
                          )}
                        </div>

                        {/* Author Byline & Publication Date */}
                        <div className="pt-3 border-t border-stone-100 flex items-center justify-between gap-3 text-xs">
                          <div className="flex items-center gap-2 min-w-0">
                            <img
                              src={article.author?.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80'}
                              alt={article.author?.name}
                              className="w-7 h-7 rounded-full object-cover shrink-0 ring-1 ring-stone-200"
                            />
                            <div className="min-w-0">
                              <p className="font-semibold text-stone-950 truncate text-[11px]">{article.author?.name}</p>
                              <p className="text-[10px] text-stone-500 truncate">{article.author?.role}</p>
                            </div>
                          </div>
                          <span className="text-[10px] text-stone-400 shrink-0 font-medium">{article.date}</span>
                        </div>

                        {/* Actions Bar */}
                        <div className="pt-2 flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenEditBlogModal(article)}
                            className="px-3 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3 text-stone-600" />
                            <span>Edit Story</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => openSeoPreview({
                              title: article.title,
                              slug: article.slug || getBlogSlug(article),
                              kind: 'journal',
                              cloudSaved: blogCloudState === 'synced'
                            })}
                            className="p-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 transition-colors cursor-pointer"
                            title="Preview SEO / View Source URL"
                            aria-label="Preview SEO / View Source URL"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              const slug = article.slug || getBlogSlug(article);
                              const fullUrl = `https://www.zentrevo.in/journal/${slug}`;
                              if (navigator.clipboard) {
                                navigator.clipboard.writeText(fullUrl);
                                showToast(`Copied route URL: /journal/${slug}`);
                              }
                            }}
                            className="p-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 transition-colors cursor-pointer"
                            title="Copy short URL route"
                            aria-label="Copy short URL route"
                          >
                            <Link2 className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDuplicateBlog(article)}
                            className="p-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 transition-colors cursor-pointer"
                            title="Duplicate story"
                            aria-label="Duplicate story"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDeleteBlog(article.id, article.title)}
                            className="p-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 transition-colors cursor-pointer"
                            title="Delete story"
                            aria-label="Delete story"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}

                {articles.length === 0 && (
                  <div className="col-span-full p-12 text-center rounded-3xl bg-white border border-stone-200/90 space-y-3">
                    <BookOpen className="w-8 h-8 text-stone-400 mx-auto" />
                    <h3 className="font-editorial text-lg font-bold text-stone-900">No Journal Stories Published Yet</h3>
                    <p className="text-xs text-stone-500">Click "+ Curate New Story" above to publish your first luxury narrative.</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ─── PARTNERS CMS ───────────────────────────────────────────────── */}
          {activeTab === 'partners' && !isSalesRole && (
            <div className="space-y-5 animate-in fade-in duration-300">
              <div className="bg-white rounded-3xl border border-stone-200/90 shadow-sm p-5 sm:p-6 space-y-4">
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 mb-2">
                      <div
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                          partnersCloudState === 'local'
                            ? 'bg-rose-50 text-rose-800 border-rose-200'
                            : 'bg-stone-50 text-stone-600 border-stone-200'
                        }`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${
                          partnersCloudState === 'synced' ? 'bg-emerald-500 animate-pulse' : partnersCloudState === 'syncing' ? 'bg-amber-400 animate-spin' : 'bg-rose-500'
                        }`} />
                        <span>
                          {partnersCloudState === 'synced' ? 'Synced to Cloud (Supabase)' : partnersCloudState === 'syncing' ? 'Syncing...' : 'Local Only'}
                        </span>
                      </div>
                    </div>
                    <h2 className="font-editorial text-xl sm:text-2xl font-bold tracking-tight text-stone-950">
                      Partners • Homepage Carousel
                    </h2>
                    <p className="text-xs text-stone-600 mt-1 max-w-2xl">
                      Manage brand partners shown in the left-to-right carousel under the homepage stats ribbon. Changes sync to the `partners` DB table and catalog storage.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    <button
                      type="button"
                      onClick={handleResetPartners}
                      className="px-3.5 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer border border-stone-200"
                    >
                      <RefreshCw className="w-3.5 h-3.5 text-stone-500" />
                      <span>Reset Defaults</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleOpenAddPartner}
                      className="px-4 py-2 rounded-xl bg-stone-950 hover:bg-stone-800 text-white text-xs font-bold uppercase tracking-wider flex items-center gap-2 transition-all shadow-md cursor-pointer hover:scale-[1.02]"
                    >
                      <Plus className="w-4 h-4 text-amber-400" />
                      <span>Add Partner</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-stone-100">
                  <div className="bg-stone-50 p-3.5 rounded-2xl border border-stone-200/70">
                    <span className="text-[10px] text-stone-500 uppercase font-bold tracking-wider block">Total Partners</span>
                    <span className="font-editorial text-2xl font-bold text-stone-950 mt-0.5 block">{partners.length}</span>
                  </div>
                  <div className="bg-stone-50 p-3.5 rounded-2xl border border-stone-200/70">
                    <span className="text-[10px] text-stone-500 uppercase font-bold tracking-wider block">Visible on Site</span>
                    <span className="font-editorial text-2xl font-bold text-emerald-800 mt-0.5 block">
                      {partners.filter((p) => p.active !== false).length}
                    </span>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-2xl p-4 border border-stone-200/90 shadow-sm">
                <div className="relative max-w-md">
                  <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={partnerSearch}
                    onChange={(e) => setPartnerSearch(e.target.value)}
                    placeholder="Search partners by name or tagline..."
                    className="w-full pl-9 pr-4 py-2 text-xs rounded-xl bg-stone-50 border border-stone-200 text-stone-900 placeholder:text-stone-400 focus:outline-none focus:border-stone-950 focus:bg-white transition-all font-medium"
                  />
                </div>
              </div>

              <div className="space-y-3">
                {partners
                  .filter((p) => {
                    const q = partnerSearch.toLowerCase().trim();
                    if (!q) return true;
                    return (
                      (p.name || '').toLowerCase().includes(q) ||
                      (p.tagline || '').toLowerCase().includes(q) ||
                      (p.website || '').toLowerCase().includes(q)
                    );
                  })
                  .map((partner) => {
                    const realIdx = partners.findIndex((p) => p.id === partner.id);
                    return (
                    <div
                      key={partner.id}
                      className="bg-white rounded-2xl border border-stone-200/90 shadow-sm p-4 flex flex-col sm:flex-row sm:items-center gap-4"
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        {partner.logo ? (
                          <img
                            src={partner.logo}
                            alt={partner.name}
                            className="w-12 h-12 rounded-xl object-contain bg-stone-50 border border-stone-100 p-1.5 shrink-0"
                            onError={(e) => { e.currentTarget.style.display = 'none'; }}
                          />
                        ) : (
                          <div className="w-12 h-12 rounded-xl bg-stone-100 border border-stone-200 flex items-center justify-center text-stone-700 font-bold shrink-0">
                            {(partner.name || 'P').charAt(0)}
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="text-sm font-bold text-stone-950 truncate">{partner.name}</h3>
                            <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                              partner.active !== false
                                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                : 'bg-stone-100 text-stone-500 border border-stone-200'
                            }`}>
                              {partner.active !== false ? 'Active' : 'Hidden'}
                            </span>
                          </div>
                          {partner.tagline && (
                            <p className="text-xs text-stone-500 mt-0.5 truncate">{partner.tagline}</p>
                          )}
                          {partner.website && (
                            <a
                              href={partner.website}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[11px] text-amber-800 hover:underline font-medium inline-flex items-center gap-1 mt-1"
                            >
                              <ExternalLink className="w-3 h-3" />
                              {partner.website.replace(/^https?:\/\//, '')}
                            </a>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={realIdx <= 0}
                          onClick={() => handleMovePartner(realIdx, -1)}
                          className="p-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 disabled:opacity-30 cursor-pointer"
                          title="Move up"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={realIdx < 0 || realIdx >= partners.length - 1}
                          onClick={() => handleMovePartner(realIdx, 1)}
                          className="p-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 disabled:opacity-30 cursor-pointer"
                          title="Move down"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenEditPartner(partner)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-semibold cursor-pointer"
                        >
                          <Edit3 className="w-3 h-3" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeletePartner(partner.id, partner.name)}
                          className="p-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 cursor-pointer"
                          title="Delete partner"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    );
                  })}

                {partners.length === 0 && (
                  <div className="p-12 text-center rounded-3xl bg-white border border-stone-200/90 space-y-3">
                    <Handshake className="w-8 h-8 text-stone-400 mx-auto" />
                    <h3 className="font-editorial text-lg font-bold text-stone-900">No Partners Yet</h3>
                    <p className="text-xs text-stone-500">Click “Add Partner” to populate the homepage carousel.</p>
                  </div>
                )}
              </div>
            </div>
          )}

        </div>
      </div>

      {/* ─── 3. EDITORIAL SLIDE-OVER DRAWER FOR ADD / EDIT TRIP ──────────────── */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-2 sm:p-6 animate-in fade-in duration-200">
          <div className="relative w-full max-w-2xl bg-white rounded-2xl sm:rounded-[32px] shadow-2xl border border-stone-200/90 overflow-hidden max-h-[94vh] flex flex-col">
            
            {/* Header */}
            <div className="px-4 sm:px-8 py-4 sm:py-5 border-b border-stone-100 flex items-center justify-between bg-stone-50/60">
              <div>
                <span className="text-[10px] uppercase font-bold tracking-widest text-amber-800 block">
                  {modalMode === 'add' ? 'New Catalogue Entry' : 'Editorial Card Modification'}
                </span>
                <h2 className="font-editorial text-xl sm:text-2xl font-bold text-stone-950 mt-0.5">
                  {modalMode === 'add' ? 'Curate New Expedition' : formData.title || 'Edit Itinerary'}
                </h2>
              </div>
              <button 
                onClick={() => setIsModalOpen(false)}
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-700 flex items-center justify-center transition-all cursor-pointer shrink-0"
              >
                <X className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleSaveTrip} className="p-4 sm:p-8 overflow-y-auto space-y-4 sm:space-y-5 flex-1">
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-stone-700 uppercase tracking-wider block mb-1.5">
                    Itinerary Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    placeholder="e.g. French Riviera & Monaco Yachting"
                    className="w-full bg-stone-50 border border-stone-300 rounded-2xl px-4 py-2.5 text-xs text-stone-900 focus:outline-none focus:border-stone-900 focus:bg-white transition-all font-medium"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-stone-700 uppercase tracking-wider block mb-1.5">
                    Country Tag *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.location}
                    onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                    placeholder="e.g. France, Italy, Greece"
                    className="w-full bg-stone-50 border border-stone-300 rounded-2xl px-4 py-2.5 text-xs text-stone-900 focus:outline-none focus:border-stone-900 focus:bg-white transition-all font-medium"
                  />
                </div>
              </div>

              {/* URL Keyword / Short Slug field with Live Preview */}
              <div>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 mb-1.5">
                  <label className="text-xs font-semibold text-stone-700 uppercase tracking-wider flex items-center gap-1.5">
                    <Link2 className="w-3.5 h-3.5 text-amber-500" />
                    <span>URL Keyword / Short Slug</span>
                  </label>
                  <span className="text-[11px] font-mono text-stone-500 truncate">
                    https://www.zentrevo.in/destinations/<span className="text-amber-600 font-bold">{formData.slug ? slugify(formData.slug) : getDestinationSlug(formData) || 'keyword'}</span>
                  </span>
                </div>
                <input
                  type="text"
                  value={formData.slug || ''}
                  onChange={(e) => setFormData({ ...formData, slug: e.target.value })}
                  placeholder={`e.g. ${formData.location ? slugify(formData.location.split(',')[0].trim()) : 'kolkata'}`}
                  className="w-full bg-stone-50 border border-stone-300 rounded-2xl px-4 py-2 text-xs text-stone-900 focus:outline-none focus:border-stone-900 focus:bg-white transition-all font-medium font-mono"
                />
                <span className="text-[10px] text-stone-400 mt-1 block">
                  Custom short keyword for the address bar (e.g. "kolkata", "amalfi", "manali"). Leave blank to auto-detect.
                </span>
              </div>

              

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="text-xs font-semibold text-stone-700 uppercase tracking-wider block mb-1.5">
                    Price Per Guest ({CURRENCY_SYMBOLS[currency]} {currency}) *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.price}
                    onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                    placeholder={currency === 'INR' ? 'e.g. 2,15,000' : `e.g. ${CURRENCY_SYMBOLS[currency]}2,850`}
                    className="w-full bg-stone-50 border border-stone-300 rounded-2xl px-4 py-2.5 text-xs text-stone-900 focus:outline-none focus:border-stone-900 focus:bg-white transition-all font-medium"
                  />
                  {(() => {
                    const previewStored = formatStoredAdminPrice(formData.price, currency);
                    const altCurrency = currency === 'INR' ? 'USD' : 'INR';
                    const altPreview = formatCurrencyPrice(previewStored, altCurrency, exchangeRates, currency);
                    if (!previewStored) return null;
                    return (
                      <span className="text-[10px] text-stone-500 mt-1 block font-mono">
                        Stores <strong className="text-stone-800">{previewStored}</strong> ({altPreview} on {altCurrency})
                      </span>
                    );
                  })()}
                </div>

                <div>
                  <label className="text-xs font-semibold text-stone-700 uppercase tracking-wider block mb-1.5">
                    Duration *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.duration}
                    onChange={(e) => setFormData({ ...formData, duration: e.target.value })}
                    placeholder="e.g. 7 Days / 6 Nights"
                    className="w-full bg-stone-50 border border-stone-300 rounded-2xl px-4 py-2.5 text-xs text-stone-900 focus:outline-none focus:border-stone-900 focus:bg-white transition-all font-medium"
                  />
                </div>

                <div className="relative" ref={badgeDropdownRef}>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-semibold text-stone-700 uppercase tracking-wider block">
                      Badge Category *
                    </label>
                    <button
                      type="button"
                      onClick={() => setIsCategoryManagerOpen(true)}
                      className="text-[11px] font-bold text-amber-700 hover:text-amber-900 underline cursor-pointer flex items-center gap-1"
                      title="Manage categories (add, edit, delete, reorder)"
                    >
                      <Tag className="w-3 h-3" />
                      <span>Manage Categories</span>
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setBadgeDropdownOpen(!badgeDropdownOpen)}
                    className="w-full bg-stone-50 border border-stone-300 hover:border-stone-400 rounded-2xl px-4 py-2.5 text-xs text-stone-900 flex items-center justify-between transition-all font-medium cursor-pointer"
                  >
                    <span>{formData.badge || 'Select Category'}</span>
                    <ChevronDown className={`w-3.5 h-3.5 text-stone-500 transition-transform duration-300 ${badgeDropdownOpen ? 'rotate-180' : ''}`} />
                  </button>

                  {/* Smooth Luxury Animated Menu */}
                  <div
                    className={`absolute left-0 right-0 top-full mt-2 rounded-2xl bg-white border border-stone-200/90 shadow-2xl p-2 z-50 transition-all duration-200 ease-out origin-top ${
                      badgeDropdownOpen 
                        ? 'opacity-100 scale-100 translate-y-0 pointer-events-auto' 
                        : 'opacity-0 scale-95 -translate-y-2 pointer-events-none'
                    }`}
                  >
                    <div className="max-h-60 overflow-y-auto space-y-1 pr-1 scrollbar-thin">
                      {badgeCategories.map((cat) => {
                        const isSelected = formData.badge === cat;
                        return (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => {
                              setFormData({ ...formData, badge: cat, category: cat });
                              setBadgeDropdownOpen(false);
                            }}
                            className={`w-full text-left px-3 py-2 text-xs rounded-xl flex items-center justify-between transition-all cursor-pointer ${
                              isSelected
                                ? 'bg-stone-950 text-white font-bold'
                                : 'hover:bg-stone-100 text-stone-800 font-medium'
                            }`}
                          >
                            <span>{cat}</span>
                            {isSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                    <div className="pt-2 mt-1 border-t border-stone-100">
                      <button
                        type="button"
                        onClick={() => {
                          setBadgeDropdownOpen(false);
                          setIsCategoryManagerOpen(true);
                        }}
                        className="w-full text-center py-2 px-3 rounded-xl text-[11px] font-bold text-amber-800 bg-amber-50 hover:bg-amber-100 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add / Manage Categories</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              

                            {/* Ratings, Reviews & Territory Row */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-stone-50/80 p-4 rounded-2xl border border-stone-200/80">
                <div>
                  <label className="text-xs font-semibold text-stone-700 uppercase tracking-wider block mb-1.5 flex items-center gap-1.5">
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                    <span>Rating (1.00 - 5.00) *</span>
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="1.0"
                    max="5.0"
                    required
                    value={formData.rating}
                    onChange={(e) => setFormData({ ...formData, rating: e.target.value })}
                    placeholder="e.g. 4.95"
                    className="w-full bg-white border border-stone-300 rounded-2xl px-4 py-2.5 text-xs text-stone-900 focus:outline-none focus:border-stone-900 transition-all font-semibold"
                  />
                  <span className="text-[10px] text-stone-500 mt-1 block">Visible on card star badge</span>
                </div>

                <div>
                  <label className="text-xs font-semibold text-stone-700 uppercase tracking-wider block mb-1.5 flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-stone-600" />
                    <span>Reviews Count *</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    required
                    value={formData.reviews}
                    onChange={(e) => setFormData({ ...formData, reviews: e.target.value })}
                    placeholder="e.g. 142"
                    className="w-full bg-white border border-stone-300 rounded-2xl px-4 py-2.5 text-xs text-stone-900 focus:outline-none focus:border-stone-900 transition-all font-semibold"
                  />
                  <span className="text-[10px] text-stone-500 mt-1 block">Verified traveler reviews count</span>
                </div>

                <div>
                  <label className="text-xs font-semibold text-stone-700 uppercase tracking-wider block mb-1.5 flex items-center gap-1.5">
                    <Globe2 className="w-3.5 h-3.5 text-stone-600" />
                    <span>Territory Filter *</span>
                  </label>
                  <select
                    value={formData.region || 'international'}
                    onChange={(e) => setFormData({ ...formData, region: e.target.value })}
                    className="w-full bg-white border border-stone-300 rounded-2xl px-4 py-2.5 text-xs text-stone-900 focus:outline-none focus:border-stone-900 transition-all font-semibold cursor-pointer"
                  >
                    <option value="international">International</option>
                    <option value="national">National (India)</option>
                  </select>
                  <span className="text-[10px] text-stone-500 mt-1 block">Powers National/International switch</span>
                </div>

                {formData.region === 'national' && (
                  <div>
                    <label className="text-xs font-semibold text-stone-700 uppercase tracking-wider block mb-1.5 flex items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-amber-600" />
                        <span>Indian State / UT *</span>
                      </span>
                      <span className="text-[10px] text-amber-800 font-mono font-bold bg-amber-100 px-1.5 py-0.5 rounded">Map Anchor</span>
                    </label>
                    <select
                      value={formData.state || ''}
                      onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                      className="w-full bg-white border border-amber-300 rounded-2xl px-4 py-2.5 text-xs text-stone-900 focus:outline-none focus:border-stone-900 transition-all font-semibold cursor-pointer"
                    >
                      <option value="">-- Auto-detect from Location --</option>
                      {INDIAN_STATES_LIST.map((st) => (
                        <option key={st} value={st}>{st}</option>
                      ))}
                    </select>
                    <span className="text-[10px] text-stone-500 mt-1 block">
                      Anchors this card directly to its exact state on the Sovereign India Map
                    </span>
                  </div>
                )}
              </div>

              {/* Live Interactive Map Geo-Resolution Badge */}
              {formData.region === 'national' ? (() => {
                const geo = resolveIndiaCoordinates(formData.location, formData.title, formData.lat, formData.lng, formData.mapX, formData.mapY, formData.state);
                return (
                  <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-stone-800 space-y-2 animate-fadeIn">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-bold text-amber-950">
                        <MapPin className="w-4 h-4 text-amber-600 shrink-0" />
                        <span>Interactive India Map Placement</span>
                      </div>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-400 text-stone-950 font-bold uppercase tracking-wider">
                        Auto-Pinned
                      </span>
                    </div>

                    <div className="text-xs text-stone-700 flex flex-wrap items-center gap-2">
                      <span>Mapped to: <strong className="text-stone-900">{geo.cityName}</strong> ({geo.state})</span>
                      <span className="text-stone-400">•</span>
                      <span className="font-mono text-[11px] text-amber-800 bg-amber-100/80 px-1.5 py-0.5 rounded">{geo.coordinates}</span>
                    </div>

                    <p className="text-[11px] text-stone-600 leading-relaxed">
                      {geo.matched 
                        ? '✓ Automatically recognized with cartography coordinates. A golden beacon will automatically appear on the Sovereign India Map!'
                        : 'Include a known Indian city name in Location (e.g. "Jaipur, Rajasthan", "Manali", "Mumbai") or enter custom coordinates below.'}
                    </p>

                    <details className="text-[11px] text-stone-600 pt-1">
                      <summary className="cursor-pointer hover:text-stone-950 font-semibold select-none">
                        Fine-tune GPS / Map Coordinates (Optional)
                      </summary>
                      <div className="grid grid-cols-2 gap-2 mt-2 pt-2 border-t border-amber-500/20">
                        <div>
                          <label className="text-[10px] uppercase font-bold text-stone-600 block mb-1">Latitude (°N)</label>
                          <input 
                            type="text" 
                            value={formData.lat || ''} 
                            onChange={(e) => setFormData({ ...formData, lat: e.target.value })} 
                            placeholder="e.g. 26.9124" 
                            className="w-full bg-white border border-stone-300 rounded-xl px-2.5 py-1.5 text-xs text-stone-900 focus:outline-none focus:border-stone-900"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] uppercase font-bold text-stone-600 block mb-1">Longitude (°E)</label>
                          <input 
                            type="text" 
                            value={formData.lng || ''} 
                            onChange={(e) => setFormData({ ...formData, lng: e.target.value })} 
                            placeholder="e.g. 75.7873" 
                            className="w-full bg-white border border-stone-300 rounded-xl px-2.5 py-1.5 text-xs text-stone-900 focus:outline-none focus:border-stone-900"
                          />
                        </div>
                      </div>
                    </details>
                  </div>
                );
              })() : (() => {
                const geo = resolveWorldCoordinates(formData.location, formData.title, formData.lat, formData.lng, formData.mapX, formData.mapY);
                return (
                  <div className="p-3.5 rounded-2xl bg-blue-500/10 border border-blue-500/30 text-stone-800 space-y-2 animate-fadeIn">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-bold text-blue-950">
                        <Globe2 className="w-4 h-4 text-blue-600 shrink-0" />
                        <span>Interactive World Map Placement</span>
                      </div>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-blue-400 text-stone-950 font-bold uppercase tracking-wider">
                        Auto-Pinned
                      </span>
                    </div>

                    <div className="text-xs text-stone-700 flex flex-wrap items-center gap-2">
                      <span>Mapped to: <strong className="text-stone-900">{geo.cityName}</strong> ({geo.country})</span>
                      <span className="text-stone-400">•</span>
                      <span className="font-mono text-[11px] text-blue-800 bg-blue-100/80 px-1.5 py-0.5 rounded">{geo.coordinates}</span>
                    </div>

                    <p className="text-[11px] text-stone-600 leading-relaxed">
                      {geo.matched 
                        ? '✓ Automatically recognized on global surveyor coordinates. A golden beacon will automatically appear on the Sovereign World Map!'
                        : 'Include a known country or city name in Location (e.g. "Amalfi, Italy", "Kyoto, Japan", "Swiss Alps") or enter custom coordinates below.'}
                    </p>

                    <details className="text-[11px] text-stone-600 pt-1">
                      <summary className="cursor-pointer hover:text-stone-950 font-semibold select-none">
                        Fine-tune GPS / World Coordinates (Optional)
                      </summary>
                      <div className="grid grid-cols-2 gap-2 mt-2 pt-2 border-t border-blue-500/20">
                        <div>
                          <label className="text-[10px] uppercase font-bold text-stone-600 block mb-1">Latitude (°)</label>
                          <input 
                            type="text" 
                            value={formData.lat || ''} 
                            onChange={(e) => setFormData({ ...formData, lat: e.target.value })} 
                            placeholder="e.g. 40.6340" 
                            className="w-full bg-white border border-stone-300 rounded-xl px-2.5 py-1.5 text-xs text-stone-900 focus:outline-none focus:border-stone-900"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] uppercase font-bold text-stone-600 block mb-1">Longitude (°)</label>
                          <input 
                            type="text" 
                            value={formData.lng || ''} 
                            onChange={(e) => setFormData({ ...formData, lng: e.target.value })} 
                            placeholder="e.g. 14.6027" 
                            className="w-full bg-white border border-stone-300 rounded-xl px-2.5 py-1.5 text-xs text-stone-900 focus:outline-none focus:border-stone-900"
                          />
                        </div>
                      </div>
                    </details>
                  </div>
                );
              })()}

              {/* Cover Image Dual Mode (Upload Image or Image URL) & Instant Photo Picker */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-stone-700 uppercase tracking-wider block">
                    Cover Photography *
                  </label>

                  {/* Dual Mode Switcher: Upload Image vs Image URL */}
                  <div className="inline-flex items-center p-0.5 rounded-xl bg-stone-100 border border-stone-200 text-xs font-medium">
                    <button
                      type="button"
                      onClick={() => setDestImageInputMode('upload')}
                      className={`px-3 py-1 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                        destImageInputMode === 'upload'
                          ? 'bg-stone-900 text-white shadow-xs font-semibold'
                          : 'text-stone-600 hover:text-stone-900'
                      }`}
                    >
                      <UploadCloud className="w-3.5 h-3.5" />
                      <span>Upload Image</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDestImageInputMode('url')}
                      className={`px-3 py-1 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                        destImageInputMode === 'url'
                          ? 'bg-stone-900 text-white shadow-xs font-semibold'
                          : 'text-stone-600 hover:text-stone-900'
                      }`}
                    >
                      <Link2 className="w-3.5 h-3.5" />
                      <span>Image URL</span>
                    </button>
                  </div>
                </div>

                {destImageInputMode === 'upload' ? (
                  <div>
                    {/* File Upload Dropzone */}
                    <label 
                      htmlFor="dest-cover-image-upload"
                      className={`relative border-2 border-dashed rounded-2xl p-4 flex flex-col items-center justify-center text-center cursor-pointer transition-all duration-200 group ${
                        formData.image 
                          ? 'border-emerald-300 bg-emerald-50/40 hover:bg-emerald-50/70' 
                          : 'border-stone-300 hover:border-stone-500 bg-stone-50/70 hover:bg-stone-50'
                      }`}
                    >
                      <input
                        id="dest-cover-image-upload"
                        type="file"
                        accept="image/*"
                        onChange={handleDestImageFileUpload}
                        className="hidden"
                        disabled={isUploadingDestImage}
                      />

                      {isUploadingDestImage ? (
                        <div className="flex items-center gap-2 py-2">
                          <RefreshCw className="w-5 h-5 text-stone-600 animate-spin" />
                          <span className="text-xs font-semibold text-stone-700">Processing & optimizing image...</span>
                        </div>
                      ) : formData.image ? (
                        <div className="flex items-center justify-between w-full px-2">
                          <div className="flex items-center gap-3 text-left">
                            <div className="w-10 h-10 rounded-xl overflow-hidden bg-white border border-stone-200 shrink-0">
                              <img src={formData.image} alt="Thumbnail" className="w-full h-full object-cover" />
                            </div>
                            <div className="truncate max-w-[200px] sm:max-w-[280px]">
                              <span className="text-xs font-bold text-emerald-800 flex items-center gap-1">
                                <Check className="w-3.5 h-3.5 text-emerald-600" /> Image Attached
                              </span>
                              <span className="text-[10px] text-stone-500">Click to change file from device</span>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              setFormData(prev => ({ ...prev, image: '' }));
                            }}
                            className="text-[11px] text-rose-600 hover:text-rose-800 font-semibold px-2 py-1 rounded-lg hover:bg-rose-50"
                          >
                            Remove
                          </button>
                        </div>
                      ) : (
                        <div className="py-2">
                          <div className="w-10 h-10 rounded-full bg-stone-200/80 flex items-center justify-center mx-auto mb-2 text-stone-600 group-hover:scale-110 transition-transform">
                            <UploadCloud className="w-5 h-5" />
                          </div>
                          <span className="text-xs font-bold text-stone-800 block">
                            Click to upload destination photo or drag & drop
                          </span>
                          <span className="text-[11px] text-stone-500 block mt-0.5">
                            JPG, PNG, WEBP, AVIF (auto-optimized)
                          </span>
                        </div>
                      )}
                    </label>
                  </div>
                ) : (
                  <div>
                    <input
                      type="url"
                      required
                      value={formData.image}
                      onChange={(e) => setFormData({ ...formData, image: e.target.value })}
                      placeholder="https://images.unsplash.com/photo-..."
                      className="w-full bg-stone-50 border border-stone-300 rounded-2xl px-4 py-2.5 text-xs text-stone-900 focus:outline-none focus:border-stone-900 focus:bg-white transition-all font-medium"
                    />
                  </div>
                )}

                {/* Instant Curated Photo Presets */}
                <div className="mt-2.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-stone-600 block mb-1.5">
                    Click to attach curated editorial photo:
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {curatedPhotos.map((photo, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => setFormData({ ...formData, image: photo.url, location: formData.location || photo.location })}
                        className={`p-1 rounded-xl border text-left flex items-center gap-2 transition-all cursor-pointer ${
                          formData.image === photo.url ? 'border-stone-950 bg-stone-100' : 'border-stone-200 hover:border-stone-400 bg-white'
                        }`}
                      >
                        <img src={photo.url} alt={photo.title} className="w-8 h-8 rounded-lg object-cover shrink-0" />
                        <span className="text-[10px] text-stone-800 font-medium truncate">{photo.title}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Live Preview of Selected Photo */}
                {formData.image && (
                  <div className="mt-3 aspect-[16/7] w-full rounded-2xl overflow-hidden border border-stone-200 relative shadow-inner">
                    <img src={formData.image} alt="Preview" className="w-full h-full object-cover" />
                    <span className="absolute bottom-2 right-3 text-[10px] bg-black/70 text-white px-2 py-0.5 rounded-full backdrop-blur-sm">
                      Live Preview
                    </span>
                  </div>
                )}
              </div>

              {/* Description */}
              <div>
                <label className="text-xs font-semibold text-stone-700 uppercase tracking-wider block mb-1.5">
                  Editorial Atmosphere & Description *
                </label>
                <textarea
                  rows={3}
                  required
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Describe the private villa stays, chartered yacht pacing, and cultural encounters..."
                  className="w-full bg-stone-50 border border-stone-300 rounded-2xl p-3 text-xs text-stone-900 focus:outline-none focus:border-stone-900 focus:bg-white transition-all leading-relaxed"
                />
              </div>

              {/* Highlights */}
              <div>
                <label className="text-xs font-semibold text-stone-700 uppercase tracking-wider block mb-1.5">
                  Signature Highlights (comma-separated list)
                </label>
                <input
                  type="text"
                  value={formData.highlights}
                  onChange={(e) => setFormData({ ...formData, highlights: e.target.value })}
                  placeholder="e.g. Private yacht charter, Lemon grove wine tasting, Helicopter transfer"
                  className="w-full bg-stone-50 border border-stone-300 rounded-2xl px-4 py-2.5 text-xs text-stone-900 focus:outline-none focus:border-stone-900 focus:bg-white transition-all"
                />
              </div>

              {/* External / Useful Links */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <label className="text-xs font-semibold text-stone-700 uppercase tracking-wider flex items-center gap-1.5">
                      <ExternalLink className="w-3.5 h-3.5 text-amber-500" />
                      <span>External Links</span>
                    </label>
                    <p className="text-[10px] text-stone-400 mt-0.5">
                      Optional outbound links shown on the destination detail page.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setFormData({
                      ...formData,
                      externalLinks: [...(formData.externalLinks || []), { label: '', url: '' }]
                    })}
                    className="px-3 py-1.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-stone-100 hover:bg-stone-200 text-stone-800 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    Add Link
                  </button>
                </div>

                {(formData.externalLinks || []).length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-stone-300 bg-stone-50 px-4 py-3 text-[11px] text-stone-500">
                    No external links yet. Click <strong>Add Link</strong> to attach resources for this itinerary.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {(formData.externalLinks || []).map((link, idx) => (
                      <div
                        key={`dest-link-${idx}`}
                        className="grid grid-cols-1 sm:grid-cols-[1fr_1.4fr_auto] gap-2 items-start rounded-2xl border border-stone-200 bg-stone-50/80 p-3"
                      >
                        <input
                          type="text"
                          value={link.label || ''}
                          onChange={(e) => {
                            const next = [...(formData.externalLinks || [])];
                            next[idx] = { ...next[idx], label: e.target.value };
                            setFormData({ ...formData, externalLinks: next });
                          }}
                          placeholder="Link title (e.g. Hotel brochure)"
                          className="w-full bg-white border border-stone-300 rounded-xl px-3 py-2 text-xs text-stone-900 focus:outline-none focus:border-stone-900"
                        />
                        <input
                          type="url"
                          value={link.url || ''}
                          onChange={(e) => {
                            const next = [...(formData.externalLinks || [])];
                            next[idx] = { ...next[idx], url: e.target.value };
                            setFormData({ ...formData, externalLinks: next });
                          }}
                          placeholder="https://example.com/resource"
                          className="w-full bg-white border border-stone-300 rounded-xl px-3 py-2 text-xs text-stone-900 focus:outline-none focus:border-stone-900 font-mono"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const next = (formData.externalLinks || []).filter((_, i) => i !== idx);
                            setFormData({ ...formData, externalLinks: next });
                          }}
                          className="p-2 rounded-xl text-rose-600 hover:bg-rose-50 border border-transparent hover:border-rose-200 cursor-pointer self-center"
                          title="Remove link"
                          aria-label="Remove link"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="pt-4 border-t border-stone-200 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-5 py-2.5 rounded-full text-xs font-semibold text-stone-600 hover:text-stone-950 transition-colors cursor-pointer"
                >
                  Discard
                </button>

                <button
                  type="submit"
                  className="px-7 py-3 rounded-full text-xs font-bold uppercase tracking-wider bg-stone-950 text-white hover:bg-stone-800 transition-all shadow-lg cursor-pointer hover:scale-[1.02]"
                >
                  {modalMode === 'add' ? 'Publish Itinerary' : 'Save Modifications'}
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

      {/* ─── 3.5 EDITORIAL MODAL FOR ADD / EDIT JOURNAL STORY ───────────────── */}
      {isBlogModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-2 sm:p-6 animate-in fade-in duration-200">
          <div className="relative w-full max-w-3xl bg-white rounded-2xl sm:rounded-[32px] shadow-2xl border border-stone-200/90 overflow-hidden max-h-[94vh] flex flex-col">
            
            {/* Header */}
            <div className="px-4 sm:px-8 py-4 sm:py-5 border-b border-stone-100 flex items-center justify-between bg-stone-50/60 shrink-0">
              <div>
                <span className="text-[10px] uppercase font-bold tracking-widest text-amber-800 block">
                  {blogModalMode === 'add' ? 'New Journal Dispatch' : 'Story Content Modification'}
                </span>
                <h2 className="font-editorial text-xl sm:text-2xl font-bold text-stone-950 mt-0.5 truncate max-w-xl">
                  {blogModalMode === 'add' ? 'Curate New Travel Story' : blogFormData.title || 'Edit Story'}
                </h2>
              </div>
              <button 
                type="button"
                onClick={() => setIsBlogModalOpen(false)}
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-700 flex items-center justify-center transition-all cursor-pointer shrink-0"
                aria-label="Close story modal"
              >
                <X className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleSaveBlog} className="p-4 sm:p-8 overflow-y-auto space-y-4 sm:space-y-5 flex-1">
              
              {/* Row 1: Title & Destination */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-stone-700 uppercase tracking-wider block mb-1.5">
                    Story Headline / Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={blogFormData.title}
                    onChange={(e) => setBlogFormData({ ...blogFormData, title: e.target.value })}
                    placeholder="e.g. Remote Destinations and Hidden Hideaways in 2026"
                    className="w-full bg-stone-50 border border-stone-300 rounded-2xl px-4 py-2.5 text-xs text-stone-900 focus:outline-none focus:border-stone-900 focus:bg-white transition-all font-medium"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-stone-700 uppercase tracking-wider block mb-1.5">
                    Destination / Geographic Focus *
                  </label>
                  <input
                    type="text"
                    required
                    value={blogFormData.destination}
                    onChange={(e) => setBlogFormData({ ...blogFormData, destination: e.target.value })}
                    placeholder="e.g. Nubra Valley, Ladakh"
                    className="w-full bg-stone-50 border border-stone-300 rounded-2xl px-4 py-2.5 text-xs text-stone-900 focus:outline-none focus:border-stone-900 focus:bg-white transition-all font-medium"
                  />
                </div>
              </div>

              {/* URL Route Keyword / Custom Slug Box */}
              <div className="p-4 rounded-2xl bg-amber-500/5 border border-amber-500/20 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <label className="text-xs font-semibold text-stone-800 uppercase tracking-wider flex items-center gap-2">
                    <span>URL Route Keyword / Custom Slug</span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-900 font-mono">
                      SEO Short URL
                    </span>
                  </label>
                  <span className="text-[11px] text-stone-500">
                    Keyword displayed in the browser address bar
                  </span>
                </div>

                <div className="flex items-center rounded-xl bg-white border border-stone-300 focus-within:border-stone-900 focus-within:ring-1 focus-within:ring-stone-900 transition-all overflow-hidden px-3.5 py-2 text-xs">
                  <span className="text-stone-400 font-mono select-none font-medium mr-1 shrink-0">/journal/</span>
                  <input
                    type="text"
                    value={blogFormData.slug || ''}
                    onChange={(e) => setBlogFormData({ ...blogFormData, slug: slugify(e.target.value) })}
                    placeholder={slugify(blogFormData.destination?.split(',')[0] || blogFormData.title?.split(' ').slice(0, 3).join('-') || 'keyword')}
                    className="w-full bg-transparent text-xs text-stone-900 font-mono focus:outline-none font-semibold"
                  />
                  {blogFormData.slug && (
                    <button
                      type="button"
                      onClick={() => setBlogFormData({ ...blogFormData, slug: '' })}
                      className="text-stone-400 hover:text-stone-700 text-[10px] font-mono px-1.5 py-0.5 rounded hover:bg-stone-100 transition-colors cursor-pointer shrink-0 ml-1"
                      title="Clear to auto-generate"
                    >
                      Clear
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-stone-500 pt-0.5">
                  <span className="font-mono text-[11px] truncate">
                    Live Route: <span className="text-amber-800 font-semibold">https://www.zentrevo.in/journal/{blogFormData.slug || slugify(blogFormData.destination?.split(',')[0] || blogFormData.title?.split(' ').slice(0, 3).join('-') || 'custom-keyword')}</span>
                  </span>
                  <span className="text-[10px] text-stone-400">
                    If left empty, a short keyword route is auto-derived from destination or title
                  </span>
                </div>
              </div>

              {/* Row 2: Category, Read Time, Date */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="text-xs font-semibold text-stone-700 uppercase tracking-wider block mb-1.5">
                    Category *
                  </label>
                  <select
                    value={blogFormData.category}
                    onChange={(e) => setBlogFormData({ ...blogFormData, category: e.target.value })}
                    className="w-full bg-stone-50 border border-stone-300 rounded-2xl px-3 py-2.5 text-xs text-stone-900 focus:outline-none focus:border-stone-900 focus:bg-white transition-all font-medium"
                  >
                    <option value="Adventure & Seclusion">Adventure & Seclusion</option>
                    <option value="Culture & Philosophy">Culture & Philosophy</option>
                    <option value="Artisan Heritage">Artisan Heritage</option>
                    <option value="Wellness Sanctuary">Wellness Sanctuary</option>
                    <option value="Culinary Expeditions">Culinary Expeditions</option>
                    <option value="Wildlife & Conservation">Wildlife & Conservation</option>
                    <option value="Architectural Journeys">Architectural Journeys</option>
                    <option value="Royal Legacies">Royal Legacies</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-stone-700 uppercase tracking-wider block mb-1.5">
                    Estimated Read Time
                  </label>
                  <input
                    type="text"
                    value={blogFormData.readTime}
                    onChange={(e) => setBlogFormData({ ...blogFormData, readTime: e.target.value })}
                    placeholder="e.g. 5 min read"
                    className="w-full bg-stone-50 border border-stone-300 rounded-2xl px-4 py-2.5 text-xs text-stone-900 focus:outline-none focus:border-stone-900 focus:bg-white transition-all font-medium"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-stone-700 uppercase tracking-wider block mb-1.5">
                    Publication Date
                  </label>
                  <input
                    type="text"
                    value={blogFormData.date}
                    onChange={(e) => setBlogFormData({ ...blogFormData, date: e.target.value })}
                    placeholder="e.g. November 13, 2026"
                    className="w-full bg-stone-50 border border-stone-300 rounded-2xl px-4 py-2.5 text-xs text-stone-900 focus:outline-none focus:border-stone-900 focus:bg-white transition-all font-medium"
                  />
                </div>
              </div>

              {/* Row 3: Author / Curator Byline */}
              <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200/80 space-y-3">
                <span className="text-[10px] uppercase font-bold tracking-wider text-stone-500 block">
                  Author / Byline Details
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-[11px] font-semibold text-stone-700 block mb-1">
                      Author Name
                    </label>
                    <input
                      type="text"
                      value={blogFormData.authorName}
                      onChange={(e) => setBlogFormData({ ...blogFormData, authorName: e.target.value })}
                      placeholder="e.g. Elena Rostova"
                      className="w-full bg-white border border-stone-300 rounded-xl px-3 py-2 text-xs text-stone-900 focus:outline-none focus:border-stone-900"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold text-stone-700 block mb-1">
                      Author Role / Title
                    </label>
                    <input
                      type="text"
                      value={blogFormData.authorRole}
                      onChange={(e) => setBlogFormData({ ...blogFormData, authorRole: e.target.value })}
                      placeholder="e.g. Private Expedition Curator"
                      className="w-full bg-white border border-stone-300 rounded-xl px-3 py-2 text-xs text-stone-900 focus:outline-none focus:border-stone-900"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold text-stone-700 block mb-1">
                      Author Avatar URL
                    </label>
                    <input
                      type="url"
                      value={blogFormData.authorAvatar}
                      onChange={(e) => setBlogFormData({ ...blogFormData, authorAvatar: e.target.value })}
                      placeholder="https://images.unsplash.com/..."
                      className="w-full bg-white border border-stone-300 rounded-xl px-3 py-2 text-xs text-stone-900 focus:outline-none focus:border-stone-900"
                    />
                  </div>
                </div>
              </div>

              {/* Row 4: Photography / Cover Image with Dual Option (Upload Image or Image URL) */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-stone-700 uppercase tracking-wider block">
                    Cover Photography
                  </label>
                  
                  {/* Dual Mode Switcher: Upload Image vs Image URL */}
                  <div className="inline-flex items-center p-0.5 rounded-xl bg-stone-100 border border-stone-200 text-xs font-medium">
                    <button
                      type="button"
                      onClick={() => setBlogImageInputMode('upload')}
                      className={`px-3 py-1 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                        blogImageInputMode === 'upload'
                          ? 'bg-stone-900 text-white shadow-xs font-semibold'
                          : 'text-stone-600 hover:text-stone-900'
                      }`}
                    >
                      <UploadCloud className="w-3.5 h-3.5" />
                      <span>Upload Image</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setBlogImageInputMode('url')}
                      className={`px-3 py-1 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                        blogImageInputMode === 'url'
                          ? 'bg-stone-900 text-white shadow-xs font-semibold'
                          : 'text-stone-600 hover:text-stone-900'
                      }`}
                    >
                      <Link2 className="w-3.5 h-3.5" />
                      <span>Image URL</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
                  <div className="sm:col-span-2 space-y-3">
                    {blogImageInputMode === 'upload' ? (
                      <div>
                        {/* File Upload Dropzone */}
                        <label 
                          htmlFor="blog-cover-image-upload"
                          className={`relative border-2 border-dashed rounded-2xl p-4 flex flex-col items-center justify-center text-center cursor-pointer transition-all duration-200 group ${
                            blogFormData.image 
                              ? 'border-emerald-300 bg-emerald-50/40 hover:bg-emerald-50/70' 
                              : 'border-stone-300 hover:border-stone-500 bg-stone-50/70 hover:bg-stone-50'
                          }`}
                        >
                          <input
                            id="blog-cover-image-upload"
                            type="file"
                            accept="image/*"
                            onChange={handleBlogImageFileUpload}
                            className="hidden"
                            disabled={isUploadingBlogImage}
                          />

                          {isUploadingBlogImage ? (
                            <div className="flex items-center gap-2 py-2">
                              <RefreshCw className="w-5 h-5 text-stone-600 animate-spin" />
                              <span className="text-xs font-semibold text-stone-700">Processing & optimizing image...</span>
                            </div>
                          ) : blogFormData.image ? (
                            <div className="flex items-center justify-between w-full px-2">
                              <div className="flex items-center gap-3 text-left">
                                <div className="w-10 h-10 rounded-xl overflow-hidden bg-white border border-stone-200 shrink-0">
                                  <img src={blogFormData.image} alt="Thumbnail" className="w-full h-full object-cover" />
                                </div>
                                <div className="truncate max-w-[200px] sm:max-w-[260px]">
                                  <span className="text-xs font-bold text-emerald-800 flex items-center gap-1">
                                    <Check className="w-3.5 h-3.5 text-emerald-600" /> Image Attached
                                  </span>
                                  <span className="text-[10px] text-stone-500">Click to change file from device</span>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  setBlogFormData(prev => ({ ...prev, image: '' }));
                                }}
                                className="text-[11px] text-rose-600 hover:text-rose-800 font-semibold px-2 py-1 rounded-lg hover:bg-rose-50"
                              >
                                Remove
                              </button>
                            </div>
                          ) : (
                            <div className="py-2">
                              <div className="w-10 h-10 rounded-full bg-stone-200/80 flex items-center justify-center mx-auto mb-2 text-stone-600 group-hover:scale-110 transition-transform">
                                <UploadCloud className="w-5 h-5" />
                              </div>
                              <span className="text-xs font-bold text-stone-800 block">
                                Click to upload image or drag & drop
                              </span>
                              <span className="text-[11px] text-stone-500 block mt-0.5">
                                JPG, PNG, WEBP, AVIF (auto-optimized)
                              </span>
                            </div>
                          )}
                        </label>
                      </div>
                    ) : (
                      <div>
                        <label className="text-[11px] font-semibold text-stone-600 uppercase tracking-wider block mb-1">
                          Cover Photography Image URL
                        </label>
                        <input
                          type="url"
                          value={blogFormData.image}
                          onChange={(e) => setBlogFormData({ ...blogFormData, image: e.target.value })}
                          placeholder="https://images.unsplash.com/photo-..."
                          className="w-full bg-stone-50 border border-stone-300 rounded-2xl px-4 py-2.5 text-xs text-stone-900 focus:outline-none focus:border-stone-900 focus:bg-white transition-all font-medium"
                        />
                      </div>
                    )}

                    <div>
                      <label className="text-xs font-semibold text-stone-700 uppercase tracking-wider block mb-1.5">
                        Image Alt Text (SEO & Accessibility)
                      </label>
                      <input
                        type="text"
                        value={blogFormData.imageAlt}
                        onChange={(e) => setBlogFormData({ ...blogFormData, imageAlt: e.target.value })}
                        placeholder="e.g. Machu Picchu Inca citadel in Peru with stone terraces"
                        className="w-full bg-stone-50 border border-stone-300 rounded-2xl px-4 py-2.5 text-xs text-stone-900 focus:outline-none focus:border-stone-900 focus:bg-white transition-all font-medium"
                      />
                    </div>
                  </div>

                  {/* Live Image Preview */}
                  <div className="aspect-[16/10] rounded-2xl overflow-hidden bg-stone-100 border border-stone-200 relative flex items-center justify-center shadow-xs">
                    {blogFormData.image ? (
                      <>
                        <img
                          src={blogFormData.image}
                          alt="Story preview"
                          className="w-full h-full object-cover"
                          onError={(e) => { e.target.style.display = 'none'; }}
                        />
                        <span className="absolute bottom-2 right-2 text-[9px] font-bold bg-black/70 text-white px-2 py-0.5 rounded-full backdrop-blur-xs">
                          Live Preview
                        </span>
                      </>
                    ) : (
                      <div className="flex flex-col items-center gap-1 text-stone-400">
                        <ImageIcon className="w-5 h-5 opacity-60" />
                        <span className="text-[10px] font-medium">Cover Preview</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Row 5: Pull Quote & Excerpt */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-stone-700 uppercase tracking-wider block mb-1.5">
                    Editorial Pull Quote
                  </label>
                  <textarea
                    rows={3}
                    value={blogFormData.pullQuote}
                    onChange={(e) => setBlogFormData({ ...blogFormData, pullQuote: e.target.value })}
                    placeholder="e.g. True luxury today is not what you possess, but the absolute stillness you can summon around yourself."
                    className="w-full bg-stone-50 border border-stone-300 rounded-2xl px-4 py-2 text-xs text-stone-900 focus:outline-none focus:border-stone-900 focus:bg-white transition-all font-medium"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-stone-700 uppercase tracking-wider block mb-1.5">
                    Lead Excerpt / Subtitle
                  </label>
                  <textarea
                    rows={3}
                    value={blogFormData.excerpt}
                    onChange={(e) => setBlogFormData({ ...blogFormData, excerpt: e.target.value })}
                    placeholder="e.g. Why the discerning voyager is bypassing crowded capitals in favor of high-altitude solitude and wind-sculpted silence."
                    className="w-full bg-stone-50 border border-stone-300 rounded-2xl px-4 py-2 text-xs text-stone-900 focus:outline-none focus:border-stone-900 focus:bg-white transition-all font-medium"
                  />
                </div>
              </div>

              {/* Row 6: Full Narrative Content */}
              <div className="space-y-3">
                <label className="text-xs font-semibold text-stone-700 uppercase tracking-wider block">
                  Full Story Paragraphs (Separate each paragraph with an empty line / double Enter) *
                </label>
                <textarea
                  ref={blogContentTextareaRef}
                  rows={8}
                  required
                  value={blogFormData.content}
                  onChange={(e) => setBlogFormData({ ...blogFormData, content: e.target.value })}
                  onSelect={captureStorySelection}
                  onMouseUp={captureStorySelection}
                  onKeyUp={captureStorySelection}
                  placeholder={`As high-speed connectivity penetrates the furthest corners of the globe, true silence has emerged as the supreme luxury...\n\nIn the high reaches of Ladakh's Nubra Valley, our guests awake not to sirens or alerts, but to the gentle clinking of prayer wheels...\n\nOur expedition architects work directly with local families to secure access to ancient caravan tracks...`}
                  className="w-full bg-stone-50 border border-stone-300 rounded-2xl p-4 text-xs text-stone-900 focus:outline-none focus:border-stone-900 focus:bg-white transition-all font-medium leading-relaxed"
                />

                {/* Inline keyword linking helper */}
                <div className="rounded-2xl border border-amber-200/80 bg-amber-50/40 p-3 sm:p-4 space-y-3">
                  <div className="flex items-start gap-2">
                    <Link2 className="w-3.5 h-3.5 text-amber-600 mt-0.5 shrink-0" />
                    <div>
                      <p className="text-xs font-semibold text-stone-800">
                        Link a keyword in the story
                      </p>
                      <p className="text-[10px] text-stone-500 mt-0.5 leading-relaxed">
                        Select any word or phrase in the paragraphs above, paste a URL, then click Attach Link.
                        The keyword becomes a clickable link on the public journal page.
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-[1fr_1.4fr_auto] gap-2 items-start">
                    <input
                      type="text"
                      value={storyKeywordLink.keyword}
                      onChange={(e) => setStoryKeywordLink({
                        ...storyKeywordLink,
                        keyword: e.target.value,
                        // Manual edits clear selection anchoring so we match by keyword text
                        selectionStart: null,
                        selectionEnd: null
                      })}
                      placeholder="Keyword (e.g. Diskit Monastery)"
                      className="w-full bg-white border border-stone-300 rounded-xl px-3 py-2 text-xs text-stone-900 focus:outline-none focus:border-stone-900"
                    />
                    <input
                      type="url"
                      value={storyKeywordLink.url}
                      onChange={(e) => setStoryKeywordLink({ ...storyKeywordLink, url: e.target.value })}
                      placeholder="https://example.com/page"
                      className="w-full bg-white border border-stone-300 rounded-xl px-3 py-2 text-xs text-stone-900 focus:outline-none focus:border-stone-900 font-mono"
                    />
                    <button
                      type="button"
                      onClick={handleInsertStoryKeywordLink}
                      className="px-3 py-2 rounded-xl text-[11px] font-bold uppercase tracking-wider bg-stone-900 hover:bg-stone-800 text-white inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <Link2 className="w-3 h-3" />
                      Attach Link
                    </button>
                  </div>
                  <p className="text-[10px] text-stone-400">
                    Tip: you can also type links manually as{' '}
                    <code className="bg-white/80 border border-stone-200 px-1 py-0.5 rounded text-stone-600">
                      [keyword](https://url.com)
                    </code>
                    {' '}inside the paragraphs.
                  </p>
                </div>
              </div>

              {/* Row 7: Signature Highlights */}
              <div>
                <label className="text-xs font-semibold text-stone-700 uppercase tracking-wider block mb-1.5">
                  Signature Highlights / Takeaways (One per line)
                </label>
                <textarea
                  rows={3}
                  value={blogFormData.highlights}
                  onChange={(e) => setBlogFormData({ ...blogFormData, highlights: e.target.value })}
                  placeholder={`Private stargazing sessions with nomadic astronomers.\nAccess to 14th-century monastery archives normally closed to the public.\nHandcrafted heated luxury geodesic domes with panoramic Himalayan views.`}
                  className="w-full bg-stone-50 border border-stone-300 rounded-2xl p-3 text-xs text-stone-900 focus:outline-none focus:border-stone-900 focus:bg-white transition-all font-medium"
                />
              </div>

              {/* Row 8: External / Useful Links */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <label className="text-xs font-semibold text-stone-700 uppercase tracking-wider flex items-center gap-1.5">
                      <ExternalLink className="w-3.5 h-3.5 text-amber-500" />
                      <span>External Links</span>
                    </label>
                    <p className="text-[10px] text-stone-400 mt-0.5">
                      Optional outbound links (guides, bookings, references) shown on the story page.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setBlogFormData({
                      ...blogFormData,
                      externalLinks: [...(blogFormData.externalLinks || []), { label: '', url: '' }]
                    })}
                    className="px-3 py-1.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-stone-100 hover:bg-stone-200 text-stone-800 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    Add Link
                  </button>
                </div>

                {(blogFormData.externalLinks || []).length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-stone-300 bg-stone-50 px-4 py-3 text-[11px] text-stone-500">
                    No external links yet. Click <strong>Add Link</strong> to attach resources for this story.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {(blogFormData.externalLinks || []).map((link, idx) => (
                      <div
                        key={`blog-link-${idx}`}
                        className="grid grid-cols-1 sm:grid-cols-[1fr_1.4fr_auto] gap-2 items-start rounded-2xl border border-stone-200 bg-stone-50/80 p-3"
                      >
                        <input
                          type="text"
                          value={link.label || ''}
                          onChange={(e) => {
                            const next = [...(blogFormData.externalLinks || [])];
                            next[idx] = { ...next[idx], label: e.target.value };
                            setBlogFormData({ ...blogFormData, externalLinks: next });
                          }}
                          placeholder="Link title (e.g. Official Visa Guide)"
                          className="w-full bg-white border border-stone-300 rounded-xl px-3 py-2 text-xs text-stone-900 focus:outline-none focus:border-stone-900"
                        />
                        <input
                          type="url"
                          value={link.url || ''}
                          onChange={(e) => {
                            const next = [...(blogFormData.externalLinks || [])];
                            next[idx] = { ...next[idx], url: e.target.value };
                            setBlogFormData({ ...blogFormData, externalLinks: next });
                          }}
                          placeholder="https://example.com/resource"
                          className="w-full bg-white border border-stone-300 rounded-xl px-3 py-2 text-xs text-stone-900 focus:outline-none focus:border-stone-900 font-mono"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const next = (blogFormData.externalLinks || []).filter((_, i) => i !== idx);
                            setBlogFormData({ ...blogFormData, externalLinks: next });
                          }}
                          className="p-2 rounded-xl text-rose-600 hover:bg-rose-50 border border-transparent hover:border-rose-200 cursor-pointer self-center"
                          title="Remove link"
                          aria-label="Remove link"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="pt-4 border-t border-stone-200 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setIsBlogModalOpen(false)}
                  className="px-5 py-2.5 rounded-full text-xs font-semibold text-stone-600 hover:text-stone-950 transition-colors cursor-pointer"
                >
                  Discard
                </button>

                <button
                  type="submit"
                  className="px-7 py-3 rounded-full text-xs font-bold uppercase tracking-wider bg-stone-950 text-white hover:bg-stone-800 transition-all shadow-lg cursor-pointer hover:scale-[1.02]"
                >
                  {blogModalMode === 'add' ? 'Publish Story to Journal' : 'Save Story Changes'}
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

      {/* ─── PARTNER ADD / EDIT MODAL ───────────────────────────────────────── */}
      {isPartnerModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-2 sm:p-6 animate-in fade-in duration-200">
          <div className="relative w-full max-w-lg bg-white rounded-2xl sm:rounded-[28px] shadow-2xl border border-stone-200/90 overflow-hidden max-h-[94vh] flex flex-col">
            <div className="px-5 sm:px-6 py-4 border-b border-stone-200 flex items-center justify-between bg-stone-50/70">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-700 flex items-center justify-center shrink-0">
                  <Handshake className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-base font-bold text-stone-950 truncate">
                    {partnerModalMode === 'add' ? 'Add Partner' : 'Edit Partner'}
                  </h3>
                  <p className="text-xs text-stone-500">Shown in the homepage left-to-right partners carousel</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsPartnerModalOpen(false)}
                className="p-2 rounded-xl hover:bg-stone-200/70 text-stone-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSavePartner} className="p-5 sm:p-6 overflow-y-auto space-y-4 flex-1">
              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider text-stone-500 mb-1.5 block">Partner Name *</label>
                <input
                  type="text"
                  required
                  value={partnerFormData.name}
                  onChange={(e) => setPartnerFormData({ ...partnerFormData, name: e.target.value })}
                  placeholder="e.g. Taj Hotels"
                  className="w-full bg-white border border-stone-300 rounded-xl px-3.5 py-2.5 text-sm text-stone-900 focus:outline-none focus:border-stone-900 font-medium"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider text-stone-500 mb-1.5 block">Tagline</label>
                <input
                  type="text"
                  value={partnerFormData.tagline}
                  onChange={(e) => setPartnerFormData({ ...partnerFormData, tagline: e.target.value })}
                  placeholder="e.g. Heritage Luxury Stays"
                  className="w-full bg-white border border-stone-300 rounded-xl px-3.5 py-2.5 text-sm text-stone-900 focus:outline-none focus:border-stone-900 font-medium"
                />
              </div>

              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-stone-500 block">
                    Partner Logo
                  </label>
                  <div className="inline-flex items-center p-0.5 rounded-xl bg-stone-100 border border-stone-200 text-xs font-medium">
                    <button
                      type="button"
                      onClick={() => setPartnerLogoInputMode('upload')}
                      className={`px-3 py-1 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                        partnerLogoInputMode === 'upload'
                          ? 'bg-stone-900 text-white shadow-xs font-semibold'
                          : 'text-stone-600 hover:text-stone-900'
                      }`}
                    >
                      <UploadCloud className="w-3.5 h-3.5" />
                      <span>Upload</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPartnerLogoInputMode('url')}
                      className={`px-3 py-1 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                        partnerLogoInputMode === 'url'
                          ? 'bg-stone-900 text-white shadow-xs font-semibold'
                          : 'text-stone-600 hover:text-stone-900'
                      }`}
                    >
                      <Link2 className="w-3.5 h-3.5" />
                      <span>Logo URL</span>
                    </button>
                  </div>
                </div>

                {partnerLogoInputMode === 'upload' ? (
                  <label
                    htmlFor="partner-logo-upload"
                    className={`relative border-2 border-dashed rounded-2xl p-4 flex flex-col items-center justify-center text-center cursor-pointer transition-all duration-200 ${
                      partnerFormData.logo
                        ? 'border-emerald-300 bg-emerald-50/40 hover:bg-emerald-50/70'
                        : 'border-stone-300 hover:border-stone-500 bg-stone-50/70 hover:bg-stone-50'
                    }`}
                  >
                    <input
                      id="partner-logo-upload"
                      type="file"
                      accept="image/*"
                      onChange={handlePartnerLogoFileUpload}
                      className="hidden"
                      disabled={isUploadingPartnerLogo}
                    />
                    {isUploadingPartnerLogo ? (
                      <div className="flex items-center gap-2 py-2">
                        <RefreshCw className="w-5 h-5 text-stone-600 animate-spin" />
                        <span className="text-xs font-semibold text-stone-700">Uploading logo...</span>
                      </div>
                    ) : partnerFormData.logo ? (
                      <div className="flex items-center justify-between w-full px-1 gap-3">
                        <div className="flex items-center gap-3 text-left min-w-0">
                          <div className="w-12 h-12 rounded-xl overflow-hidden bg-white border border-stone-200 shrink-0 flex items-center justify-center p-1.5">
                            <img src={partnerFormData.logo} alt="Logo preview" className="max-w-full max-h-full object-contain" />
                          </div>
                          <div className="min-w-0">
                            <span className="text-xs font-bold text-emerald-800 flex items-center gap-1">
                              <Check className="w-3.5 h-3.5 text-emerald-600" /> Logo attached
                            </span>
                            <span className="text-[10px] text-stone-500">Click to change from device</span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setPartnerFormData((prev) => ({ ...prev, logo: '' }));
                          }}
                          className="p-1.5 rounded-lg bg-white border border-stone-200 text-stone-500 hover:text-rose-600 hover:border-rose-200 cursor-pointer shrink-0"
                          title="Remove logo"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <div className="py-2 space-y-1.5">
                        <UploadCloud className="w-6 h-6 text-stone-400 mx-auto" />
                        <p className="text-xs font-semibold text-stone-700">Upload logo from device</p>
                        <p className="text-[10px] text-stone-500">PNG, JPG, WebP, or SVG</p>
                      </div>
                    )}
                  </label>
                ) : (
                  <div>
                    <input
                      type="url"
                      value={partnerFormData.logo}
                      onChange={(e) => setPartnerFormData({ ...partnerFormData, logo: e.target.value })}
                      placeholder="https://..."
                      className="w-full bg-white border border-stone-300 rounded-xl px-3.5 py-2.5 text-sm text-stone-900 focus:outline-none focus:border-stone-900 font-mono"
                    />
                    {partnerFormData.logo && (
                      <div className="mt-2 flex items-center gap-3">
                        <img
                          src={partnerFormData.logo}
                          alt="Logo preview"
                          className="w-12 h-12 rounded-xl object-contain bg-stone-50 border border-stone-100 p-1.5"
                          onError={(e) => { e.currentTarget.style.opacity = '0.3'; }}
                        />
                        <span className="text-[11px] text-stone-500">Logo preview</span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider text-stone-500 mb-1.5 block">Website URL</label>
                <input
                  type="url"
                  value={partnerFormData.website}
                  onChange={(e) => setPartnerFormData({ ...partnerFormData, website: e.target.value })}
                  placeholder="https://www.partner.com"
                  className="w-full bg-white border border-stone-300 rounded-xl px-3.5 py-2.5 text-sm text-stone-900 focus:outline-none focus:border-stone-900 font-mono"
                />
              </div>

              <label className="flex items-center gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={partnerFormData.active !== false}
                  onChange={(e) => setPartnerFormData({ ...partnerFormData, active: e.target.checked })}
                  className="w-4 h-4 rounded border-stone-300 text-stone-950 focus:ring-stone-900"
                />
                <span className="text-xs font-semibold text-stone-800">Show on homepage carousel</span>
              </label>

              <div className="pt-3 border-t border-stone-200 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setIsPartnerModalOpen(false)}
                  className="px-5 py-2.5 rounded-full text-xs font-semibold text-stone-600 hover:text-stone-950 transition-colors cursor-pointer"
                >
                  Discard
                </button>
                <button
                  type="submit"
                  className="px-7 py-3 rounded-full text-xs font-bold uppercase tracking-wider bg-stone-950 text-white hover:bg-stone-800 transition-all shadow-lg cursor-pointer hover:scale-[1.02]"
                >
                  {partnerModalMode === 'add' ? 'Add Partner' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ─── 3.5. CATEGORY MANAGER MODAL ────────────────────────────────────── */}
      {isCategoryManagerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-xl w-full max-h-[90vh] overflow-hidden flex flex-col shadow-2xl border border-stone-200">
            {/* Header */}
            <div className="px-6 py-5 border-b border-stone-200 flex items-center justify-between bg-stone-50/60">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center">
                  <Tag className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-stone-950 font-serif">Manage Package Categories</h3>
                  <p className="text-xs text-stone-500">Add, rename, reorder, or delete badge categories for all itineraries</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsCategoryManagerOpen(false);
                  setEditingCatIndex(null);
                }}
                className="w-8 h-8 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-500 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Add New Category Bar */}
            <div className="p-6 border-b border-stone-100 bg-white">
              <label className="text-xs font-semibold text-stone-700 uppercase tracking-wider block mb-2">
                Add New Category
              </label>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleAddCategory();
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={newCategoryInput}
                  onChange={(e) => setNewCategoryInput(e.target.value)}
                  placeholder="e.g. Scuba Diving, Winter Escapes, Luxury Rail..."
                  className="flex-1 bg-stone-50 border border-stone-300 rounded-2xl px-4 py-2.5 text-xs text-stone-900 focus:outline-none focus:border-stone-900 focus:bg-white font-medium"
                />
                <button
                  type="submit"
                  disabled={!newCategoryInput.trim()}
                  className="px-5 py-2.5 rounded-2xl text-xs font-bold uppercase tracking-wider bg-stone-950 text-white hover:bg-stone-800 disabled:opacity-50 transition-all flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5 stroke-[3]" />
                  <span>Add Category</span>
                </button>
              </form>
            </div>

            {/* List of Active Categories */}
            <div className="flex-1 overflow-y-auto p-6 space-y-2 max-h-[45vh] scrollbar-thin">
              <div className="flex items-center justify-between text-xs text-stone-500 font-medium mb-3">
                <span>Active Categories ({badgeCategories.length})</span>
                <span className="text-[11px] text-stone-400">Reorder using arrows</span>
              </div>

              {badgeCategories.map((cat, idx) => {
                const isEditing = editingCatIndex === idx;
                return (
                  <div
                    key={`${cat}-${idx}`}
                    className="p-3 rounded-2xl border border-stone-200/90 bg-stone-50/50 hover:bg-white hover:shadow-xs transition-all flex items-center justify-between gap-3"
                  >
                    {isEditing ? (
                      <div className="flex-1 flex items-center gap-2">
                        <input
                          type="text"
                          value={editingCatText}
                          onChange={(e) => setEditingCatText(e.target.value)}
                          className="flex-1 bg-white border border-stone-300 rounded-xl px-3 py-1.5 text-xs text-stone-900 focus:outline-none focus:border-stone-900 font-medium"
                          autoFocus
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveEditCategory(idx)}
                          className="p-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer"
                          title="Save change"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingCatIndex(null)}
                          className="p-1.5 rounded-lg bg-stone-200 text-stone-700 hover:bg-stone-300 cursor-pointer"
                          title="Cancel"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center gap-3">
                          <span className="text-xs font-mono text-stone-400 w-5">{idx + 1}.</span>
                          <span className="text-xs font-bold text-stone-900">{cat}</span>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          {/* Reorder Buttons */}
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleMoveCategory(idx, -1)}
                            className="p-1.5 rounded-lg text-stone-500 hover:text-stone-900 hover:bg-stone-200 disabled:opacity-20 cursor-pointer"
                            title="Move Up"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === badgeCategories.length - 1}
                            onClick={() => handleMoveCategory(idx, 1)}
                            className="p-1.5 rounded-lg text-stone-500 hover:text-stone-900 hover:bg-stone-200 disabled:opacity-20 cursor-pointer"
                            title="Move Down"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>

                          {/* Edit Button */}
                          <button
                            type="button"
                            onClick={() => {
                              setEditingCatIndex(idx);
                              setEditingCatText(cat);
                            }}
                            className="p-1.5 rounded-lg text-stone-500 hover:text-stone-900 hover:bg-stone-200 cursor-pointer"
                            title="Edit Name"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>

                          {/* Delete Button */}
                          <button
                            type="button"
                            onClick={() => handleDeleteCategory(idx)}
                            className="p-1.5 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                            title="Delete Category"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Modal Footer */}
            <div className="p-5 border-t border-stone-200 bg-stone-50/70 flex items-center justify-between">
              <button
                type="button"
                onClick={handleResetCategories}
                className="text-xs text-stone-500 hover:text-rose-600 underline font-medium cursor-pointer"
              >
                Reset to Standard 15 Presets
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsCategoryManagerOpen(false);
                  setEditingCatIndex(null);
                }}
                className="px-6 py-2.5 rounded-full text-xs font-bold uppercase tracking-wider bg-stone-950 text-white hover:bg-stone-800 transition-all cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─── PWA APP INSTALL HISTORY MODAL ───────────────────────────────────── */}
      {showPwaInstallModal && (
        <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center p-0 sm:p-6">
          <button
            type="button"
            aria-label="Close app installs"
            className="absolute inset-0 bg-stone-950/50 backdrop-blur-[2px] cursor-pointer"
            onClick={() => setShowPwaInstallModal(false)}
          />
          <div className="relative w-full sm:max-w-lg max-h-[85vh] rounded-t-3xl sm:rounded-3xl bg-white border border-stone-200 shadow-2xl overflow-hidden flex flex-col animate-in slide-in-from-bottom duration-300">
            <div className="p-5 border-b border-stone-200 flex items-start justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-blue-700 mb-1">
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>Mobile App</span>
                </div>
                <h3 className="font-editorial text-xl font-bold text-stone-950">
                  App Installs ({pwaInstallCount})
                </h3>
                <p className="text-xs text-stone-500 mt-0.5">
                  Newest installs first · date & time for each device
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPwaInstallModal(false)}
                className="p-2 rounded-full hover:bg-stone-100 text-stone-500 hover:text-stone-950 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-2">
              {isLoadingPwaInstalls && pwaInstalls.length === 0 ? (
                <div className="py-10 text-center text-xs text-stone-500">Loading install history...</div>
              ) : pwaInstalls.length === 0 ? (
                <div className="py-10 text-center space-y-2">
                  <Smartphone className="w-8 h-8 text-stone-300 mx-auto" />
                  <p className="text-sm font-semibold text-stone-800">No app installs yet</p>
                  <p className="text-xs text-stone-500 max-w-xs mx-auto">
                    When guests install Zentrevo from the mobile prompt, each install appears here with a timestamp.
                  </p>
                </div>
              ) : (
                pwaInstalls.map((install, idx) => {
                  const when = install.installed_at ? new Date(install.installed_at) : null;
                  const valid = when && !Number.isNaN(when.getTime());
                  const platformLabel = String(install.platform || 'unknown').toUpperCase();
                  return (
                    <div
                      key={install.id || `${install.installed_at}-${idx}`}
                      className="p-3.5 rounded-2xl border border-stone-200 bg-stone-50/70 flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-xs font-bold text-stone-950">
                          <Clock className="w-3.5 h-3.5 text-stone-500 shrink-0" />
                          <span>
                            {valid
                              ? when.toLocaleString(undefined, {
                                  weekday: 'short',
                                  year: 'numeric',
                                  month: 'short',
                                  day: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                  second: '2-digit'
                                })
                              : 'Unknown time'}
                          </span>
                        </div>
                        <p className="text-[11px] text-stone-500 mt-1 truncate">
                          {valid ? when.toISOString() : ''}
                        </p>
                      </div>
                      <span className="shrink-0 text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded-full bg-white border border-stone-200 text-stone-700">
                        {platformLabel}
                      </span>
                    </div>
                  );
                })
              )}
            </div>

            <div className="p-4 border-t border-stone-200 bg-stone-50/80 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={fetchPwaInstalls}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-semibold border border-stone-200 bg-white hover:bg-stone-100 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Refresh
              </button>
              <button
                type="button"
                onClick={() => setShowPwaInstallModal(false)}
                className="px-5 py-2 rounded-full text-xs font-bold uppercase tracking-wider bg-stone-950 text-white hover:bg-stone-800 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─── 4. SEO / VIEW-SOURCE PREVIEW PANEL ──────────────────────────────── */}
      {seoPreview && (
        <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-3 sm:p-6 bg-stone-950/40 backdrop-blur-[2px]">
          <div className="w-full max-w-lg rounded-3xl bg-white shadow-2xl border border-stone-200 overflow-hidden">
            <div className={`px-5 py-4 border-b flex items-start justify-between gap-3 ${
              seoPreview.cloudSaved ? 'bg-emerald-50 border-emerald-100' : 'bg-rose-50 border-rose-100'
            }`}>
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-widest text-stone-500 mb-1">
                  SEO / View Source Check
                </p>
                <h3 className="font-editorial text-lg font-bold text-stone-950 truncate">
                  {seoPreview.title}
                </h3>
                <p className={`text-xs mt-1 font-semibold ${
                  seoPreview.cloudSaved ? 'text-emerald-800' : 'text-rose-800'
                }`}>
                  {seoPreview.cloudSaved
                    ? 'Cloud synced — Google can see this page’s HTML.'
                    : 'Local only — View Source / Google will NOT see this page yet.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSeoPreview(null)}
                className="p-1.5 rounded-full hover:bg-white/80 text-stone-600 cursor-pointer shrink-0"
                aria-label="Close SEO preview"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-stone-500 mb-1.5">Live URL</p>
                <code className="block text-[11px] sm:text-xs font-mono bg-stone-50 border border-stone-200 rounded-xl px-3 py-2.5 text-stone-800 break-all">
                  {seoPreview.url}
                </code>
              </div>

              {!seoPreview.cloudSaved && (
                <div className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-3">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <p className="text-xs text-rose-900 leading-relaxed">
                    This card is only in this browser. Re-save after cloud is healthy, or check Supabase credentials — otherwise production View Source stays on old/default HTML.
                  </p>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <a
                  href={seoPreview.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full text-xs font-bold uppercase tracking-wider bg-stone-950 text-white hover:bg-stone-800 cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Open Live Page
                </a>
                <button
                  type="button"
                  onClick={() => {
                    window.open(seoPreview.url, '_blank', 'noopener,noreferrer');
                    showToast('Page opened — press Ctrl+U (Mac: Cmd+Option+U) to View Source HTML');
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full text-xs font-bold uppercase tracking-wider bg-amber-500 text-stone-950 hover:bg-amber-400 cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  Check View Source
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (navigator.clipboard) {
                      navigator.clipboard.writeText(seoPreview.url);
                      showToast(`Copied ${seoPreview.path}`);
                    }
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full text-xs font-semibold border border-stone-200 bg-white hover:bg-stone-50 text-stone-800 cursor-pointer"
                >
                  <Link2 className="w-3.5 h-3.5" />
                  Copy URL
                </button>
                <a
                  href="https://www.zentrevo.in/sitemap.xml"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full text-xs font-semibold border border-stone-200 bg-white hover:bg-stone-50 text-stone-800 cursor-pointer"
                >
                  <ArrowUpRight className="w-3.5 h-3.5" />
                  Open Sitemap
                </a>
              </div>

              <p className="text-[11px] text-stone-500 leading-relaxed">
                After cloud sync: open View Source and confirm this page’s title / description appear in the HTML. Then use Google Search Console → URL Inspection → Request indexing.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ─── 5. TOAST NOTIFICATION ───────────────────────────────────────────── */}
      {toastMessage && (
        <div className={`fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-50 p-3.5 sm:p-4 px-4 sm:px-5 max-w-[min(28rem,calc(100vw-2rem))] rounded-2xl font-semibold text-xs shadow-2xl flex items-start gap-2.5 animate-in slide-in-from-bottom duration-300 border ${
          toastTone === 'warning'
            ? 'bg-rose-950 text-white border-rose-800'
            : 'bg-stone-950 text-white border-stone-800'
        }`}>
          {toastTone === 'warning'
            ? <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
            : <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />}
          <span className="leading-relaxed">{toastMessage}</span>
        </div>
      )}

    </div>
  );
}
