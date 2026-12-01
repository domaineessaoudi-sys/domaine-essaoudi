import React, { useEffect, useMemo, useState } from 'react';
import { ExternalLink, Grid, MessageCircle, Sparkles, X, ZoomIn } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { GalleryCategory, InstagramPost } from '../types';
import { DEFAULT_INSTAGRAM_URL, getLocalizedField, sanitizeExternalHttpUrl } from '../utils/commerce';
import { InstagramIcon } from '../components/SocialIcons';
import { ResilientImage } from '../components/ResilientImage';

const DEFAULT_GALLERY_POSTS: InstagramPost[] = [
  {
    id: 'ig-farm-1',
    postUrl: DEFAULT_INSTAGRAM_URL,
    imageUrl: '/src/assets/images/hero_moroccan_farm_1795435653916.jpg',
    caption_fr:
      'Lever du soleil sur nos parcelles en Chaouia. Une terre vivante, nourrie au compost naturel et irriguée au goutte-à-goutte.',
    caption_en:
      'Sunrise over our family plots in Chaouia. Living soil nourished with natural compost and precision drip irrigation.',
    caption_ar:
      'شروق الشمس فوق حقولنا بالشاوية. تربة حية مغذاة بالسماد الطبيعي ومروية بالتنقيط.',
    category: 'farm',
  },
  {
    id: 'ig-oil-1',
    postUrl: DEFAULT_INSTAGRAM_URL,
    imageUrl: '/src/assets/images/cat_olive_oil_beldi_1795435654212.jpg',
    caption_fr:
      'Récolte et pressage à froid de nos olives Haouzia (الحوزية) : une huile d’olive Beldi vierge extra au fruité vert intense.',
    caption_en:
      'Hand-picked Moroccan Haouzia olives cold-pressed within 6 hours for our extra-virgin Beldi olive oil.',
    caption_ar:
      'قطف وعصر بارد لزيتون الحوزية المغربي للحصول على زيت زيتون بلدي بكر ممتاز بنكهة أصيلة.',
    category: 'olive-oil',
  },
  {
    id: 'ig-veg-1',
    postUrl: DEFAULT_INSTAGRAM_URL,
    imageUrl: '/src/assets/images/cat_fresh_vegetables_1795435654556.jpg',
    caption_fr:
      'Paniers de légumes bio cueillis à 06h30 du matin avant le départ des livraisons vers Casablanca et Berrechid.',
    caption_en:
      'Organic seasonal vegetables picked at 06:30 AM right before morning dispatch to Casablanca and Berrechid.',
    caption_ar:
      'سلال الخضروات العضوية الطازجة المقطوفة عند الفجر قبل انطلاق التوصيل الصباحي.',
    category: 'vegetables',
  },
  {
    id: 'ig-poultry-1',
    postUrl: DEFAULT_INSTAGRAM_URL,
    imageUrl: '/src/assets/images/cat_poulet_beldi_1795435654032.jpg',
    caption_fr:
      'Nos poulets Beldi en liberté sous l’ombre des oliviers, nourris aux céréales entières et herbes fraîches.',
    caption_en:
      'Free-range Moroccan Beldi chickens roaming beneath our olive trees on natural whole grains.',
    caption_ar:
      'الدجاج البلدي الحر يتربى تحت أشجار الزيتون ويتغذى على الحبوب الكاملة والأعشاب الطبيعية.',
    category: 'poultry',
  },
  {
    id: 'ig-farm-2',
    postUrl: DEFAULT_INSTAGRAM_URL,
    imageUrl: '/src/assets/images/about_farm_harvest_1795435654389.jpg',
    caption_fr:
      'Au cœur des récoltes du Domaine Essaoudi : des paniers préparés à la main dans le respect du terroir marocain.',
    caption_en:
      'Harvest morning at Domaine Essaoudi: every crate packed by hand with care and full farm traceability.',
    caption_ar:
      'في قلب موسم الحصاد بمزرعة السعودي: تحضير يدوي للمحاصيل باحترام تام لتقاليد الفلاحة المغربية.',
    category: 'farm',
  },
  {
    id: 'ig-poultry-2',
    postUrl: DEFAULT_INSTAGRAM_URL,
    imageUrl: '/src/assets/images/cat_oeufs_beldi_1795614759676.jpg',
    caption_fr:
      'Œufs Beldi fermiers ramassés chaque matin dans nos parcours en plein air à Douar Ouled Ziane.',
    caption_en:
      'Fresh free-range Beldi farm eggs gathered every morning in Douar Ouled Ziane.',
    caption_ar:
      'بيض بلدي طازج يُجمع كل صباح من مراعينا الحرة بدوار أولاد زيان.',
    category: 'poultry',
  },
  {
    id: 'ig-veg-2',
    postUrl: DEFAULT_INSTAGRAM_URL,
    imageUrl: '/src/assets/images/veg_tomatoes_1795437842803.jpg',
    caption_fr:
      'Tomates Beldi mûries au soleil de Chaouia, parfumées et cueillies à pleine maturité.',
    caption_en:
      'Sun-ripened Chaouia Beldi tomatoes harvested at peak flavor without cold-storage delays.',
    caption_ar:
      'طماطم بلدية ناضجة تحت شمس الشاوية تُقطف في قمة نضجها وطراوتها.',
    category: 'vegetables',
  },
  {
    id: 'ig-veg-3',
    postUrl: DEFAULT_INSTAGRAM_URL,
    imageUrl: '/src/assets/images/veg_carrots_1795437843180.jpg',
    caption_fr:
      'Carottes fanes croquantes fraîchement tirées de nos sols sablonneux enrichis au compost organique.',
    caption_en:
      'Crisp bunch carrots freshly pulled from our compost-enriched sandy loam beds.',
    caption_ar:
      'جزر طازج مقرمش يُجنى مباشرة من تربتنا العضوية الخصبة.',
    category: 'vegetables',
  },
];

