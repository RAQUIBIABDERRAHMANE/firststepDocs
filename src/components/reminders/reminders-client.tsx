"use client";

import React, { useMemo, useState } from "react";
import { toast } from "@/lib/toast";
import {
  addDays,
  differenceInCalendarDays,
  format,
  startOfDay,
} from "date-fns";
import { fr } from "date-fns/locale";
import {
  Plus,
  CalendarClock,
  CheckCircle2,
  Trash2,
  Loader2,
  Info,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent } from "@/components/ui/card";
import { PageEnter } from "@/components/motion/premium";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatDate } from "@/lib/utils/format";
import { EventCalendar } from "@/components/reui/event-calendar/event-calendar";
import { EventCalendarContent } from "@/components/reui/event-calendar/event-calendar-content";
import { EventCalendarNav } from "@/components/reui/event-calendar/event-calendar-nav";
import type { CalendarEvent } from "@/components/reui/event-calendar/event-calendar-types";
import type { EventCalendarI18nOverrides } from "@/components/reui/event-calendar/event-calendar-i18n";
import { island } from "@/lib/island";

export interface ReminderItem {
  id: string;
  title: string;
  description: string | null;
  category: string;
  dueDate: string;
  priority: string;
  status: string;
  notificationSettings: { intervals?: number[] } | null;
}

interface Props {
  initialReminders: ReminderItem[];
  smtpConfigured: boolean;
}

const CATEGORY_LABELS: Record<string, string> = {
  TAX_DECLARATION: "Déclaration fiscale",
  PAYMENT: "Paiement",
  DOCUMENT_EXPIRATION: "Expiration document",
  CONTRACT_RENEWAL: "Renouvellement contrat",
  ADMINISTRATIVE_TASK: "Tâche administrative",
  CUSTOM: "Personnalisé",
};

const PRIORITY_STYLES: Record<string, string> = {
  LOW: "bg-[#F1F5F9] text-[#64748B]",
  MEDIUM: "bg-[#0066FF]/10 text-[#0066FF]",
  HIGH: "bg-[#F59E0B]/10 text-[#F59E0B]",
  CRITICAL: "bg-[#EF4444]/10 text-[#EF4444]",
};

const CALENDAR_I18N: EventCalendarI18nOverrides = {
  labels: {
    today: "Aujourd'hui",
    allDay: "Journée entière",
    noEvents: "Aucun rappel",
    more: (count) => `+${count} autres`,
  },
  viewNames: {
    month: "Mois",
    week: "Semaine",
    day: "Jour",
    days: (count) => `${count} jours`,
    agenda: "Agenda",
    resource: "Ressources",
  },
};

function reminderColor(reminder: ReminderItem): string {
  if (reminder.status === "COMPLETED") return "#10B981";
  if (reminder.status === "OVERDUE") return "#EF4444";
  if (reminder.priority === "CRITICAL") return "#EF4444";
  if (reminder.priority === "HIGH") return "#F59E0B";
  return "#0066FF";
}

