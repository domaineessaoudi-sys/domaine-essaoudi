import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ExternalLink, MessageCircle, Sparkles } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { InstagramPost } from '../types';
import { DEFAULT_INSTAGRAM_URL, getLocalizedField, sanitizeExternalHttpUrl } from '../utils/commerce';
import { InstagramIcon } from '../components/SocialIcons';
import { ResilientImage } from '../components/ResilientImage';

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
  const match = /instagram\.com\/(?:[^/]+\/)?(p|reel|tv)\/([A-Za-z0-9_-]+)/i.exec(postUrl);
  if (!match) return null;
  const origin = typeof window !== 'undefined' ? encodeURIComponent(window.location.origin) : '';
  return `https://www.instagram.com/${match[1]}/${match[2]}/embed/captioned/?cr=1&v=14&rd=${origin}`;
}

function getInstagramProfileEmbedUrl(username: string): string {
  const origin = typeof window !== 'undefined' ? encodeURIComponent(window.location.origin) : '';
  return `https://www.instagram.com/${encodeURIComponent(username)}/embed/?cr=1&v=14&rd=${origin}`;
}

interface InstagramEmbedFrameProps {
  src: string;
  title: string;
  defaultHeight?: number;
  className?: string;
}

/**
 * Renders an official Instagram embed iframe that listens for Instagram's
 * MEASURE postMessage events so it expands cleanly with zero inner scrollbars.
 */
function InstagramEmbedFrame({
  src,
  title,
  defaultHeight = 680,
  className = '',
}: InstagramEmbedFrameProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState<number>(defaultHeight);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (!/^https?:\/\/([\w-]+\.)*(instagram\.com|instagr\.am)$/i.test(event.origin)) {
        return;
      }
      if (!iframeRef.current || event.source !== iframeRef.current.contentWindow) {
        return;
      }
      let payload: { type?: string; details?: { height?: number } } | null = null;
      if (typeof event.data === 'string') {
        try {
          payload = JSON.parse(event.data);
        } catch {
          return;
        }
      } else if (typeof event.data === 'object' && event.data !== null) {
        payload = event.data as { type?: string; details?: { height?: number } };
      }

      if (
        payload &&
        (payload.type === 'MEASURE' || payload.type === 'MOUNTED') &&
        typeof payload.details?.height === 'number' &&
        payload.details.height > 120
      ) {
        setHeight(Math.ceil(payload.details.height) + 8);
        setLoaded(true);
      }
    };

    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  return (
    <div className={`relative w-full overflow-hidden ${className}`}>
      {!loaded && (
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-[#F4F9F5] to-white animate-pulse pointer-events-none"
        />
      )}
      <iframe
        ref={iframeRef}
        title={title}
        src={src}
        scrolling="no"
        frameBorder="0"
        allowTransparency
        allowFullScreen
        onLoad={() => setLoaded(true)}
        style={{ height: `${height}px` }}
        className="w-full block border-0 overflow-hidden bg-white transition-[height] duration-300"
      />
    </div>
  );
}

