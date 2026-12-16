"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { MENU_ITEMS, hasAccess, Role } from "@/lib/permissions";
import { apiFetch } from "@/lib/api";
import { buttonClass, cn, timeAgo } from "@/components/ui";
import {
  LayoutDashboard,
  FolderArchive,
  Globe,
  CheckSquare,
  Bell,
  Users,
  Tag,
  GraduationCap,
  HardDrive,
  User,
  LogOut,
  Menu,
  X,
  ShieldCheck,
  ShieldAlert,
  Activity,
  Loader2,
  ChevronRight,
  BellOff,
} from "lucide-react";

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  LayoutDashboard,
  FolderArchive,
  Globe,
  CheckSquare,
  Bell,
  Users,
  Tag,
  GraduationCap,
  HardDrive,
  User,
};

const NAV_GROUPS: { label: string; match: (href: string) => boolean }[] = [
  { label: "Menu Utama", match: (h) => !h.startsWith("/admin") && h !== "/profil" },
  { label: "Administrasi", match: (h) => h.startsWith("/admin") },
  { label: "Akun", match: (h) => h === "/profil" },
];

function usePageTitle(pathname: string) {
  if (/^\/berkas\/[^/]+/.test(pathname)) return { parent: "File Explorer", parentHref: "/berkas", title: "Detail Berkas" };
  const item = MENU_ITEMS.find((m) => pathname === m.href || pathname.startsWith(m.href + "/"));
  return { parent: null as string | null, parentHref: null as string | null, title: item?.title ?? "SIFITE" };
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, loading, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [notifDropdownOpen, setNotifDropdownOpen] = useState(false);
  const [recentNotifs, setRecentNotifs] = useState<any[]>([]);
  const notifRef = useRef<HTMLDivElement>(null);
  const page = usePageTitle(pathname);

  // Guard routing
  useEffect(() => {
    if (!loading) {
      if (!user) {
        router.push("/login");
      } else if (user.must_change_password) {
        router.push("/ganti-sandi");
      }
    }
  }, [user, loading, router]);

  // Fetch unread notifications
  useEffect(() => {
    if (user && !user.must_change_password) {
      fetchNotifications();
      const interval = setInterval(fetchNotifications, 30000); // Polling every 30s
      return () => clearInterval(interval);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  // Tutup dropdown notifikasi saat klik di luar atau tekan Escape
  useEffect(() => {
    if (!notifDropdownOpen) return;
    const onClick = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setNotifDropdownOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setNotifDropdownOpen(false);
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [notifDropdownOpen]);

  // Tutup sidebar mobile setiap pindah halaman
  useEffect(() => {
    setSidebarOpen(false);
    setNotifDropdownOpen(false);
  }, [pathname]);

  const fetchNotifications = async () => {
    try {
      const resCount = await apiFetch<{ unread: number }>("/notifications/unread-count");
      setUnreadCount(resCount.data?.unread || 0);

      const resList = await apiFetch<any[]>("/notifications?per_page=5");
      setRecentNotifs(resList.data || []);
    } catch {
      // ignore
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <Loader2 className="mx-auto mb-3 h-7 w-7 animate-spin text-primary-600" />
          <p className="text-sm text-slate-500">Memuat sesi pengguna...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  // Check RBAC permission for current route
  const isAuthorized = hasAccess(user.role as Role, pathname);
  const menu = MENU_ITEMS.filter((item) => item.roles.includes(user.role as Role));
  const initials = user.name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

  return (
    <div className="flex min-h-screen">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-150 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          "fixed left-0 top-0 z-50 flex h-screen w-[264px] flex-col bg-primary-950 text-slate-300 transition-transform duration-300 lg:sticky lg:translate-x-0",
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="flex h-16 shrink-0 items-center justify-between px-5">
          <Link href="/dashboard" className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-500 text-white shadow-lg shadow-primary-900/40">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <span className="leading-tight">
              <span className="block text-[15px] font-bold tracking-tight text-white">SIFITE Arsip</span>
              <span className="block text-[10px] font-semibold uppercase tracking-[0.16em] text-primary-300/80">
                FITE · IT Del
              </span>
            </span>
          </Link>
          <button
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white lg:hidden"
            aria-label="Tutup menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
          {NAV_GROUPS.map((group) => {
            const items = menu.filter((m) => group.match(m.href));
            if (items.length === 0) return null;
            return (
              <div key={group.label}>
                <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
                  {group.label}
                </p>
                <div className="space-y-0.5">
                  {items.map((item) => {
                    const active =
                      pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(item.href));
                    const Icon = ICON_MAP[item.iconName] || FolderArchive;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        className={cn(
                          "group relative flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] font-medium transition-colors",
                          active ? "bg-white/10 text-white" : "text-slate-400 hover:bg-white/5 hover:text-slate-100"
                        )}
                      >
                        {active && <span className="absolute inset-y-1.5 -left-3 w-1 rounded-r-full bg-primary-400" />}
                        <Icon
                          className={cn("h-[18px] w-[18px] shrink-0", active ? "text-primary-300" : "text-slate-500 group-hover:text-slate-300")}
                        />
                        <span className="truncate">{item.title}</span>
                        {item.href === "/notifikasi" && unreadCount > 0 && (
                          <span className="ml-auto rounded-full bg-red-500 px-1.5 py-px text-[10px] font-bold text-white">
                            {unreadCount}
                          </span>
                        )}
                      </Link>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        {/* Pengguna & keluar */}
        <div className="shrink-0 space-y-1 border-t border-white/10 p-3">
          <Link
            href="/status"
            className="flex items-center gap-3 rounded-lg px-3 py-2 text-xs font-medium text-slate-400 transition-colors hover:bg-white/5 hover:text-slate-100"
          >
            <Activity className="h-4 w-4 text-emerald-400" />
            <span>Status Sistem</span>
          </Link>
          <div className="flex items-center gap-3 rounded-xl bg-white/5 p-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary-500/20 text-xs font-bold text-primary-200">
              {initials}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-white">{user.name}</p>
              <p className="truncate text-[11px] text-slate-400">
                {user.role_label}
                {user.prodi ? ` · ${user.prodi.code}` : ""}
              </p>
            </div>
            <button
              onClick={() => logout()}
              title="Keluar Akun"
              aria-label="Keluar Akun"
              className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-red-500/15 hover:text-red-300"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Navbar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-slate-200/70 bg-white/85 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-2">
            <button
              onClick={() => setSidebarOpen(true)}
              className="-ml-1 rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Buka menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <nav className="flex min-w-0 items-center gap-1.5 text-sm" aria-label="Breadcrumb">
              {page.parent && page.parentHref ? (
                <>
                  <Link href={page.parentHref} className="hidden truncate text-slate-500 hover:text-slate-800 sm:inline">
                    {page.parent}
                  </Link>
                  <ChevronRight className="hidden h-4 w-4 shrink-0 text-slate-300 sm:inline" />
                </>
              ) : (
                <>
                  <span className="hidden text-slate-400 sm:inline">SIFITE</span>
                  <ChevronRight className="hidden h-4 w-4 shrink-0 text-slate-300 sm:inline" />
                </>
              )}
              <span className="truncate font-semibold text-slate-900">{page.title}</span>
            </nav>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-3">
            {/* Notification Bell Dropdown */}
            <div className="relative" ref={notifRef}>
              <button
                onClick={() => setNotifDropdownOpen(!notifDropdownOpen)}
                className={cn(
                  "relative rounded-xl p-2.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800",
                  notifDropdownOpen && "bg-slate-100 text-slate-800"
                )}
                aria-label="Notifikasi"
              >
                <Bell className="h-5 w-5" />
                {unreadCount > 0 && (
                  <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-bold text-white ring-2 ring-white">
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                )}
              </button>

              {notifDropdownOpen && (
                <div className="absolute right-0 z-50 mt-2 w-[calc(100vw-2rem)] max-w-sm origin-top-right overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl animate-in fade-in zoom-in-95 duration-100">
                  <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                    <span className="text-sm font-semibold text-slate-900">Notifikasi</span>
                    {unreadCount > 0 && (
                      <span className="rounded-full bg-primary-50 px-2 py-0.5 text-[11px] font-semibold text-primary-700">
                        {unreadCount} belum dibaca
                      </span>
                    )}
                  </div>

                  <div className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
                    {recentNotifs.length === 0 ? (
                      <div className="flex flex-col items-center gap-2 px-4 py-8 text-center">
                        <BellOff className="h-6 w-6 text-slate-300" />
                        <p className="text-xs text-slate-400">Tidak ada notifikasi baru</p>
                      </div>
                    ) : (
                      recentNotifs.map((n) => (
                        <Link
                          key={n.id}
                          href="/notifikasi"
                          className="flex gap-3 px-4 py-3 transition-colors hover:bg-slate-50"
                        >
                          <span
                            className={cn(
                              "mt-1.5 h-2 w-2 shrink-0 rounded-full",
                              n.is_read ? "bg-transparent" : "bg-primary-500"
                            )}
                          />
                          <div className="min-w-0">
                            <p className={cn("text-[13px]", n.is_read ? "text-slate-600" : "font-semibold text-slate-900")}>
                              {n.title}
                            </p>
                            <p className="mt-0.5 line-clamp-2 text-xs text-slate-500">{n.message}</p>
                            <span className="mt-1 block text-[11px] text-slate-400">{timeAgo(n.created_at)}</span>
                          </div>
                        </Link>
                      ))
                    )}
                  </div>
                  <Link
                    href="/notifikasi"
                    className="block border-t border-slate-100 bg-slate-50/70 px-4 py-2.5 text-center text-xs font-semibold text-primary-700 hover:bg-slate-100"
                  >
                    Lihat semua notifikasi
                  </Link>
                </div>
              )}
            </div>

            <span className="hidden h-6 w-px bg-slate-200 sm:block" />

            {/* Profile shortcut */}
            <Link
              href="/profil"
              className="flex items-center gap-2.5 rounded-xl p-1 pr-1 transition-colors hover:bg-slate-100 md:pr-3"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-100 text-xs font-bold text-primary-700">
                {initials}
              </span>
              <span className="hidden text-left md:block">
                <span className="block max-w-[160px] truncate text-xs font-semibold leading-tight text-slate-800">
                  {user.name}
                </span>
                <span className="block text-[11px] text-slate-400">{user.role_label}</span>
              </span>
            </Link>
          </div>
        </header>

        {/* Content Body */}
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          {!isAuthorized ? (
            <div className="mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-card">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-red-600">
                <ShieldAlert className="h-7 w-7" />
              </div>
              <h3 className="mb-2 text-lg font-bold text-slate-900">Akses Ditolak</h3>
              <p className="mx-auto mb-6 max-w-md text-sm text-slate-500">
                Peran Anda (<strong className="text-slate-700">{user.role_label}</strong>) tidak memiliki wewenang untuk
                membuka halaman ini.
              </p>
              <Link href="/dashboard" className={buttonClass("primary")}>
                Kembali ke Dashboard
              </Link>
            </div>
          ) : (
            children
          )}
        </main>
      </div>
    </div>
  );
}
