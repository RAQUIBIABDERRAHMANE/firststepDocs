import { prisma } from "@/lib/database/prisma";
import { requireAuth, getActiveCompany } from "@/lib/auth/session";
import { ClientsClient } from "@/components/clients/clients-client";

export default async function ClientsPage() {
  const session = await requireAuth();
  const company = await getActiveCompany(session.user.id);

  const parties = await prisma.businessParty.findMany({
    where: { companyId: company.id },
    orderBy: { name: "asc" },
    include: {
      _count: { select: { payments: true, declarations: true, invoices: true } },
    },
  });

  return (
    <ClientsClient
      initialParties={parties.map((party) => ({
        id: party.id,
        type: party.type,
        name: party.name,
        legalName: party.legalName,
        ice: party.ice,
        taxIdentifier: party.taxIdentifier,
        email: party.email,
        phone: party.phone,
        address: party.address,
        city: party.city,
        country: party.country,
        notes: party.notes,
        isArchived: party.isArchived,
        _count: party._count,
      }))}
    />
  );
}
