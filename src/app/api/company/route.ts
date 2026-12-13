import { NextResponse } from "next/server";
import { prisma } from "@/lib/database/prisma";
import { requireApiAuth, getActiveCompany } from "@/lib/auth/session";
import { ADMIN_ROLES, guard, unauthorized } from "@/lib/auth/authorize";
import { companyUpdateSchema } from "@/lib/validation/company";
import { logActivity } from "@/services/activity-log";

export async function GET(req: Request) {
  const session = await requireApiAuth(req);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const company = await getActiveCompany(session.user.id);
  return NextResponse.json({ company });
}

export async function PATCH(req: Request) {
  const session = await requireApiAuth(req);
  if (!session) {
    return unauthorized();
  }

  const auth = await guard(session.user.id, ADMIN_ROLES);
  if (!auth.ok) return auth.response;

  try {
    const { company } = auth.ctx;
    const body = await req.json();
    const parsed = companyUpdateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation error", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const toNull = (v: string | null | undefined) =>
      v === undefined || v === null || v.trim() === "" ? null : v.trim();
    const toDateOrNull = (v: string | null | undefined) => {
      if (!v || v.trim() === "") return null;
      const dt = new Date(v);
      return Number.isNaN(dt.getTime()) ? null : dt;
    };

    const updated = await prisma.company.update({
      where: { id: company.id },
      data: {
        name: d.name.trim(),
        tradeName: toNull(d.tradeName),
        activity: toNull(d.activity),
        description: toNull(d.description),
        legalForm: toNull(d.legalForm),
        status: toNull(d.status),
        registrationDate: toDateOrNull(d.registrationDate),
        logo: toNull(d.logo),
        ownerName: toNull(d.ownerName),
        ownerCIN: toNull(d.ownerCIN),
        ownerEmail: toNull(d.ownerEmail),
        ownerPhone: toNull(d.ownerPhone),
        ownerNationality: toNull(d.ownerNationality),
        ownerAddress: toNull(d.ownerAddress),
        registrationNumber: toNull(d.registrationNumber),
        ice: toNull(d.ice),
        registrationStatus: toNull(d.registrationStatus),
        taxIdentifier: toNull(d.taxIdentifier),
        professionalTaxNumber: toNull(d.professionalTaxNumber),
        taxStatus: toNull(d.taxStatus),
        taxNotes: toNull(d.taxNotes),
        cnssStatus: toNull(d.cnssStatus),
        cnssNumber: toNull(d.cnssNumber),
        cnssRegistrationDate: toDateOrNull(d.cnssRegistrationDate),
        cnssNotes: toNull(d.cnssNotes),
        country: toNull(d.country) ?? "Morocco",
        region: toNull(d.region),
        city: toNull(d.city),
        address: toNull(d.address),
        postalCode: toNull(d.postalCode),
        bankName: toNull(d.bankName),
        bankAccountHolder: toNull(d.bankAccountHolder),
        rib: toNull(d.rib),
        bankAccountNumber: toNull(d.bankAccountNumber),
        bankCurrency: toNull(d.bankCurrency) ?? "MAD",
        bankNotes: toNull(d.bankNotes),
        email: toNull(d.email),
        phone: toNull(d.phone),
        website: toNull(d.website),
        socialLinks: d.socialLinks ?? undefined,
        verifiedFields: d.verifiedFields ?? undefined,
        sectionNotes: d.sectionNotes ?? undefined,
      },
    });

    await logActivity({
      userId: session.user.id,
      companyId: company.id,
      action: "COMPANY_UPDATED",
      entityType: "Company",
      entityId: company.id,
      summary: `Profil de l'entreprise mis à jour (${updated.name})`,
    });

    return NextResponse.json({ company: updated });
  } catch (error) {
    console.error("Company update error:", error);
    return NextResponse.json(
      { error: "Failed to update company profile" },
      { status: 500 }
    );
  }
}
