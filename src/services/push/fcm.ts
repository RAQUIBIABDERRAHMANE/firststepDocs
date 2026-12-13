import { prisma } from "@/lib/database/prisma";

/**
 * FCM HTTP v1 delivery via firebase-admin.
 *
 * Optional dependency by design: without FIREBASE_SERVICE_ACCOUNT_JSON the app
 * must still build and run, so the admin SDK is imported lazily and every
 * failure degrades to "no push" instead of a 500 on the cron endpoint.
 */

interface SendResult {
  sent: number;
  pruned: number;
  skipped: boolean;
}

type AdminMessaging = {
  sendEachForMulticast: (message: {
    tokens: string[];
    notification: { title: string; body: string };
    data?: Record<string, string>;
    android?: { priority: string };
    apns?: { payload: { aps: { sound: string } } };
  }) => Promise<{
    successCount: number;
    responses: Array<{ success: boolean; error?: { code?: string } }>;
  }>;
};

let cachedMessaging: AdminMessaging | null | undefined;

function parseServiceAccount(): Record<string, unknown> | null {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!raw) return null;
  try {
    const decoded = raw.trim().startsWith("{")
      ? raw
      : Buffer.from(raw, "base64").toString("utf8");
    const parsed = JSON.parse(decoded) as Record<string, unknown>;
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

async function getMessaging(): Promise<AdminMessaging | null> {
  if (cachedMessaging !== undefined) return cachedMessaging;

  const credentials = parseServiceAccount();
  if (!credentials) {
    cachedMessaging = null;
    return null;
  }

  try {
    const { initializeApp, getApps, cert } = await import("firebase-admin/app");
    const { getMessaging: adminGetMessaging } = await import("firebase-admin/messaging");

    const app =
      getApps().find((existing) => existing.name === "firststep-push") ??
      initializeApp({ credential: cert(credentials as never) }, "firststep-push");

    cachedMessaging = adminGetMessaging(app) as unknown as AdminMessaging;
    return cachedMessaging;
  } catch {
    cachedMessaging = null;
    return null;
  }
}

/** Push a notification to every registered device of one user. */
export async function sendPushToUser(
  userId: string,
  title: string,
  body: string,
  data: Record<string, string> = {}
): Promise<SendResult> {
  const devices = await prisma.deviceToken.findMany({
    where: { userId },
    select: { token: true },
  });
  if (devices.length === 0) return { sent: 0, pruned: 0, skipped: false };

  const messaging = await getMessaging();
  if (!messaging) return { sent: 0, pruned: 0, skipped: true };

  const tokens = devices.map((d) => d.token);
  let sent = 0;
  const deadTokens: string[] = [];

  // FCM accepts at most 500 tokens per multicast request.
  for (let i = 0; i < tokens.length; i += 500) {
    const chunk = tokens.slice(i, i + 500);
    try {
      const res = await messaging.sendEachForMulticast({
        tokens: chunk,
        notification: { title, body },
        data,
        android: { priority: "high" },
        apns: { payload: { aps: { sound: "default" } } },
      });
      sent += res.successCount;
      res.responses.forEach((response, index) => {
        const code = response.error?.code ?? "";
        if (
          code === "messaging/registration-token-not-registered" ||
          code === "messaging/invalid-registration-token" ||
          code === "messaging/invalid-argument"
        ) {
          deadTokens.push(chunk[index]);
        }
      });
    } catch {
      // Transient transport failure: keep tokens, report fewer sends.
    }
  }

  if (deadTokens.length > 0) {
    await prisma.deviceToken.deleteMany({ where: { token: { in: deadTokens } } });
  }

  return { sent, pruned: deadTokens.length, skipped: false };
}
