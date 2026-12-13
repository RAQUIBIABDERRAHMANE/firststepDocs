"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  LayoutDashboard,
  Building2,
  Users,
  FolderArchive,
  FileSpreadsheet,
  CreditCard,
  ReceiptText,
  History,
  CalendarClock,
  FileText,
  Settings,
  Search,
  Bell,
  Menu,
  LogOut,
  CheckCheck,
  ChevronRight,
  User as UserIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { getDictionary, getDirection, AppLanguage } from "@/lib/i18n/dictionaries";
import { openIslandSearch } from "@/lib/island";

interface AppShellProps {
  children: React.ReactNode;
  user: {
    id: string;
    name?: string | null;
    email?: string | null;
    language?: string;
    role?: string;
  };
  company: {
    id: string;
    name: string;
    status?: string | null;
  };
}

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: string;
  readAt: string | null;
  createdAt: string;
}

const NAV_ITEMS = [
  { key: "dashboard", href: "/dashboard", icon: LayoutDashboard },
  { key: "company", href: "/company", icon: Building2 },
  { key: "clients", href: "/clients", icon: Users },
  { key: "documents", href: "/documents", icon: FolderArchive },
  { key: "declarations", href: "/declarations", icon: FileSpreadsheet },
  { key: "payments", href: "/payments", icon: CreditCard },
  { key: "invoices", href: "/invoices", icon: ReceiptText },
  { key: "administration", href: "/administration", icon: History },
  { key: "reminders", href: "/reminders", icon: CalendarClock },
  { key: "reports", href: "/reports", icon: FileText },
  { key: "settings", href: "/settings", icon: Settings },
] as const;