function extractInstagramUsername(url: string): string {
  try {
    const parsed = new URL(url);
    const parts = parsed.pathname.split('/').filter(Boolean);
    if (parts[0] && !['p', 'reel', 'tv', 'stories', 'explore'].includes(parts[0])) {
      return parts[0].replace(/[^a-zA-Z0-9._]/g, '') || 'domaineessaoudi';
    }
  } catch {
    // ignore invalid url
  }
  return 'domaineessaoudi';
}

function getInstagramPostEmbedUrl(postUrl: string): string | null {
  const match = /instagram\.com\/(p|reel|tv)\/([A-Za-z0-9_-]+)/i.exec(postUrl);
  if (!match) return null;
  return `https://www.instagram.com/${match[1]}/${match[2]}/embed/`;
}

export function GalleryPage() {
  const { lang, t, siteContent, navigate } = useApp();
  const [selectedCategory, setSelectedCategory] = useState<'all' | GalleryCategory>('all');
  const [lightboxPost, setLightboxPost] = useState<InstagramPost | null>(null);

  const instagramUrl = sanitizeExternalHttpUrl(
    siteContent?.socialInstagram,
    DEFAULT_INSTAGRAM_URL
  ) || DEFAULT_INSTAGRAM_URL;
  const igUsername = extractInstagramUsername(instagramUrl);
  const whatsappDigits = (siteContent?.whatsapp || '+212 654 53 85 95').replace(/\D/g, '');

  const posts = useMemo(() => {
    const custom = siteContent?.instagramPosts;
    return Array.isArray(custom) && custom.length > 0 ? custom : DEFAULT_GALLERY_POSTS;
  }, [siteContent]);

  const filteredPosts = useMemo(() => {
    if (selectedCategory === 'all') return posts;
    return posts.filter((post) => post.category === selectedCategory);
  }, [posts, selectedCategory]);

  const filterTabs: Array<{ key: 'all' | GalleryCategory; label: string }> = [
    { key: 'all', label: t.gallery.filterAll },
    { key: 'farm', label: t.gallery.filterFarm },
    { key: 'vegetables', label: t.gallery.filterVeg },
    { key: 'olive-oil', label: t.gallery.filterOil },
    { key: 'poultry', label: t.gallery.filterPoultry },
  ];

  useEffect(() => {
    if (!lightboxPost) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxPost(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxPost]);

  const getCaption = (post: InstagramPost) =>
    getLocalizedField(post, 'caption', lang) || post.caption_fr || post.caption_en;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16 space-y-14">
      {/* Header Banner */}
      <section className="bg-gradient-to-br from-[#EBF4EE] via-[#F4F9F5] to-white rounded-3xl border border-[#DCE8DF] p-6 sm:p-10 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="max-w-2xl space-y-3">
            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white border border-[#D4E4D8] text-xs font-bold text-[#1B6B3A]">
              <InstagramIcon className="w-3.5 h-3.5 shrink-0" />
              <span>{t.gallery.kicker}</span>
            </span>
            <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-[#0F2418]">
              {t.gallery.title}
            </h1>
            <p className="text-sm sm:text-base text-[#4A5D52] leading-relaxed">
              {t.gallery.subtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <a
              href={instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-xl bg-gradient-to-r from-[#833AB4] via-[#FD1D1D] to-[#F77737] text-white text-sm font-bold shadow-sm hover:opacity-95 transition-opacity whitespace-nowrap"
            >
              <InstagramIcon className="w-4 h-4 shrink-0" />
              <span>{t.gallery.followBtn}</span>
              <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
            </a>
          </div>
        </div>
      </section>

      {/* Section 1: Official Live Instagram Profile Feed */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0F2418] flex items-center gap-2.5">
              <Sparkles className="w-5 h-5 text-[#1B6B3A] shrink-0" aria-hidden="true" />
              <span>{t.gallery.liveFeedTitle}</span>
            </h2>
            <p className="text-sm text-[#4A5D52] mt-1">{t.gallery.liveFeedSubtitle}</p>
          </div>
          <a
            href={instagramUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1B6B3A] hover:text-[#0E3B22] transition-colors"
          >
            <span>@{igUsername}</span>
            <ExternalLink className="w-4 h-4" aria-hidden="true" />
          </a>
        </div>

        <div className="bg-white rounded-3xl border border-[#DCE8DF] shadow-xs overflow-hidden">
          <div className="border-b border-[#EBF2EC] px-5 py-4 flex flex-wrap items-center justify-between gap-3 bg-[#F8FBF9]">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-[#F77737] via-[#FD1D1D] to-[#833AB4] p-[2px] shrink-0">
                <div className="w-full h-full rounded-full bg-white flex items-center justify-center text-[#0E3B22] font-bold text-xs">
                  DE
                </div>
              </div>
              <div>
                <div className="text-sm font-bold text-[#0F2418]">@{igUsername}</div>
                <div className="text-xs text-[#516358]">Domaine Essaoudi · Chaouia, Maroc</div>
              </div>
            </div>
            <a
              href={instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0E3B22] hover:bg-[#082716] text-white text-xs font-semibold transition-colors"
            >
              <span>{t.gallery.openInstagramProfile}</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          </div>

          <div className="bg-[#FAFDFB] p-2 sm:p-4">
            <iframe
              title={`Instagram @${igUsername}`}
              src={`https://www.instagram.com/${encodeURIComponent(igUsername)}/embed/`}
              className="w-full min-h-[540px] sm:min-h-[620px] rounded-2xl border border-[#E3ECE5] bg-white"
              loading="lazy"
              allowTransparency
            />
          </div>
        </div>
      </section>

      {/* Section 2: Curated Posts & Embed Grid */}
      <section className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0F2418] flex items-center gap-2.5">
              <Grid className="w-5 h-5 text-[#1B6B3A] shrink-0" aria-hidden="true" />
              <span>{t.gallery.postsSectionTitle}</span>
            </h2>
            <p className="text-sm text-[#4A5D52] mt-1">{t.gallery.postsSectionSubtitle}</p>
          </div>

          {/* Category Filter Pills */}
          <div className="flex flex-wrap gap-2">
            {filterTabs.map((tab) => {
              const active = selectedCategory === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setSelectedCategory(tab.key)}
                  className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors ${
                    active
                      ? 'bg-[#0E3B22] text-white shadow-xs'
                      : 'bg-white border border-[#DCE8DF] text-[#4A5D52] hover:bg-[#EDF4EE] hover:text-[#0F2418]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {filteredPosts.length === 0 ? (
          <div className="bg-white rounded-2xl border border-[#DCE8DF] p-12 text-center text-sm text-[#4A5D52]">
            {t.gallery.emptyState}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {filteredPosts.map((post) => {
              const embedUrl = getInstagramPostEmbedUrl(post.postUrl);
              const caption = getCaption(post);
              const hasImage = Boolean(post.imageUrl && post.imageUrl.trim());
              const safePostHref = sanitizeExternalHttpUrl(post.postUrl, instagramUrl) || instagramUrl;

              if (embedUrl && !hasImage) {
                return (
                  <article
                    key={post.id}
                    className="bg-white rounded-2xl border border-[#DCE8DF] overflow-hidden shadow-2xs flex flex-col"
                  >
                    <iframe
                      title={caption || 'Instagram Post'}
                      src={embedUrl}
                      className="w-full min-h-[420px] border-0 bg-white"
                      loading="lazy"
                      allowTransparency
                    />
                    {caption && (
                      <div className="p-3.5 border-t border-[#EBF2EC] text-xs text-[#4A5D52] line-clamp-2">
                        {caption}
                      </div>
                    )}
                  </article>
                );
              }

              return (
                <article
                  key={post.id}
                  className="group bg-white rounded-2xl border border-[#DCE8DF] overflow-hidden shadow-2xs hover:shadow-md hover:border-[#B9D4C0] transition-all flex flex-col"
                >
                  <button
                    type="button"
                    onClick={() => setLightboxPost(post)}
                    className="relative aspect-square w-full overflow-hidden bg-[#EDF4EE] text-start focus-visible:outline-2 focus-visible:outline-[#1B6B3A]"
                  >
                    <ResilientImage
                      src={post.imageUrl || '/src/assets/images/hero_moroccan_farm_1795435653916.jpg'}
                      alt={caption}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#071E11]/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end justify-between p-3.5">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/95 text-[#0F2418] text-[11px] font-bold">
                        <ZoomIn className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>@{igUsername}</span>
                      </span>
                    </div>
                  </button>

                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <p className="text-xs sm:text-sm text-[#4A5D52] leading-relaxed line-clamp-3">
                      {caption}
                    </p>
                    <div className="flex items-center justify-between pt-2 border-t border-[#EFF5F0]">
                      <span className="text-[11px] font-semibold text-[#1B6B3A]">@{igUsername}</span>
                      <a
                        href={safePostHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#0E3B22] hover:text-[#1B6B3A] transition-colors"
                      >
                        <span>{t.gallery.viewOnInstagram}</span>
                        <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      </a>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Bottom CTA Banner */}
      <section className="bg-[#0A2F1C] text-white rounded-3xl border border-[#1E5438] p-7 sm:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
            {t.gallery.ctaTitle}
          </h2>
          <p className="text-sm sm:text-base text-[#B7DEC7] leading-relaxed">
            {t.gallery.ctaBody}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="px-5 py-3 rounded-xl bg-[#F5B731] hover:bg-[#e5a822] text-[#0A2F1C] text-sm font-bold transition-colors"
          >
            {t.common.exploreCatalog}
          </button>
          <a
            href={`https://wa.me/${whatsappDigits}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#113D26] hover:bg-[#175133] border border-[#24593C] text-white text-sm font-semibold transition-colors"
          >
            <MessageCircle className="w-4 h-4 text-[#4BA86B]" aria-hidden="true" />
            <span>WhatsApp</span>
          </a>
        </div>
      </section>

      {/* Lightbox Modal */}
      {lightboxPost && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxPost(null)}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-2xl w-full overflow-hidden shadow-2xl border border-[#DCE8DF]"
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#EBF2EC]">
              <div className="flex items-center gap-2 text-sm font-bold text-[#0F2418]">
                <InstagramIcon className="w-4 h-4 text-[#1B6B3A]" />
                <span>@{igUsername}</span>
              </div>
              <button
                type="button"
                onClick={() => setLightboxPost(null)}
                aria-label={t.common.close}
                className="w-8 h-8 rounded-full flex items-center justify-center text-[#4A5D52] hover:bg-[#EDF4EE] hover:text-[#0F2418] transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-[#0A2F1C] max-h-[65vh] overflow-hidden flex items-center justify-center">
              <ResilientImage
                src={lightboxPost.imageUrl || '/src/assets/images/hero_moroccan_farm_1795435653916.jpg'}
                alt={getCaption(lightboxPost)}
                className="max-h-[65vh] w-auto object-contain"
              />
            </div>

            <div className="p-5 space-y-4">
              <p className="text-sm text-[#0F2418] leading-relaxed">{getCaption(lightboxPost)}</p>
              <div className="flex justify-end">
                <a
                  href={sanitizeExternalHttpUrl(lightboxPost.postUrl, instagramUrl) || instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0E3B22] hover:bg-[#082716] text-white text-xs font-semibold transition-colors"
                >
                  <InstagramIcon className="w-3.5 h-3.5" />
                  <span>{t.gallery.viewOnInstagram}</span>
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
