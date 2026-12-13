import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import "dotenv/config";
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });
const member = await prisma.companyMember.findFirst({
  where: { user: { email: { not: { contains: "smoke" } } } },
  include: { company: true, user: true },
  orderBy: { createdAt: "asc" },
});
if (!member) throw new Error("no workspace");
const due = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
const reminder = await prisma.reminder.create({
  data: {
    companyId: member.companyId,
    title: "ZK native island test",
    description: "Temporary verification reminder",
    category: "CUSTOM",
    priority: "HIGH",
    dueDate: due,
    status: "PENDING",
    notificationSettings: { intervals: [30, 15, 7, 3, 0] },
  },
});
console.log(JSON.stringify({ id: reminder.id, company: member.company.name, user: member.user.email, due }));
await prisma.$disconnect(); await pool.end();
