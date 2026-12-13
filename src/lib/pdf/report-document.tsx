import React from "react";
import {
  Document,
  Image as PdfImage,
  Page,
  Text,
  View,
  StyleSheet,
} from "@react-pdf/renderer";

export type ReportType =
  | "complete_profile"
  | "identification_summary"
  | "document_inventory"
  | "payment_history"
  | "tax_declarations"
  | "administrative_history"
  | "upcoming_deadlines"
  | "annual_summary";

export interface ReportPayload {
  reportType: ReportType;
  language: "fr" | "en";
  includeSensitive: boolean;
  generatedAt: string;
  dateRangeLabel: string;
  company: {
    name: string;
    logo?: string | null;
    tradeName?: string | null;
    legalForm?: string | null;
    activity?: string | null;
    status?: string | null;
    registrationNumber?: string | null;
    ice?: string | null;
    taxIdentifier?: string | null;
    professionalTaxNumber?: string | null;
    cnssNumber?: string | null;
    cnssStatus?: string | null;
    country?: string;
    city?: string | null;
    address?: string | null;
    email?: string | null;
    phone?: string | null;
    ownerName?: string | null;
    ownerCIN?: string | null;
    bankName?: string | null;
    rib?: string | null;
  };
  documents: Array<{
    title: string;
    category: string;
    filename: string;
    expirationDate: string;
  }>;
  payments: Array<{
    reference: string;
    title: string;
    category: string;
    date: string;
    amount: string;
    status: string;
  }>;
  declarations: Array<{
    title: string;
    type: string;
    period: string;
    declaredAmount: string;
    paidAmount: string;
    status: string;
  }>;
  adminRequests: Array<{
    reference: string;
    title: string;
    type: string;
    requestDate: string;
    status: string;
  }>;
  reminders: Array<{
    title: string;
    category: string;
    dueDate: string;
    priority: string;
    status: string;
  }>;
}

const styles = StyleSheet.create({
  page: {
    padding: 36,
    fontSize: 9.5,
    color: "#0F172A",
    fontFamily: "Helvetica",
  },
  header: {
    borderBottomWidth: 1.5,
    borderBottomColor: "#0066FF",
    paddingBottom: 12,
    marginBottom: 16,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
  },
  companyName: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#0F172A",
  },
  logo: { width: 44, height: 44, objectFit: "contain", marginBottom: 6 },
  reportTitle: {
    fontSize: 12,
    color: "#0066FF",
    marginTop: 4,
    fontWeight: "bold",
  },
  metaRight: {
    textAlign: "right",
    fontSize: 8,
    color: "#64748B",
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: "bold",
    color: "#0F172A",
    backgroundColor: "#F8FAFC",
    padding: 6,
    borderLeftWidth: 3,
    borderLeftColor: "#0066FF",
    marginTop: 12,
    marginBottom: 8,
  },
  kvRow: {
    flexDirection: "row",
    borderBottomWidth: 0.5,
    borderBottomColor: "#E2E8F0",
    paddingVertical: 4,
  },
  kvLabel: {
    width: "38%",
    color: "#64748B",
  },
  kvValue: {
    width: "62%",
    fontWeight: "bold",
  },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: "#F1F5F9",
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
    paddingVertical: 5,
    paddingHorizontal: 4,
    fontWeight: "bold",
    fontSize: 8.5,
  },
  tableRow: {
    flexDirection: "row",
    borderBottomWidth: 0.5,
    borderBottomColor: "#E2E8F0",
    paddingVertical: 4.5,
    paddingHorizontal: 4,
    fontSize: 8.5,
  },
  col1: { width: "28%", paddingRight: 4 },
  col2: { width: "22%", paddingRight: 4 },
  col3: { width: "18%", paddingRight: 4 },
  col4: { width: "16%", paddingRight: 4 },
  col5: { width: "16%" },
  emptyText: {
    color: "#64748B",
    fontSize: 8.5,
    paddingVertical: 6,
  },
  footer: {
    position: "absolute",
    bottom: 20,
    left: 36,
    right: 36,
    borderTopWidth: 0.5,
    borderTopColor: "#E2E8F0",
    paddingTop: 6,
    flexDirection: "row",
    justifyContent: "space-between",
    fontSize: 8,
    color: "#64748B",
  },
});

const TITLES: Record<ReportType, { fr: string; en: string }> = {
  complete_profile: { fr: "Profil Complet de l'Entreprise", en: "Complete Company Profile" },
  identification_summary: { fr: "Fiche d'Identification Légale & Fiscale", en: "Company Identification Summary" },
  document_inventory: { fr: "Inventaire des Documents", en: "Document Inventory" },
  payment_history: { fr: "Historique des Paiements", en: "Payment History" },
  tax_declarations: { fr: "Historique des Déclarations Fiscales", en: "Tax & Declaration History" },
  administrative_history: { fr: "Historique Administratif", en: "Administrative History" },
  upcoming_deadlines: { fr: "Échéances & Rappels à Venir", en: "Upcoming Deadlines" },
  annual_summary: { fr: "Synthèse Annuelle d'Activité", en: "Annual Company Activity Summary" },
};

