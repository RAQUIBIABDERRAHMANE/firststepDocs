import { prisma } from "@/lib/database/prisma";

export interface CreateNotificationInput {
  userId: string;
  companyId?: string | null;
  title: string;
  message: string;
  type?: "INFO" | "SUCCESS" | "WARNING" | "ERROR";
  entityType?: string | null;
  entityId?: string | null;
}

/**
 * Persists an in-app notification. Like `logActivity`, it must never fail the
 * request that triggered it: the action already succeeded.
 */
export async function createNotification(input: CreateNotificationInput) {
  try {
    await prisma.notification.create({
      data: {
        userId: input.userId,
        companyId: input.companyId ?? null,
        title: input.title,
        message: input.message,
        type: input.type ?? "INFO",
        entityType: input.entityType ?? null,
        entityId: input.entityId ?? null,
      },
    });
  } catch (error) {
    console.error("Failed to record notification:", error);
  }
}
