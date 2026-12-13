import { z } from "zod";

const optionalString = z.string().max(500).optional().nullable();
const optionalDate = z.string().optional().nullable();

export const companyUpdateSchema = z.object({
  // General
  name: z.string().min(1, "La raison sociale est requise").max(200),
  tradeName: optionalString,
  activity: optionalString,
  description: z.string().max(2000).optional().nullable(),
  legalForm: optionalString,
  status: optionalString,
  registrationDate: optionalDate,
  logo: optionalString,

  // Owner
  ownerName: optionalString,
  ownerCIN: optionalString,
  ownerEmail: z.union([z.string().email(), z.literal("")]).optional().nullable(),
  ownerPhone: optionalString,
  ownerNationality: optionalString,
  ownerAddress: optionalString,

  // Legal
  registrationNumber: optionalString,
  ice: optionalString,
  registrationStatus: optionalString,

  // Tax
  taxIdentifier: optionalString,
  professionalTaxNumber: optionalString,
  taxStatus: optionalString,
  taxNotes: z.string().max(2000).optional().nullable(),

  // CNSS
  cnssStatus: optionalString,
  cnssNumber: optionalString,
  cnssRegistrationDate: optionalDate,
  cnssNotes: z.string().max(2000).optional().nullable(),

  // Address
  country: optionalString,
  region: optionalString,
  city: optionalString,
  address: optionalString,
  postalCode: optionalString,

  // Banking
  bankName: optionalString,
  bankAccountHolder: optionalString,
  rib: optionalString,
  bankAccountNumber: optionalString,
  bankCurrency: optionalString,
  bankNotes: z.string().max(2000).optional().nullable(),

  // Contact
  email: z.union([z.string().email(), z.literal("")]).optional().nullable(),
  phone: optionalString,
  website: optionalString,
  socialLinks: z.record(z.string(), z.string()).optional().nullable(),

  // Metadata
  verifiedFields: z.record(z.string(), z.boolean()).optional().nullable(),
  sectionNotes: z.record(z.string(), z.string()).optional().nullable(),
});

export type CompanyUpdateInput = z.infer<typeof companyUpdateSchema>;
