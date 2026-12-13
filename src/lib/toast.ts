import { island } from "@/lib/island";

/**
 * Every toast in the app is a state of the one persistent island mounted in
 * `providers.tsx`. Call sites keep the short `toast.success("…")` form.
 */
export const toast = {
  success: (title: string) => island.success({ title }),
  error: (title: string) => island.error({ title }),
  info: (title: string) => island.info({ title }),
  warning: (title: string) => island.warning({ title }),
};