export function CompanyReportPdf({ data }: { data: ReportPayload }) {
  const isFr = data.language === "fr";
  const title = TITLES[data.reportType][data.language];
  const showProfile =
    data.reportType === "complete_profile" ||
    data.reportType === "identification_summary" ||
    data.reportType === "annual_summary";
  const showDocs =
    data.reportType === "document_inventory" || data.reportType === "complete_profile";
  const showPayments =
    data.reportType === "payment_history" || data.reportType === "annual_summary";
  const showDeclarations =
    data.reportType === "tax_declarations" || data.reportType === "annual_summary";
  const showAdmin =
    data.reportType === "administrative_history" || data.reportType === "annual_summary";
  const showReminders =
    data.reportType === "upcoming_deadlines" || data.reportType === "annual_summary";

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <View>
            {data.company.logo ? (
              <PdfImage src={data.company.logo} style={styles.logo} />
            ) : null}
            <Text style={styles.companyName}>{data.company.name}</Text>
            <Text style={styles.reportTitle}>{title}</Text>
          </View>
          <View style={styles.metaRight}>
            <Text>
              {isFr ? "Généré le" : "Generated on"}: {data.generatedAt}
            </Text>
            <Text>
              {isFr ? "Période" : "Period"}: {data.dateRangeLabel}
            </Text>
          </View>
        </View>

        {showProfile && (
          <View>
            <Text style={styles.sectionTitle}>
              {isFr ? "Identification & Informations Générales" : "Identification & General Info"}
            </Text>
            {[
              [isFr ? "Raison sociale" : "Company Name", data.company.name],
              [isFr ? "Forme juridique" : "Legal Form", data.company.legalForm || "—"],
              [isFr ? "Statut" : "Status", data.company.status || "—"],
              ["ICE", data.company.ice || "—"],
              [isFr ? "Identifiant Fiscal (IF)" : "Tax ID (IF)", data.company.taxIdentifier || "—"],
              [isFr ? "Taxe Professionnelle (TP)" : "Professional Tax", data.company.professionalTaxNumber || "—"],
              [isFr ? "Registre de Commerce (RC)" : "Registration No.", data.company.registrationNumber || "—"],
              ["CNSS", data.company.cnssNumber || "—"],
              [isFr ? "Dirigeant" : "Owner", data.company.ownerName || "—"],
              [
                isFr ? "Adresse" : "Address",
                [data.company.address, data.company.city, data.company.country]
                  .filter(Boolean)
                  .join(", ") || "—",
              ],
              ...(data.includeSensitive
                ? [
                    [isFr ? "CIN Dirigeant" : "Owner CIN", data.company.ownerCIN || "—"],
                    [isFr ? "Banque" : "Bank", data.company.bankName || "—"],
                    ["RIB", data.company.rib || "—"],
                  ]
                : []),
            ].map(([label, val], idx) => (
              <View key={idx} style={styles.kvRow}>
                <Text style={styles.kvLabel}>{label}</Text>
                <Text style={styles.kvValue}>{val}</Text>
              </View>
            ))}
          </View>
        )}

        {showDocs && (
          <View>
            <Text style={styles.sectionTitle}>
              {isFr ? "Inventaire des Documents" : "Document Inventory"} ({data.documents.length})
            </Text>
            {data.documents.length === 0 ? (
              <Text style={styles.emptyText}>
                {isFr ? "Aucun document enregistré." : "No documents recorded."}
              </Text>
            ) : (
              <View>
                <View style={styles.tableHeader}>
                  <Text style={styles.col1}>{isFr ? "Titre" : "Title"}</Text>
                  <Text style={styles.col2}>{isFr ? "Catégorie" : "Category"}</Text>
                  <Text style={styles.col3}>{isFr ? "Fichier" : "Filename"}</Text>
                  <Text style={styles.col4}>{isFr ? "Expiration" : "Expiration"}</Text>
                </View>
                {data.documents.map((d, i) => (
                  <View key={i} style={styles.tableRow}>
                    <Text style={styles.col1}>{d.title}</Text>
                    <Text style={styles.col2}>{d.category}</Text>
                    <Text style={styles.col3}>{d.filename}</Text>
                    <Text style={styles.col4}>{d.expirationDate}</Text>
                  </View>
                ))}
              </View>
            )}
          </View>
        )}

        {showPayments && (
          <View>
            <Text style={styles.sectionTitle}>
              {isFr ? "Historique des Paiements" : "Payment History"} ({data.payments.length})
            </Text>
            {data.payments.length === 0 ? (
              <Text style={styles.emptyText}>
                {isFr ? "Aucun paiement enregistré." : "No payments recorded."}
              </Text>
            ) : (
              <View>
                <View style={styles.tableHeader}>
                  <Text style={styles.col3}>{isFr ? "Réf" : "Ref"}</Text>
                  <Text style={styles.col1}>{isFr ? "Libellé" : "Title"}</Text>
                  <Text style={styles.col2}>{isFr ? "Date" : "Date"}</Text>
                  <Text style={styles.col4}>{isFr ? "Montant" : "Amount"}</Text>
                  <Text style={styles.col5}>{isFr ? "Statut" : "Status"}</Text>
                </View>
                {data.payments.map((p, i) => (
                  <View key={i} style={styles.tableRow}>
                    <Text style={styles.col3}>{p.reference}</Text>
                    <Text style={styles.col1}>{p.title}</Text>
                    <Text style={styles.col2}>{p.date}</Text>
                    <Text style={styles.col4}>{p.amount}</Text>
                    <Text style={styles.col5}>{p.status}</Text>
                  </View>
                ))}
              </View>
            )}
          </View>
        )}

        {showDeclarations && (
          <View>
            <Text style={styles.sectionTitle}>
              {isFr ? "Déclarations Fiscales & Sociales" : "Tax & Declarations"} ({data.declarations.length})
            </Text>
            {data.declarations.length === 0 ? (
              <Text style={styles.emptyText}>
                {isFr ? "Aucune déclaration enregistrée." : "No declarations recorded."}
              </Text>
            ) : (
              <View>
                <View style={styles.tableHeader}>
                  <Text style={styles.col1}>{isFr ? "Titre" : "Title"}</Text>
                  <Text style={styles.col3}>{isFr ? "Période" : "Period"}</Text>
                  <Text style={styles.col4}>{isFr ? "Déclaré" : "Declared"}</Text>
                  <Text style={styles.col4}>{isFr ? "Payé" : "Paid"}</Text>
                  <Text style={styles.col5}>{isFr ? "Statut" : "Status"}</Text>
                </View>
                {data.declarations.map((d, i) => (
                  <View key={i} style={styles.tableRow}>
                    <Text style={styles.col1}>{d.title}</Text>
                    <Text style={styles.col3}>{d.period}</Text>
                    <Text style={styles.col4}>{d.declaredAmount}</Text>
                    <Text style={styles.col4}>{d.paidAmount}</Text>
                    <Text style={styles.col5}>{d.status}</Text>
                  </View>
                ))}
              </View>
            )}
          </View>
        )}

        {showAdmin && (
          <View>
            <Text style={styles.sectionTitle}>
              {isFr ? "Historique Administratif" : "Administrative History"} ({data.adminRequests.length})
            </Text>
            {data.adminRequests.length === 0 ? (
              <Text style={styles.emptyText}>
                {isFr ? "Aucune demande enregistrée." : "No administrative requests recorded."}
              </Text>
            ) : (
              <View>
                <View style={styles.tableHeader}>
                  <Text style={styles.col3}>{isFr ? "Réf" : "Ref"}</Text>
                  <Text style={styles.col1}>{isFr ? "Demande" : "Request"}</Text>
                  <Text style={styles.col2}>{isFr ? "Type" : "Type"}</Text>
                  <Text style={styles.col4}>{isFr ? "Date" : "Date"}</Text>
                  <Text style={styles.col5}>{isFr ? "Statut" : "Status"}</Text>
                </View>
                {data.adminRequests.map((r, i) => (
                  <View key={i} style={styles.tableRow}>
                    <Text style={styles.col3}>{r.reference}</Text>
                    <Text style={styles.col1}>{r.title}</Text>
                    <Text style={styles.col2}>{r.type}</Text>
                    <Text style={styles.col4}>{r.requestDate}</Text>
                    <Text style={styles.col5}>{r.status}</Text>
                  </View>
                ))}
              </View>
            )}
          </View>
        )}

        {showReminders && (
          <View>
            <Text style={styles.sectionTitle}>
              {isFr ? "Échéances & Rappels" : "Upcoming Deadlines"} ({data.reminders.length})
            </Text>
            {data.reminders.length === 0 ? (
              <Text style={styles.emptyText}>
                {isFr ? "Aucun rappel." : "No reminders."}
              </Text>
            ) : (
              <View>
                <View style={styles.tableHeader}>
                  <Text style={styles.col1}>{isFr ? "Titre" : "Title"}</Text>
                  <Text style={styles.col2}>{isFr ? "Catégorie" : "Category"}</Text>
                  <Text style={styles.col3}>{isFr ? "Échéance" : "Due Date"}</Text>
                  <Text style={styles.col4}>{isFr ? "Priorité" : "Priority"}</Text>
                  <Text style={styles.col5}>{isFr ? "Statut" : "Status"}</Text>
                </View>
                {data.reminders.map((rem, i) => (
                  <View key={i} style={styles.tableRow}>
                    <Text style={styles.col1}>{rem.title}</Text>
                    <Text style={styles.col2}>{rem.category}</Text>
                    <Text style={styles.col3}>{rem.dueDate}</Text>
                    <Text style={styles.col4}>{rem.priority}</Text>
                    <Text style={styles.col5}>{rem.status}</Text>
                  </View>
                ))}
              </View>
            )}
          </View>
        )}

        <View style={styles.footer} fixed>
          <Text>Company Hub — {data.company.name}</Text>
          <Text
            render={({ pageNumber, totalPages }) =>
              `Page ${pageNumber} / ${totalPages}`
            }
          />
        </View>
      </Page>
    </Document>
  );
}
