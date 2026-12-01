import React, { useState } from 'react';
import {
  Camera,
  Droplets,
  Home,
  Info,
  Leaf,
  Mail,
  Menu,
  ShoppingBag,
  Sprout,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { Language } from '../types';

export function Navbar() {
  const { lang, setLang, t, cart, setIsCartOpen, route, navigate } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  const navItems = [
    { path: '/vegetables', label: t.nav.vegetables, icon: Leaf },
    { path: '/olive-oil', label: t.nav.oliveOil, icon: Droplets },
    { path: '/chickens', label: t.nav.poultry, icon: Sprout },
    { path: '/gallery', label: t.nav.gallery, icon: Camera },
    { path: '/about', label: t.nav.about, icon: Info },
    { path: '/contact', label: t.nav.contact, icon: Mail },
  ];

  const handleNav = (path: string) => {
    setMobileOpen(false);
    navigate(path);
  };

  return (
    <header className="sticky top-0 z-40 bg-white/85 backdrop-blur-md border-b border-[#DCE8DF] shadow-[0_6px_24px_-10px_rgba(14,59,34,0.14)]">
      {/* Subtle Harvest Accent Strip */}
      <div className="h-0.5 w-full bg-gradient-to-r from-[#0E3B22] via-[#1B6B3A] to-[#F5B731]" />

      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-[68px] flex items-center justify-between gap-2 sm:gap-4">
        {/* Zone 1: Brand Lockup */}
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            handleNav('/');
          }}
          className="group inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#1B6B3A] rounded-xl pr-1"
        >
          <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#0E3B22] to-[#1B6B3A] text-white inline-flex items-center justify-center shrink-0 shadow-sm group-hover:scale-105 transition-transform">
            <Sprout className="w-4.5 h-4.5" aria-hidden="true" />
          </span>
          <span className="flex flex-col leading-none">
            <span className="font-display text-base sm:text-lg font-extrabold tracking-tight text-[#0F2418]">
              {lang === 'ar' ? 'مزرعة السعودي' : 'Domaine Essaoudi'}
            </span>
            <span className="hidden sm:inline-block text-[10px] font-semibold uppercase tracking-widest text-[#1B6B3A]/80 mt-0.5">
              {lang === 'ar' ? 'الشاوية · طبيعي' : 'Chaouia · Bio'}
            </span>
          </span>
        </a>

        {/* Zone 2: Modern Pill-Capsule Navigation */}
        <nav
          aria-label="Primary navigation"
          className="hidden lg:flex items-center gap-1 bg-[#F1F6F2] p-1 rounded-full border border-[#DCE8DF] shadow-inner"
        >
          {navItems.map((item) => {
            const active = route === item.path;
            const Icon = item.icon;
            return (
              <a
                key={item.path}
                href={item.path}
                onClick={(e) => {
                  e.preventDefault();
                  handleNav(item.path);
                }}
                className={`inline-flex items-center gap-1.5 px-3 xl:px-3.5 py-1.5 rounded-full text-[13px] font-semibold whitespace-nowrap shrink-0 transition-all ${
                  active
                    ? 'bg-[#0E3B22] text-white shadow-xs'
                    : 'text-[#3B5244] hover:text-[#0E3B22] hover:bg-white/90'
                }`}
              >
                <Icon
                  className={`w-3.5 h-3.5 shrink-0 ${
                    active ? 'text-[#F5B731]' : 'text-[#1B6B3A]/70'
                  }`}
                  aria-hidden="true"
                />
                <span>{item.label}</span>
              </a>
            );
          })}
        </nav>

        {/* Zone 3: Language Switcher Pill + Cart Pill */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          <div
            role="group"
            aria-label="Language switcher"
            className="flex items-center bg-[#F1F6F2] rounded-full p-1 border border-[#DCE8DF]"
          >
            {(['fr', 'en', 'ar'] as Language[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLang(code)}
                className={`px-2 sm:px-2.5 py-1 text-[11px] font-bold rounded-full transition-all whitespace-nowrap shrink-0 min-h-[28px] ${
                  lang === code
                    ? 'bg-[#0E3B22] text-white shadow-2xs'
                    : 'text-[#4A5D52] hover:text-[#0F2418]'
                }`}
              >
                {code.toUpperCase()}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setIsCartOpen(true)}
            aria-label={`${t.nav.cart} (${cartCount})`}
            className="inline-flex items-center gap-2 px-3 sm:px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-gradient-to-r from-[#0E3B22] to-[#1B6B3A] hover:from-[#082716] hover:to-[#14532C] rounded-full transition-all whitespace-nowrap shrink-0 min-h-[38px] shadow-sm hover:shadow"
          >
            <ShoppingBag className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">{t.nav.cart}</span>
            <span
              className={`tabular-nums text-[11px] font-extrabold px-1.5 py-0.5 rounded-full leading-none ${
                cartCount > 0
                  ? 'bg-[#F5B731] text-[#0A2F1C]'
                  : 'bg-white/15 text-white'
              }`}
            >
              {cartCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? t.common.close : 'Menu'}
            aria-expanded={mobileOpen}
            className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-full border border-[#DCE8DF] bg-[#F1F6F2] text-[#0F2418] hover:bg-[#E4EFE7] shrink-0 transition-colors"
          >
            {mobileOpen ? <X className="w-4.5 h-4.5" /> : <Menu className="w-4.5 h-4.5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-[#DCE8DF] bg-white/95 backdrop-blur-md px-4 py-4 space-y-1.5 shadow-lg">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              handleNav('/');
            }}
            className={`flex items-center gap-3 px-4 py-2.5 rounded-2xl text-sm font-semibold transition-colors ${
              route === '/'
                ? 'bg-[#0E3B22] text-white shadow-xs'
                : 'text-[#0F2418] hover:bg-[#F1F6F2]'
            }`}
          >
            <Home
              className={`w-4 h-4 shrink-0 ${route === '/' ? 'text-[#F5B731]' : 'text-[#1B6B3A]'}`}
              aria-hidden="true"
            />
            <span>{t.nav.home}</span>
          </a>

          {navItems.map((item) => {
            const active = route === item.path;
            const Icon = item.icon;
            return (
              <a
                key={item.path}
                href={item.path}
                onClick={(e) => {
                  e.preventDefault();
                  handleNav(item.path);
                }}
                className={`flex items-center gap-3 px-4 py-2.5 rounded-2xl text-sm font-semibold transition-colors ${
                  active
                    ? 'bg-[#0E3B22] text-white shadow-xs'
                    : 'text-[#0F2418] hover:bg-[#F1F6F2]'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${active ? 'text-[#F5B731]' : 'text-[#1B6B3A]'}`}
                  aria-hidden="true"
                />
                <span>{item.label}</span>
              </a>
            );
          })}

          <div className="pt-2 mt-2 border-t border-[#EBF2EC]">
            <a
              href="/admin"
              onClick={(e) => {
                e.preventDefault();
                handleNav('/admin');
              }}
              className={`block px-4 py-2 rounded-xl text-xs font-semibold ${
                route === '/admin' ? 'bg-[#EDF5EF] text-[#1B6B3A]' : 'text-[#516358] hover:text-[#0F2418]'
              }`}
            >
              {t.nav.admin}
            </a>
          </div>
        </div>
      )}
    </header>
  );
}
