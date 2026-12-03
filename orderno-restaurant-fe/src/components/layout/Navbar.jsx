import React, { useState } from 'react';
import { NavLink, Link, useLocation } from 'react-router-dom';
import {
  UtensilsCrossed,
  CalendarCheck,
  ShoppingBag,
  Sparkles,
  PhoneCall,
  MapPin,
  Menu,
  X,
  CheckCircle2,
  Headphones,
  Search,
} from 'lucide-react';
import { useRestaurant } from '../../context';
import { formatVND } from '../../utils';

export default function Navbar() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { cartCount, cartTotal, latestBooking, restaurantInfo } = useRestaurant();
  const location = useLocation();
  const phoneClean = (restaurantInfo?.restaurant_hotline ?? '').replace(/\s+/g, '');

  const navItems = [
    {
      path: '/',
      label: 'Historia i Przestrzenie',
      shortLabel: 'O nas',
      icon: Sparkles,
    },
    {
      path: '/thuc-don',
      label: 'Menu i Zamówienia',
      shortLabel: 'Menu',
      icon: UtensilsCrossed,
    },
    {
      path: '/dat-ban',
      label: 'Rezerwacje i VIP',
      shortLabel: 'Rezerwacja',
      icon: CalendarCheck,
      badge: latestBooking ? 'Zarezerwowano' : null,
    },
    {
      path: '/tra-cuu',
      label: 'Sprawdź rezerwację',
      shortLabel: 'Status',
      icon: Search,
    },
    {
      path: '/contact',
      label: 'Kontakt i Concierge',
      shortLabel: 'Kontakt',
      icon: Headphones,
    },
    {
      path: '/gio-hang',
      label: 'Koszyk',
      shortLabel: 'Koszyk',
      icon: ShoppingBag,
      count: cartCount,
    },
  ];

  return (
    <header className="sticky top-0 z-50 border-b border-[#d4af37]/20 bg-[#0c0a09]/95 backdrop-blur-md transform-gpu">
      {/* Top Bar */}
      <div className="hidden border-b border-white/5 bg-[#14110e] py-1.5 text-xs text-stone-300 lg:block">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6">
          <div className="flex items-center gap-6">
            <span className="flex items-center gap-1.5 text-[#d4af37] max-w-[220px] xl:max-w-md truncate">
              <MapPin className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{restaurantInfo?.restaurant_address}</span>
            </span>
            <span className="text-stone-400">|</span>
            <span>
              Godziny otwarcia: <strong className="text-stone-200">{restaurantInfo?.opening_hours}</strong>
            </span>
          </div>
          <div className="flex items-center gap-5">
            <Link
              to="/tra-cuu"
              className="flex items-center gap-1.5 font-medium text-stone-300 hover:text-[#d4af37] transition"
            >
              <Search className="h-3.5 w-3.5 text-[#d4af37]" />
              <span>Sprawdź rezerwację</span>
            </Link>
            {latestBooking && (
              <Link
                to="/tra-cuu"
                className="flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-emerald-300 ring-1 ring-emerald-500/30 transition hover:bg-emerald-500/25"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>
                  Zarezerwowano: <strong>#{latestBooking.code}</strong> ({latestBooking.time})
                </span>
              </Link>
            )}
            <a
              href={`tel:${phoneClean}`}
              className="flex items-center gap-1.5 font-medium text-[#d4af37] hover:underline"
            >
              <PhoneCall className="h-3.5 w-3.5" />
              Infolinia: {restaurantInfo?.restaurant_hotline}
            </a>
          </div>
        </div>
      </div>

      {/* Main Navigation */}
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
        {/* Brand Logo */}
        <Link
          to="/"
          onClick={() => setMobileMenuOpen(false)}
          className="group flex shrink-0 items-center gap-2.5 sm:gap-3 text-left focus:outline-none"
        >
          <div className="flex h-10 w-10 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-xl border border-[#d4af37]/50 bg-gradient-to-br from-[#261f16] to-[#120f0b] shadow-lg shadow-[#d4af37]/10 transition group-hover:border-[#d4af37]">
            <span className="font-serif-luxury text-xl sm:text-2xl font-bold tracking-wider text-[#d4af37]">
              O
            </span>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-serif-luxury text-xl font-bold tracking-widest text-white sm:text-2xl whitespace-nowrap">
                ORDENO
              </span>
              <span className="whitespace-nowrap rounded bg-[#d4af37]/15 px-1.5 py-0.5 text-[10px] font-semibold tracking-widest text-[#d4af37] uppercase ring-1 ring-[#d4af37]/30">
                Fine Dining
              </span>
            </div>
            <p className="hidden whitespace-nowrap text-[10px] tracking-wider text-stone-400 sm:block lg:hidden 2xl:block">
              ORIENTALNA HARMONIA • FUZJA JAPOŃSKO-WIETNAMSKA
            </p>
          </div>
        </Link>

        {/* Desktop Nav Pills */}
        <nav className="hidden items-center gap-1 xl:gap-1.5 lg:flex">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path === '/'}
                title={item.label}
                className={({ isActive }) =>
                  `relative flex items-center gap-1.5 xl:gap-2 whitespace-nowrap rounded-full px-3 xl:px-3.5 py-2 text-xs xl:text-sm font-medium transition-all duration-200 ${
                    isActive
                      ? 'bg-gradient-to-r from-[#d4af37] to-[#b8860b] font-semibold text-[#0c0a09] shadow-lg shadow-[#d4af37]/25'
                      : 'text-stone-300 hover:bg-white/5 hover:text-white'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        isActive ? 'text-[#0c0a09]' : 'text-[#d4af37]'
                      }`}
                    />
                    <span>{item.shortLabel}</span>

                    {item.badge && (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          isActive
                            ? 'bg-[#0c0a09]/20 text-[#0c0a09]'
                            : 'bg-emerald-500/20 text-emerald-300'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}

                    {item.count > 0 && (
                      <span
                        className={`flex h-5 min-w-[20px] items-center justify-center rounded-full px-1.5 text-xs font-bold ${
                          isActive
                            ? 'bg-[#0c0a09] text-[#d4af37]'
                            : 'bg-[#d4af37] text-[#0c0a09]'
                        }`}
                      >
                        {item.count}
                      </span>
                    )}
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Quick Cart & Booking Summary on Desktop/Tablet */}
        <div className="flex shrink-0 items-center gap-2.5">
          <Link
            to="/gio-hang"
            className="flex items-center gap-2.5 rounded-full border border-[#d4af37]/40 bg-[#1a1612] px-3.5 py-2 text-xs font-medium text-stone-200 transition hover:border-[#d4af37] hover:bg-[#241e18]"
          >
            <div className="relative">
              <ShoppingBag className="h-4 w-4 text-[#d4af37]" />
              {cartCount > 0 && (
                <span className="absolute -top-2 -right-2 flex h-4 w-4 items-center justify-center rounded-full bg-[#e11d48] text-[10px] font-bold text-white">
                  {cartCount}
                </span>
              )}
            </div>
            <div className="hidden text-left sm:block">
              <div className="text-[10px] text-stone-400">Koszyk</div>
              <div className="font-semibold text-[#d4af37]">
                {cartCount > 0 ? formatVND(cartTotal) : '0 PLN'}
              </div>
            </div>
          </Link>

          <Link
            to="/dat-ban"
            className="hidden rounded-full bg-white/10 px-4 py-2.5 text-xs font-semibold text-white ring-1 ring-white/15 transition hover:bg-[#d4af37] hover:text-[#0c0a09] sm:inline-flex lg:hidden"
          >
            Zarezerwuj stolik
          </Link>

          {/* Mobile Hamburger */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-stone-200 lg:hidden"
            aria-label="Przełącz nawigację"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Quick Tabs */}
      <div className="flex border-t border-white/10 bg-[#120f0c] lg:hidden">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = location.pathname === item.path;
          return (
            <Link
              key={item.path}
              to={item.path}
              onClick={() => setMobileMenuOpen(false)}
              className={`relative flex min-w-0 flex-1 flex-col items-center justify-center gap-1 px-0.5 py-2 text-[11px] font-medium transition ${
                isActive
                  ? 'bg-[#d4af37]/10 text-[#d4af37]'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              <div className="relative">
                <Icon className="h-4 w-4" />
                {item.count > 0 && (
                  <span className="absolute -top-1.5 -right-2.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#d4af37] px-1 text-[10px] font-bold text-[#0c0a09]">
                    {item.count}
                  </span>
                )}
              </div>
              <span className="max-w-full truncate text-[10px] sm:text-[11px]">{item.shortLabel}</span>
              {isActive && (
                <div className="absolute bottom-0 h-0.5 w-10 rounded-full bg-[#d4af37]" />
              )}
            </Link>
          );
        })}
      </div>

      {/* Mobile Dropdown Drawer */}
      {mobileMenuOpen && (
        <div className="overflow-hidden border-t border-white/10 bg-[#14110e] lg:hidden">
          <div className="space-y-2 px-4 py-4">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = location.pathname === item.path;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex w-full items-center justify-between rounded-xl px-4 py-3 text-sm font-medium ${
                    isActive
                      ? 'bg-[#d4af37] font-semibold text-[#0c0a09]'
                      : 'text-stone-200 hover:bg-white/5'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </span>
                  {item.count > 0 && (
                    <span className="rounded-full bg-[#0c0a09] px-2.5 py-0.5 text-xs font-bold text-[#d4af37]">
                      {item.count} poz.
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </header>
  );
}