export function GalleryPage() {
  const { lang, t, siteContent, navigate } = useApp();

  const instagramUrl =
    sanitizeExternalHttpUrl(siteContent?.socialInstagram, DEFAULT_INSTAGRAM_URL) ||
    DEFAULT_INSTAGRAM_URL;
  const igUsername = extractInstagramUsername(instagramUrl);
  const whatsappDigits = (siteContent?.whatsapp || '+212 654 53 85 95').replace(/\D/g, '');

  // Show the 10 latest configured Instagram posts (newest first)
  const latestPosts = useMemo<InstagramPost[]>(() => {
    const custom = siteContent?.instagramPosts;
    if (!Array.isArray(custom) || custom.length === 0) return [];
    return custom.slice(-10).reverse();
  }, [siteContent]);

  const getCaption = (post: InstagramPost) =>
    getLocalizedField(post, 'caption', lang) || post.caption_fr || post.caption_en;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14 space-y-12">
      {/* Compact Editorial Header */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#EBF4EE] via-[#F4F9F5] to-white rounded-3xl border border-[#DCE8DF] p-6 sm:p-10 shadow-xs">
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

      {/* Latest Instagram Posts Section — Clean design, zero scrollbars */}
      <section className="space-y-6">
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

        <div className="bg-white rounded-3xl border border-[#DCE8DF] shadow-sm overflow-hidden">
          {/* Instagram Profile Top Bar */}
          <div className="border-b border-[#EBF2EC] px-5 sm:px-7 py-4 flex flex-wrap items-center justify-between gap-4 bg-gradient-to-r from-[#F6FAF7] via-white to-[#F6FAF7]">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-full bg-gradient-to-tr from-[#F77737] via-[#FD1D1D] to-[#833AB4] p-[2.5px] shrink-0 shadow-xs">
                <div className="w-full h-full rounded-full bg-white flex items-center justify-center text-[#0E3B22] font-extrabold text-xs">
                  DE
                </div>
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm sm:text-base font-bold text-[#0F2418]">@{igUsername}</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#EDF5EF] text-[#1B6B3A] border border-[#D4E4D8]">
                    Instagram
                  </span>
                </div>
                <div className="text-xs text-[#516358]">
                  la ferme Essaoudi · Chaouia, Maroc
                </div>
              </div>
            </div>

            <a
              href={instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0E3B22] hover:bg-[#082716] text-white text-xs font-semibold transition-colors shadow-2xs"
            >
              <InstagramIcon className="w-3.5 h-3.5" />
              <span>{t.gallery.openInstagramProfile}</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          </div>

          {/* Curated 10 Latest Instagram Posts (if configured in Backoffice) + Official Live Profile Feed */}
          <div className="p-4 sm:p-6 lg:p-8 bg-[#FAFDFB] space-y-8">
            {latestPosts.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-start">
                {latestPosts.map((post) => {
                  const embedUrl = getInstagramPostEmbedUrl(post.postUrl);
                  const caption = getCaption(post);
                  const safePostHref =
                    sanitizeExternalHttpUrl(post.postUrl, instagramUrl) || instagramUrl;

                  if (embedUrl) {
                    return (
                      <article
                        key={post.id}
                        className="bg-white rounded-2xl border border-[#DCE8DF] overflow-hidden shadow-xs"
                      >
                        <InstagramEmbedFrame
                          src={embedUrl}
                          title={caption || `Instagram @${igUsername}`}
                          defaultHeight={560}
                        />
                      </article>
                    );
                  }

                  return (
                    <article
                      key={post.id}
                      className="group bg-white rounded-2xl border border-[#DCE8DF] overflow-hidden shadow-xs hover:shadow-md hover:border-[#B9D4C0] transition-all flex flex-col"
                    >
                      <a
                        href={safePostHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="aspect-square w-full overflow-hidden bg-[#EDF4EE] block"
                      >
                        <ResilientImage
                          src={post.imageUrl || '/src/assets/images/hero_moroccan_farm_1795435653916.jpg'}
                          alt={caption}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                      </a>
                      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                        {caption && (
                          <p className="text-xs sm:text-sm text-[#4A5D52] leading-relaxed line-clamp-3">
                            {caption}
                          </p>
                        )}
                        <div className="flex items-center justify-between pt-2 border-t border-[#EFF5F0]">
                          <span className="text-[11px] font-semibold text-[#1B6B3A]">
                            @{igUsername}
                          </span>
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

            {/* Official @domaineessaoudi Profile Embed (auto-height, zero scrollbar) */}
            <div className="rounded-2xl border border-[#DCE8DF] bg-white overflow-hidden shadow-2xs">
              <InstagramEmbedFrame
                src={getInstagramProfileEmbedUrl(igUsername)}
                title={`Instagram @${igUsername}`}
                defaultHeight={820}
              />
            </div>
          </div>
        </div>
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
    </div>
  );
}