export function AppShell({ children, user, company }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const lang = (user.language as AppLanguage) || "fr";
  const dict = getDictionary(lang);
  const dir = getDirection(lang);

  const [mobileOpen, setMobileOpen] = useState(false);

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        openIslandSearch();
      }
    };
    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, []);

  useEffect(() => {
    fetch("/api/notifications")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) {
          setNotifications(data.notifications ?? []);
          setUnreadCount(data.unreadCount ?? 0);
        }
      })
      .catch(() => {});
  }, [pathname]);

  async function markAllRead() {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    setNotifications((prev) =>
      prev.map((n) => ({ ...n, readAt: new Date().toISOString() }))
    );
    setUnreadCount(0);
  }

  const currentNav = NAV_ITEMS.find(
    (item) => pathname === item.href || pathname.startsWith(`${item.href}/`)
  );
  const currentTitle = currentNav ? dict.nav[currentNav.key] : "Company Hub";

  const initials = (user.name || user.email || "CH")
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const SidebarContent = (
    <div className="flex h-full flex-col bg-white border-r border-[#E2E8F0]">
      <div className="flex h-16 items-center gap-3 border-b border-[#E2E8F0] px-5">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-md bg-white">
          <Image
            src="/brand/logo.png"
            alt="First Step"
            width={40}
            height={40}
            className="h-10 w-10 object-contain"
          />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-[#0F172A]">
            First Step
          </p>
          <p className="truncate text-xs text-[#64748B]">{company.name}</p>
        </div>
      </div>

      <nav className="flex-1 space-y-1 px-3 py-4 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active =
            pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={cn(
                "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                active
                  ? "bg-[#0066FF]/10 text-[#0066FF]"
                  : "text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
              )}
            >
              <Icon
                className={cn(
                  "h-4 w-4 shrink-0",
                  active ? "text-[#0066FF]" : "text-[#64748B]"
                )}
              />
              <span className="truncate">{dict.nav[item.key]}</span>
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-[#E2E8F0] p-3">
        <div className="flex items-center gap-2.5 rounded-md px-2 py-1.5">
          <Avatar className="h-8 w-8 border border-[#E2E8F0]">
            <AvatarFallback className="bg-[#0066FF]/10 text-xs font-semibold text-[#0066FF]">
              {initials}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-medium text-[#0F172A]">
              {user.name || "Utilisateur"}
            </p>
            <p className="truncate text-[11px] text-[#64748B]">{user.email}</p>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div dir={dir} className="min-h-screen flex bg-[#F8FAFC] text-[#0F172A]">
      {/* Desktop persistent left sidebar */}
      <aside className="hidden lg:block lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen">
        {SidebarContent}
      </aside>

      {/* Main area */}
      <div className="flex flex-1 flex-col min-w-0">
        {/* Top navigation bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-[#E2E8F0] bg-white px-4 lg:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger
                render={
                  <Button
                    variant="ghost"
                    size="icon"
                    className="lg:hidden text-[#0F172A]"
                    aria-label="Ouvrir le menu"
                  />
                }
              >
                <Menu className="h-5 w-5" />
              </SheetTrigger>
              <SheetContent side="left" className="w-64 p-0">
                <SheetHeader className="sr-only">
                  <SheetTitle>Navigation</SheetTitle>
                </SheetHeader>
                {SidebarContent}
              </SheetContent>
            </Sheet>

            {/* Breadcrumb */}
            <div className="hidden sm:flex items-center gap-1.5 text-sm">
              <Link
                href="/dashboard"
                className="text-[#64748B] hover:text-[#0F172A] transition-colors"
              >
                {company.name}
              </Link>
              <ChevronRight className="h-3.5 w-3.5 text-[#64748B]" />
              <span className="font-medium text-[#0F172A]">{currentTitle}</span>
            </div>
            <span className="sm:hidden font-semibold text-sm text-[#0F172A] truncate">
              {currentTitle}
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {/* Global Search: opens the island's search face */}
            <Button
              variant="outline"
              size="icon"
              onClick={openIslandSearch}
              className="h-9 w-9 border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
              aria-label="Rechercher"
              title="Rechercher (⌘K)"
            >
              <Search className="h-4 w-4" />
            </Button>

            {/* Notifications */}
            <Popover>
              <PopoverTrigger
                render={
                  <Button
                    variant="ghost"
                    size="icon"
                    className="relative h-9 w-9 text-[#64748B] hover:text-[#0F172A]"
                    aria-label="Notifications"
                  />
                }
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute right-1.5 top-1.5 flex h-2 w-2 rounded-full bg-[#EF4444]" />
                )}
              </PopoverTrigger>
              <PopoverContent align="end" className="w-80 p-0 bg-white border-[#E2E8F0]">
                <div className="flex items-center justify-between border-b border-[#E2E8F0] px-4 py-2.5">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-[#0F172A]">
                      Notifications
                    </span>
                    {unreadCount > 0 && (
                      <Badge variant="secondary" className="text-xs">
                        {unreadCount}
                      </Badge>
                    )}
                  </div>
                  {unreadCount > 0 && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2 text-xs text-[#0066FF]"
                      onClick={markAllRead}
                    >
                      <CheckCheck className="mr-1 h-3.5 w-3.5" />
                      Tout lire
                    </Button>
                  )}
                </div>
                <div className="max-h-72 overflow-y-auto divide-y divide-[#E2E8F0]">
                  {notifications.length === 0 ? (
                    <p className="p-4 text-center text-xs text-[#64748B]">
                      Aucune notification pour le moment.
                    </p>
                  ) : (
                    notifications.map((n) => (
                      <div
                        key={n.id}
                        className={cn(
                          "px-4 py-2.5 text-xs space-y-0.5",
                          !n.readAt ? "bg-[#0066FF]/5" : "bg-white"
                        )}
                      >
                        <p className="font-medium text-[#0F172A]">{n.title}</p>
                        <p className="text-[#64748B] line-clamp-2">{n.message}</p>
                      </div>
                    ))
                  )}
                </div>
              </PopoverContent>
            </Popover>

            {/* User account menu */}
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button
                    variant="ghost"
                    className="h-9 gap-2 px-2 text-[#0F172A]"
                  />
                }
              >
                <Avatar className="h-7 w-7 border border-[#E2E8F0]">
                  <AvatarFallback className="bg-[#0066FF]/10 text-[11px] font-semibold text-[#0066FF]">
                    {initials}
                  </AvatarFallback>
                </Avatar>
                <span className="hidden md:inline text-xs font-medium">
                  {user.name || "Compte"}
                </span>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52 bg-white border-[#E2E8F0]">
                <DropdownMenuGroup>
                  <DropdownMenuLabel className="text-xs font-normal text-[#64748B]">
                    {user.email}
                  </DropdownMenuLabel>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => router.push("/settings")}>
                  <UserIcon className="mr-2 h-4 w-4" />
                  {dict.nav.settings}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  className="text-[#EF4444]"
                  onClick={() => signOut({ callbackUrl: "/login" })}
                >
                  <LogOut className="mr-2 h-4 w-4" />
                  {dict.common.signOut}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        {/* Main content */}
        <main className="flex-1 p-4 lg:p-6 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>

    </div>
  );
}