export function RemindersClient({ initialReminders, smtpConfigured }: Props) {
  const [reminders, setReminders] = useState<ReminderItem[]>(initialReminders);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [selectedReminder, setSelectedReminder] = useState<ReminderItem | null>(
    null
  );

  const [form, setForm] = useState({
    title: "",
    description: "",
    category: "TAX_DECLARATION",
    dueDate: new Date().toISOString().slice(0, 10),
    priority: "MEDIUM",
    intervals: [30, 15, 7, 3, 0] as number[],
  });

  const intervalOptions = [
    { days: 30, label: "30 jours avant" },
    { days: 15, label: "15 jours avant" },
    { days: 7, label: "7 jours avant" },
    { days: 3, label: "3 jours avant" },
    { days: 0, label: "Le jour même" },
  ];

  function toggleInterval(days: number) {
    setForm((prev) => ({
      ...prev,
      intervals: prev.intervals.includes(days)
        ? prev.intervals.filter((d) => d !== days)
        : [...prev.intervals, days].sort((a, b) => b - a),
    }));
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/reminders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: form.title,
          description: form.description,
          category: form.category,
          dueDate: form.dueDate,
          priority: form.priority,
          notificationSettings: { intervals: form.intervals },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Erreur lors de la création.");
        return;
      }
      setReminders((prev) =>
        [...prev, data.reminder].sort(
          (a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime()
        )
      );
      setDialogOpen(false);
      setForm({
        title: "",
        description: "",
        category: "TAX_DECLARATION",
        dueDate: new Date().toISOString().slice(0, 10),
        priority: "MEDIUM",
        intervals: [30, 15, 7, 3, 0],
      });
      toast.success("Rappel créé.");
    } finally {
      setSaving(false);
    }
  }

  async function updateStatus(rem: ReminderItem, status: string) {
    const res = await fetch(`/api/reminders/${rem.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (!res.ok) return false;
    const data = await res.json();
    setReminders((prev) => prev.map((r) => (r.id === rem.id ? data.reminder : r)));
    return true;
  }

  async function markCompleted(rem: ReminderItem) {
    const nextStatus = rem.status === "COMPLETED" ? "PENDING" : "COMPLETED";
    if (!(await updateStatus(rem, nextStatus))) {
      island.error({ title: "Mise à jour impossible." });
      return;
    }
    island.success({
      title: nextStatus === "COMPLETED" ? "Rappel terminé" : "Rappel réouvert",
      description: rem.title,
      secondaryButton: {
        title: "Annuler",
        onClick: () => {
          void updateStatus(rem, rem.status);
        },
      },
    });
  }

  async function deleteReminder(id: string) {
    const res = await fetch(`/api/reminders/${id}`, { method: "DELETE" });
    if (res.ok) {
      setReminders((prev) => prev.filter((r) => r.id !== id));
      toast.success("Rappel supprimé.");
    }
  }

  const calendarEvents = useMemo<
    CalendarEvent<{ reminder: ReminderItem }>[]
  >(
    () =>
      reminders.map((reminder) => {
        const start = startOfDay(new Date(reminder.dueDate));
        return {
          id: reminder.id,
          title: reminder.title,
          start,
          end: addDays(start, 1),
          allDay: true,
          readOnly: true,
          color: reminderColor(reminder),
          data: { reminder },
        };
      }),
    [reminders]
  );

  const now = new Date();

  return (
    <PageEnter className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
            Rappels & Calendrier
          </h1>
          <p className="text-sm text-[#64748B]">
            Échéances fiscales, paiements, renouvellements et alertes internes automatiques
          </p>
        </div>
        <Button
          onClick={() => setDialogOpen(true)}
          className="bg-[#0066FF] hover:bg-[#0052CC] text-white"
        >
          <Plus className="mr-1.5 h-4 w-4" />
          Nouveau rappel
        </Button>
      </div>

      {!smtpConfigured && (
        <div className="flex items-start gap-2.5 rounded-md border border-[#E2E8F0] bg-white px-4 py-3 text-xs text-[#64748B]">
          <Info className="h-4 w-4 text-[#0066FF] shrink-0 mt-0.5" />
          <span>
            Les notifications internes dans Company Hub sont actives. L&apos;envoi d&apos;e-mails automatiques est optionnel et désactivé tant qu&apos;aucun serveur SMTP n&apos;est configuré dans les variables d&apos;environnement.
          </span>
        </div>
      )}

      <Tabs defaultValue="list" className="space-y-4">
        <TabsList className="bg-white border border-[#E2E8F0]">
          <TabsTrigger value="list">Liste des échéances ({reminders.length})</TabsTrigger>
          <TabsTrigger value="calendar">Calendrier</TabsTrigger>
        </TabsList>

        <TabsContent value="list">
          {reminders.length === 0 ? (
            <Card className="border-[#E2E8F0] bg-white shadow-none">
              <CardContent className="flex flex-col items-center justify-center py-14 text-center">
                <CalendarClock className="h-10 w-10 text-[#64748B]/40 mb-3" />
                <p className="text-sm font-medium text-[#0F172A]">
                  Aucun rappel planifié
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-2.5">
              {reminders.map((rem) => {
                const daysLeft = differenceInCalendarDays(new Date(rem.dueDate), now);
                const done = rem.status === "COMPLETED";
                return (
                  <Card key={rem.id} className="border-[#E2E8F0] bg-white shadow-none">
                    <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <button
                          type="button"
                          onClick={() => markCompleted(rem)}
                          className={`mt-0.5 rounded-full p-0.5 transition-colors ${
                            done
                              ? "text-[#10B981]"
                              : "text-[#64748B] hover:text-[#0066FF]"
                          }`}
                          title={done ? "Marquer en attente" : "Marquer terminé"}
                        >
                          <CheckCircle2 className="h-5 w-5" />
                        </button>
                        <div>
                          <p
                            className={`font-medium text-sm ${
                              done ? "line-through text-[#64748B]" : "text-[#0F172A]"
                            }`}
                          >
                            {rem.title}
                          </p>
                          <p className="text-xs text-[#64748B]">
                            {CATEGORY_LABELS[rem.category] ?? rem.category} •{" "}
                            {formatDate(rem.dueDate)}
                          </p>
                          {rem.description && (
                            <p className="text-xs text-[#64748B] mt-1">{rem.description}</p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <Badge className={`${PRIORITY_STYLES[rem.priority]} border-0`}>
                          {rem.priority}
                        </Badge>
                        {!done && (
                          <Badge
                            variant="outline"
                            className={
                              daysLeft < 0
                                ? "border-[#EF4444]/30 bg-[#EF4444]/10 text-[#EF4444]"
                                : daysLeft <= 7
                                ? "border-[#F59E0B]/30 bg-[#F59E0B]/10 text-[#F59E0B]"
                                : "border-[#E2E8F0] text-[#64748B]"
                            }
                          >
                            {daysLeft < 0
                              ? `En retard (${Math.abs(daysLeft)}j)`
                              : daysLeft === 0
                              ? "Aujourd'hui"
                              : `J-${daysLeft}`}
                          </Badge>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-[#EF4444]"
                          onClick={() => deleteReminder(rem.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>

        <TabsContent value="calendar">
          <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
            <EventCalendar
              events={calendarEvents}
              defaultView="month"
              views={["month", "week", "day", "agenda"]}
              locale={fr}
              i18n={CALENDAR_I18N}
              weekStartsOn={1}
              viewSettings={{ weekends: true, nowIndicator: true }}
              interactions={{ drag: false, resize: false, selectSlot: false }}
              onEventClick={(occurrence) =>
                setSelectedReminder(occurrence.event.data?.reminder ?? null)
              }
              onSlotClick={(slot) => {
                setForm((prev) => ({
                  ...prev,
                  dueDate: format(slot.date, "yyyy-MM-dd"),
                }));
                setDialogOpen(true);
              }}
              className="h-[clamp(560px,68vh,760px)] w-full [--ec-month-row-min-h:5rem]"
            >
              <div className="border-b border-[#E2E8F0] bg-[#F8FAFC]">
                <EventCalendarNav className="min-w-0 flex-1" />
              </div>
              <EventCalendarContent className="min-h-0 flex-1 p-2" />
            </EventCalendar>
          </div>
        </TabsContent>
      </Tabs>

      {/* Reminder detail (from the calendar) */}
      <Dialog
        open={Boolean(selectedReminder)}
        onOpenChange={(open) => !open && setSelectedReminder(null)}
      >
        <DialogContent className="bg-white sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{selectedReminder?.title}</DialogTitle>
          </DialogHeader>
          {selectedReminder ? (
            <div className="space-y-3 text-sm">
              <p className="text-[#64748B]">
                {CATEGORY_LABELS[selectedReminder.category] ??
                  selectedReminder.category}{" "}
                • {formatDate(selectedReminder.dueDate)} •{" "}
                {selectedReminder.priority}
              </p>
              {selectedReminder.description ? (
                <p className="text-[#0F172A]">{selectedReminder.description}</p>
              ) : null}
              <div className="flex flex-wrap gap-2 pt-1">
                <Button
                  variant="outline"
                  onClick={() => {
                    void markCompleted(selectedReminder);
                    setSelectedReminder(null);
                  }}
                >
                  {selectedReminder.status === "COMPLETED"
                    ? "Marquer en attente"
                    : "Marquer terminé"}
                </Button>
                <Button
                  variant="outline"
                  className="text-[#EF4444]"
                  onClick={() => {
                    void deleteReminder(selectedReminder.id);
                    setSelectedReminder(null);
                  }}
                >
                  Supprimer
                </Button>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* Create Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md bg-white">
          <DialogHeader>
            <DialogTitle>Nouveau rappel / échéance</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-3">
            <div className="space-y-1">
              <Label>Titre *</Label>
              <Input
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="Ex: Paiement acompte IS"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Catégorie</Label>
                <Select
                  value={form.category}
                  onValueChange={(v) => setForm({ ...form, category: v ?? "CUSTOM" })}
                >
                  <SelectTrigger className="bg-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
                      <SelectItem key={k} value={k}>
                        {v}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Priorité</Label>
                <Select
                  value={form.priority}
                  onValueChange={(v) => setForm({ ...form, priority: v ?? "MEDIUM" })}
                >
                  <SelectTrigger className="bg-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="LOW">Basse</SelectItem>
                    <SelectItem value="MEDIUM">Moyenne</SelectItem>
                    <SelectItem value="HIGH">Haute</SelectItem>
                    <SelectItem value="CRITICAL">Critique</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1">
              <Label>Date d&apos;échéance *</Label>
              <Input
                type="date"
                required
                value={form.dueDate}
                onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Alertes automatiques</Label>
              <div className="grid grid-cols-2 gap-2">
                {intervalOptions.map((opt) => (
                  <label
                    key={opt.days}
                    className="flex items-center gap-2 text-xs text-[#0F172A] cursor-pointer"
                  >
                    <Checkbox
                      checked={form.intervals.includes(opt.days)}
                      onCheckedChange={() => toggleInterval(opt.days)}
                    />
                    {opt.label}
                  </label>
                ))}
              </div>
            </div>
            <div className="space-y-1">
              <Label>Description</Label>
              <Textarea
                rows={2}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Annuler
              </Button>
              <Button type="submit" disabled={saving} className="bg-[#0066FF] text-white">
                {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Créer
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </PageEnter>
  );
}
