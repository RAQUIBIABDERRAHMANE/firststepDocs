import { dynaura, type DismissReason } from "dynaura";
import { deadlineLabel } from "@/lib/island-pure";

export { deadlineLabel, islandOffsetFor } from "@/lib/island-pure";

/**
 * One island, always on screen, and now stateful.
 *
 * Dynaura renders nothing while idle, so the app keeps a sticky toast with a
 * fixed id alive and every notification is a face of that same pill. Idle can
 * carry an unread badge and the next deadline; clicking it opens the
 * notification panel. Errors stay until dismissed or replaced.
 */

export const ISLAND_ID = "app-island";
export const ISLAND_TITLE = "First Step";

const DEFAULT_REVERT_MS = 4500;
const UNDO_REVERT_MS = 8000;

export interface IslandIdleReminder {
  id: string;
  title: string;
  dueDate: string;
  priority: string;
}

export interface IslandIdleMeta {
  unread?: number;
  nextReminder?: IslandIdleReminder | null;
}

export interface IslandButton {
  title: string;
  onClick: () => void;
}

export interface IslandOptions {
  title: string;
  description?: string;
  button?: IslandButton;
  secondaryButton?: IslandButton;
  trailing?: string;
  timeoutMs?: number;
  onClick?: () => void;
}

type IslandType = "success" | "error" | "warning" | "info" | "loading";

let revertTimer: ReturnType<typeof setTimeout> | null = null;
let notificationActive = false;
let idleMeta: IslandIdleMeta = {};

/* ----------------------------- panel store ------------------------------ */

let panelOpen = false;
const panelListeners = new Set<() => void>();

function emitPanel() {
  for (const listener of panelListeners) listener();
}

export function openIslandPanel() {
  panelOpen = true;
  emitPanel();
}

export function closeIslandPanel() {
  panelOpen = false;
  emitPanel();
}

export function subscribeIslandPanel(listener: () => void) {
  panelListeners.add(listener);
  return () => {
    panelListeners.delete(listener);
  };
}

export function getIslandPanelSnapshot() {
  return panelOpen;
}

/* ------------------------------ search store ---------------------------- */

let searchOpen = false;
const searchListeners = new Set<() => void>();
let searchNodeFactory: (() => unknown) | null = null;

function emitSearch() {
  for (const listener of searchListeners) listener();
}

/** The search UI registers itself so island.ts stays free of JSX. */
export function registerIslandSearchNode(
  factory: (() => unknown) | null
) {
  searchNodeFactory = factory;
}

export function openIslandSearch() {
  if (!searchNodeFactory) return;
  searchOpen = true;
  emitSearch();
  // Rendered inside the same Dynaura island: one pill, one id, custom body.
  dynaura.custom(searchNodeFactory() as object, {
    id: ISLAND_ID,
    duration: null,
    title: "Rechercher",
  });
}

export function closeIslandSearch() {
  searchOpen = false;
  emitSearch();
  dynaura.dismiss(ISLAND_ID);
  // Re-create the idle toast rather than update it, so the custom portal is
  // unmounted cleanly.
  setTimeout(showIdleIsland, 0);
}

export function subscribeIslandSearch(listener: () => void) {
  searchListeners.add(listener);
  return () => {
    searchListeners.delete(listener);
  };
}

export function getIslandSearchSnapshot() {
  return searchOpen;
}

/* ------------------------------- lifecycle ------------------------------ */

function clearRevert() {
  if (revertTimer) {
    clearTimeout(revertTimer);
    revertTimer = null;
  }
}

function onSwipeRestoreIdle(reason: DismissReason) {
  if (reason === "swipe") {
    setTimeout(showIdleIsland, 0);
  }
}

/** Creates the island on first mount, then updates it in place. */
export function showIdleIsland() {
  clearRevert();
  notificationActive = false;
  dynaura.info({
    id: ISLAND_ID,
    title: ISLAND_TITLE,
    description: deadlineLabel(idleMeta.nextReminder),
    trailing:
      idleMeta.unread && idleMeta.unread > 0 ? String(idleMeta.unread) : undefined,
    duration: null,
    onClick: openIslandPanel,
    onDismiss: onSwipeRestoreIdle,
  });
}

export function setIdleMeta(meta: IslandIdleMeta) {
  idleMeta = meta;
  if (!notificationActive) showIdleIsland();
}

function payload(options: IslandOptions) {
  return {
    id: ISLAND_ID,
    duration: null,
    title: options.title,
    description: options.description,
    button: options.button,
    secondaryButton: options.secondaryButton,
    trailing: options.trailing,
    onClick: options.onClick,
    onDismiss: onSwipeRestoreIdle,
  };
}

function show(type: IslandType, options: IslandOptions) {
  const data = payload(options);
  switch (type) {
    case "success":
      dynaura.success(data);
      break;
    case "error":
      dynaura.error(data);
      break;
    case "warning":
      dynaura.warning(data);
      break;
    case "loading":
      dynaura.loading(data);
      break;
    default:
      dynaura.info(data);
  }
}

function notify(
  type: Exclude<IslandType, "loading">,
  options: IslandOptions,
  revert = true
) {
  notificationActive = true;
  show(type, options);
  clearRevert();
  if (revert) {
    const ms =
      options.timeoutMs ??
      (options.secondaryButton ? UNDO_REVERT_MS : DEFAULT_REVERT_MS);
    revertTimer = setTimeout(showIdleIsland, ms);
  }
}

export const island = {
  success: (options: IslandOptions) => notify("success", options),
  error: (options: IslandOptions) => notify("error", options, false),
  warning: (options: IslandOptions) => notify("warning", options),
  info: (options: IslandOptions) => notify("info", options),
  /** Sticky until the next island call (used for uploads in progress). */
  loading: (options: IslandOptions) => {
    notificationActive = true;
    clearRevert();
    show("loading", options);
  },
  /** In-place progress bar, 0..1. */
  progress: (value: number, options: Partial<IslandOptions> = {}) => {
    notificationActive = true;
    clearRevert();
    dynaura.update(ISLAND_ID, {
      type: "loading",
      progress: Math.max(0, Math.min(1, value)),
      title: options.title ?? "Importation en cours…",
      description: options.description,
      secondaryButton: options.secondaryButton,
      duration: null,
      onDismiss: onSwipeRestoreIdle,
    });
  },
  update: (patch: { title?: string; description?: string; progress?: number }) =>
    dynaura.update(ISLAND_ID, patch),
  idle: showIdleIsland,
  setMeta: setIdleMeta,
  openPanel: openIslandPanel,
};
