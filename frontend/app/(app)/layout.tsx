"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { MENU_ITEMS, hasAccess, Role } from "@/lib/permissions";
import { apiFetch } from "@/lib/api";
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
  ShieldAlert,
  MoreHorizontal,
  Activity,
} from "lucide-react";
import { timeAgo } from "@/lib/format";

const ICON_MAP: Record<string, React.ReactNode> = {
  LayoutDashboard: <LayoutDashboard className="h-[18px] w-[18px]" />,
  FolderArchive: <FolderArchive className="h-[18px] w-[18px]" />,
  Globe: <Globe className="h-[18px] w-[18px]" />,
  CheckSquare: <CheckSquare className="h-[18px] w-[18px]" />,
  Bell: <Bell className="h-[18px] w-[18px]" />,
  Users: <Users className="h-[18px] w-[18px]" />,
  Tag: <Tag className="h-[18px] w-[18px]" />,
  GraduationCap: <GraduationCap className="h-[18px] w-[18px]" />,
  HardDrive: <HardDrive className="h-[18px] w-[18px]" />,
  User: <User className="h-[18px] w-[18px]" />,
};

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, loading, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [notifDropdownOpen, setNotifDropdownOpen] = useState(false);
  const [recentNotifs, setRecentNotifs] = useState<any[]>([]);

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
  }, [user]);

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
      <div className="flex min-h-screen bg-canvas">
        <div className="hidden w-64 shrink-0 bg-navy lg:block" />
        <div className="flex-1 space-y-6 p-8">
          <div className="skeleton h-6 w-48" />
          <div className="skeleton h-4 w-72" />
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="skeleton h-24 rounded-xl" />
            ))}
          </div>
          <div className="skeleton h-64 rounded-xl" />
        </div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  const isAuthorized = hasAccess(user.role as Role, pathname);
  const initials = user.name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
  const idNumber = user.nim || user.nip;
  const isVerifier = user.role === "baak" || user.role === "super_admin";
  const bottomItems = [
    { href: "/dashboard", iconName: "LayoutDashboard", short: "Beranda" },
    { href: "/berkas", iconName: "FolderArchive", short: "Berkas" },
    { href: "/publik", iconName: "Globe", short: "Publik" },
    isVerifier
      ? { href: "/verifikasi", iconName: "CheckSquare", short: "Verifikasi" }
      : { href: "/notifikasi", iconName: "Bell", short: "Notifikasi" },
  ];

  return (
    <div className="flex min-h-screen bg-canvas">
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 animate-overlay-in bg-navy-950/50 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed left-0 top-0 z-50 flex h-screen w-64 flex-col bg-navy text-slate-300 transition-transform duration-300 ease-smooth lg:sticky ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        <div className="flex h-16 items-center justify-between px-5">
          <Link href="/dashboard" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-white font-heading text-sm font-extrabold text-navy">
              FI
            </span>
            <span className="leading-tight">
              <span className="block font-heading text-[15px] font-bold text-white">SIFITE</span>
              <span className="block text-[12.5px] text-navy-200">Arsip Digital FITE IT Del</span>
            </span>
          </Link>
          <button onClick={() => setSidebarOpen(false)} className="text-navy-200 hover:text-white lg:hidden" aria-label="Tutup menu">
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-4">
          {MENU_ITEMS.filter((item) => item.roles.includes(user.role as Role)).map((item) => {
            const active = pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={`relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-[15px] transition-colors ${
                  active ? "bg-white/10 font-medium text-white" : "text-navy-100/80 hover:bg-white/5 hover:text-white"
                }`}
              >
                {active && <span className="absolute inset-y-1.5 left-0 w-[3px] rounded-r bg-accent-400" />}
                <span className={active ? "text-accent-300" : ""}>{ICON_MAP[item.iconName] || <FolderArchive className="h-[18px] w-[18px]" />}</span>
                <span className="truncate">{item.title}</span>
                {item.href === "/notifikasi" && unreadCount > 0 && (
                  <span className="ml-auto rounded-full bg-accent-500 px-1.5 py-px font-mono text-[12.5px] font-medium text-white">
                    {unreadCount > 99 ? "99+" : unreadCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-white/10 p-3">
          <div className="flex items-center gap-3 rounded-md px-2 py-2">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-navy-600 text-xs font-semibold text-white">
              {initials}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-white">{user.name}</p>
              <p className="truncate text-xs text-navy-200">
                {user.role_label}
                {user.prodi ? ` · ${user.prodi.code}` : ""}
              </p>
            </div>
            <button
              onClick={() => logout()}
              className="rounded-md p-1.5 text-navy-200 transition-colors hover:bg-white/10 hover:text-white"
              title="Keluar"
              aria-label="Keluar"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
          <Link href="/status" className="mt-1 flex items-center gap-2 rounded-md px-2 py-1.5 text-xs text-navy-200 hover:text-white">
            <Activity className="h-3.5 w-3.5 text-emerald-400" /> Status sistem
          </Link>
        </div>
      </aside>

      {/* Main */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-canvas/90 px-4 backdrop-blur sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button onClick={() => setSidebarOpen(true)} className="btn-icon lg:hidden" aria-label="Buka menu">
              <Menu className="h-5 w-5" />
            </button>
            <p className="hidden text-sm text-slate-500 sm:block">
              Fakultas Informatika dan Teknik Elektro
            </p>
          </div>

          <div className="flex items-center gap-2">
            {idNumber && <span className="data-mono hidden rounded bg-slate-100 px-2 py-1 md:inline">{idNumber}</span>}
            <div className="relative">
              <button
                onClick={() => setNotifDropdownOpen(!notifDropdownOpen)}
                className="btn-icon relative h-9 w-9"
                aria-label="Notifikasi"
              >
                <Bell className="h-[18px] w-[18px]" />
                {unreadCount > 0 && (
                  <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-accent-500 ring-2 ring-canvas" />
                )}
              </button>

              {notifDropdownOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setNotifDropdownOpen(false)} aria-hidden />
                  <div className="absolute right-0 z-50 mt-2 w-[min(22rem,calc(100vw-2rem))] animate-pop-in overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
                    <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5">
                      <span className="text-sm font-semibold text-navy">Notifikasi</span>
                      <Link
                        href="/notifikasi"
                        onClick={() => setNotifDropdownOpen(false)}
                        className="text-xs font-medium text-accent-700 hover:underline"
                      >
                        Lihat semua
                      </Link>
                    </div>
                    <div className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
                      {recentNotifs.length === 0 ? (
                        <p className="px-4 py-8 text-center text-sm text-slate-400">Belum ada notifikasi.</p>
                      ) : (
                        recentNotifs.map((n) => (
                          <div key={n.id} className="flex gap-3 px-4 py-3 text-sm">
                            <span className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${n.is_read ? "bg-transparent" : "bg-accent-500"}`} />
                            <div className="min-w-0">
                              <p className={`truncate ${n.is_read ? "text-slate-600" : "font-medium text-slate-900"}`}>{n.title}</p>
                              <p className="mt-0.5 line-clamp-2 text-xs text-slate-500">{n.message}</p>
                              <span className="data-mono mt-1 block text-[12.5px]">{timeAgo(n.created_at)}</span>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
            <Link href="/profil" className="flex h-9 w-9 items-center justify-center rounded-full bg-navy text-xs font-semibold text-white lg:hidden">
              {initials}
            </Link>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 pb-28 pt-5 sm:px-6 lg:px-8 lg:py-8">
          {!isAuthorized ? (
            <div className="mx-auto max-w-md py-16 text-center">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600">
                <ShieldAlert className="h-6 w-6" />
              </div>
              <h1 className="text-xl font-semibold">Akses ditolak</h1>
              <p className="mt-2 text-sm text-slate-500">
                Peran Anda ({user.role_label}) tidak memiliki wewenang membuka halaman ini.
              </p>
              <Link href="/dashboard" className="btn-primary mt-6">
                Kembali ke Dashboard
              </Link>
            </div>
          ) : (
            <div key={pathname} className="animate-fade-in">
              {children}
            </div>
          )}
        </main>

        {/* Navigasi bawah untuk ponsel */}
        <nav
          className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
          aria-label="Navigasi utama"
        >
          <div className="mx-auto grid max-w-md grid-cols-5">
            {bottomItems.map((item) => {
              const active = pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(item.href));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`relative flex flex-col items-center gap-1 py-2.5 text-[11.5px] font-medium transition-colors ${
                    active ? "text-accent-700" : "text-slate-500 active:text-navy"
                  }`}
                >
                  {active && <span className="absolute top-0 h-[3px] w-8 rounded-b bg-accent-600" />}
                  <span className="relative">
                    {ICON_MAP[item.iconName]}
                    {item.href === "/notifikasi" && unreadCount > 0 && (
                      <span className="absolute -right-2 -top-1.5 min-w-[18px] rounded-full bg-accent-600 px-1 text-center font-mono text-[10.5px] leading-[18px] text-white">
                        {unreadCount > 9 ? "9+" : unreadCount}
                      </span>
                    )}
                  </span>
                  {item.short}
                </Link>
              );
            })}
            <button
              onClick={() => setSidebarOpen(true)}
              className="flex flex-col items-center gap-1 py-2.5 text-[11.5px] font-medium text-slate-500 active:text-navy"
            >
              <MoreHorizontal className="h-[18px] w-[18px]" />
              Lainnya
            </button>
          </div>
        </nav>
      </div>
    </div>
  );
}
