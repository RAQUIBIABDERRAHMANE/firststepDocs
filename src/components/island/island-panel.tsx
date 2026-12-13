"use client";

import React, { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  AlertTriangle,
  Bell,
  CheckCheck,
  CheckCircle2,
  Info,
  TriangleAlert,
} from "lucide-react";

import { Badge } from "@/components/reui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { formatDate } from "@/lib/utils/format";
import { entityRoute } from "@/lib/notifications/routes";
import {
  closeIslandPanel,
  deadlineLabel,
  getIslandPanelSnapshot,
  openIslandPanel,
  setIdleMeta,
  subscribeIslandPanel,
  type IslandIdleReminder,
} from "@/lib/island";

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: string;
  entityType: string | null;
  entityId: string | null;
  readAt: string | null;
  createdAt: string;
}

function notificationIcon(type: string) {
  switch (type) {
    case "WARNING":
      return <TriangleAlert className="h-4 w-4 text-[#F59E0B]" />;
    case "ERROR":
      return <AlertTriangle className="h-4 w-4 text-[#EF4444]" />;
    case "SUCCESS":
      return <CheckCircle2 className="h-4 w-4 text-[#10B981]" />;
    default:
      return <Info className="h-4 w-4 text-[#0066FF]" />;
  }
}

export function IslandPanel() {
  const open = useSyncExternalStore(
    subscribeIslandPanel,
    getIslandPanelSnapshot,
    () => false
  );
  const pathname = usePathname();
  const router = useRouter();

  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unread, setUnread] = useState(0);
  const [nextReminder, setNextReminder] = useState<IslandIdleReminder | null>(null);
  const [marking, setMarking] = useState(false);

  const reload = useCallback(async () => {
    const res = await fetch("/api/notifications");
    if (!res.ok) return;
    const data = await res.json();
    const list = (data.notifications ?? []) as NotificationItem[];
    const nextUnread = Number(data.unreadCount ?? 0);
    const next = (data.nextReminder ?? null) as IslandIdleReminder | null;
    setItems(list);
    setUnread(nextUnread);
    setNextReminder(next);
    setIdleMeta({ unread: nextUnread, nextReminder: next });
  }, []);

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      const res = await fetch("/api/notifications");
      if (!res.ok || cancelled) return;
      const data = await res.json();
      if (cancelled) return;

      const list = (data.notifications ?? []) as NotificationItem[];
      const nextUnread = Number(data.unreadCount ?? 0);
      const next = (data.nextReminder ?? null) as IslandIdleReminder | null;

      setItems(list);
      setUnread(nextUnread);
      setNextReminder(next);
      setIdleMeta({ unread: nextUnread, nextReminder: next });
    })();

    return () => {
      cancelled = true;
    };
  }, [pathname, open]);

  useEffect(() => {
    const timer = setInterval(() => {
      void reload();
    }, 60_000);
    return () => clearInterval(timer);
  }, [reload]);

  async function markAllRead() {
    setMarking(true);
    try {
      const res = await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      if (!res.ok) return;
      const now = new Date().toISOString();
      setItems((prev) => prev.map((item) => ({ ...item, readAt: item.readAt ?? now })));
      setUnread(0);
      setIdleMeta({ unread: 0, nextReminder });
    } finally {
      setMarking(false);
    }
  }

  async function openItem(item: NotificationItem) {
    if (!item.readAt) {
      void fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: item.id }),
      });
      const nextUnread = Math.max(0, unread - 1);
      setItems((prev) =>
        prev.map((entry) =>
          entry.id === item.id ? { ...entry, readAt: new Date().toISOString() } : entry
        )
      );
      setUnread(nextUnread);
      setIdleMeta({ unread: nextUnread, nextReminder });
    }
    closeIslandPanel();
    router.push(entityRoute(item.entityType));
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => (next ? openIslandPanel() : closeIslandPanel())}
    >
      <DialogContent className="bg-white sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-[#0066FF]" />
            Notifications
            {unread > 0 ? <Badge variant="info-light">{unread}</Badge> : null}
          </DialogTitle>
        </DialogHeader>

        <div className="flex items-center justify-between gap-2">
          <p className="min-w-0 truncate text-xs text-[#64748B]">
            {nextReminder
              ? `Prochaine échéance : ${deadlineLabel(nextReminder)}`
              : "Aucune échéance à venir."}
          </p>
          <Button
            variant="ghost"
            size="sm"
            onClick={markAllRead}
            disabled={marking || unread === 0}
            className="shrink-0 text-xs text-[#0066FF]"
          >
            <CheckCheck className="mr-1 h-3.5 w-3.5" />
            Tout lire
          </Button>
        </div>

        <div className="max-h-[55vh] overflow-y-auto rounded-lg border border-[#E2E8F0]">
          {items.length === 0 ? (
            <p className="p-6 text-center text-sm text-[#64748B]">
              Aucune notification pour le moment.
            </p>
          ) : (
            <ul className="divide-y divide-[#E2E8F0]">
              {items.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => openItem(item)}
                    className="flex w-full items-start gap-3 p-3 text-left transition-colors hover:bg-[#F8FAFC]"
                  >
                    <span className="mt-0.5 shrink-0">
                      {notificationIcon(item.type)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span
                          className={cn(
                            "truncate text-sm text-[#0F172A]",
                            item.readAt ? "font-normal" : "font-semibold"
                          )}
                        >
                          {item.title}
                        </span>
                        {!item.readAt ? (
                          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#0066FF]" />
                        ) : null}
                      </span>
                      <span className="mt-0.5 block truncate text-xs text-[#64748B]">
                        {item.message}
                      </span>
                    </span>
                    <span className="shrink-0 text-[11px] tabular-nums text-[#64748B]">
                      {formatDate(item.createdAt, "dd/MM HH:mm")}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
