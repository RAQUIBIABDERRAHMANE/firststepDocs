import React from "react";
import { Document, Image as PdfImage, Page, StyleSheet, Text, View } from "@react-pdf/renderer";

export interface StatementPdfPayload {
  language: "fr" | "en";
  generatedAt: string;
  currency: string;
  company: {
    name: string;
    logo?: string | null;
    legalName?: string | null;
    ice?: string | null;
    taxIdentifier?: string | null;
    address?: string | null;
    city?: string | null;
    phone?: string | null;
    email?: string | null;
  };
  party: {
    name: string;
    legalName?: string | null;
    ice?: string | null;
    address?: string | null;
    city?: string | null;
    email?: string | null;
  };
  rows: Array<{
    number: string;
    issueDate: string;
    dueDate: string | null;
    status: string;
    total: number;
    paid: number;
    balance: number;
  }>;
  payments: Array<{
    reference: string;
    paymentDate: string;
    amount: number;
    method: string | null;
  }>;
  totalInvoiced: number;
  totalPaid: number;
  balance: number;
}

const styles = StyleSheet.create({
  page: { padding: 36, fontSize: 8.5, color: "#0F172A", fontFamily: "Helvetica" },
  header: { flexDirection: "row", justifyContent: "space-between", marginBottom: 20 },
  brand: { fontSize: 15, fontWeight: "bold", color: "#0066FF" },
  logo: { width: 42, height: 42, objectFit: "contain", marginBottom: 6 },
  muted: { color: "#64748B" },
  title: { fontSize: 16, fontWeight: "bold", textAlign: "right" },
  subtitle: { fontSize: 9, textAlign: "right", color: "#64748B" },
  party: { marginBottom: 14 },
  blockTitle: {
    fontSize: 7.5,
    color: "#64748B",
    textTransform: "uppercase",
    marginBottom: 3,
  },
  summary: { flexDirection: "row", gap: 8, marginBottom: 16 },
  tile: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 4,
    padding: 8,
  },
  tileLabel: { fontSize: 7, color: "#64748B", textTransform: "uppercase" },
  tileValue: { fontSize: 12, fontWeight: "bold", marginTop: 3 },
  headRow: {
    flexDirection: "row",
    backgroundColor: "#F1F5F9",
    paddingVertical: 5,
    paddingHorizontal: 4,
    fontWeight: "bold",
    fontSize: 7.5,
  },
  row: {
    flexDirection: "row",
    borderBottomWidth: 0.5,
    borderBottomColor: "#E2E8F0",
    paddingVertical: 4,
    paddingHorizontal: 4,
  },
  number: { width: "20%" },
  date: { width: "14%" },
  due: { width: "14%" },
  status: { width: "18%" },
  money: { width: "11.33%", textAlign: "right" },
  section: { fontSize: 10, fontWeight: "bold", marginTop: 16, marginBottom: 6 },
  footer: { position: "absolute", bottom: 24, left: 36, right: 36, fontSize: 7, color: "#64748B" },
});

const STATUS_LABELS: Record<string, { fr: string; en: string }> = {
  DRAFT: { fr: "Brouillon", en: "Draft" },
  SENT: { fr: "Envoyée", en: "Sent" },
  PARTIALLY_PAID: { fr: "Partiellement payée", en: "Partially paid" },
  PAID: { fr: "Payée", en: "Paid" },
  OVERDUE: { fr: "En retard", en: "Overdue" },
  CANCELLED: { fr: "Annulée", en: "Cancelled" },
};

function money(value: number, currency: string) {
  return `${value.toFixed(2)} ${currency}`;
}

export function StatementPdf({ payload }: { payload: StatementPdfPayload }) {
  const fr = payload.language === "fr";
  const label = (status: string) =>
    STATUS_LABELS[status]?.[payload.language] ?? status;

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <View>
            {payload.company.logo ? (
              <PdfImage src={payload.company.logo} style={styles.logo} />
            ) : null}
            <Text style={styles.brand}>{payload.company.name}</Text>
            {payload.company.legalName ? (
              <Text style={styles.muted}>{payload.company.legalName}</Text>
            ) : null}
            {payload.company.address ? (
              <Text style={styles.muted}>{payload.company.address}</Text>
            ) : null}
            {payload.company.city ? (
              <Text style={styles.muted}>{payload.company.city}</Text>
            ) : null}
            {payload.company.phone ? (
              <Text style={styles.muted}>{payload.company.phone}</Text>
            ) : null}
            {payload.company.email ? (
              <Text style={styles.muted}>{payload.company.email}</Text>
            ) : null}
          </View>
          <View>
            <Text style={styles.title}>
              {fr ? "RELEVÉ DE COMPTE" : "STATEMENT OF ACCOUNT"}
            </Text>
            <Text style={styles.subtitle}>
              {fr ? "Généré le" : "Generated"} {payload.generatedAt}
            </Text>
          </View>
        </View>

        <View style={styles.party}>
          <Text style={styles.blockTitle}>{fr ? "Client" : "Client"}</Text>
          <Text style={{ fontSize: 11, fontWeight: "bold" }}>{payload.party.name}</Text>
          {payload.party.legalName ? <Text>{payload.party.legalName}</Text> : null}
          {payload.party.address ? (
            <Text style={styles.muted}>{payload.party.address}</Text>
          ) : null}
          {payload.party.city ? (
            <Text style={styles.muted}>{payload.party.city}</Text>
          ) : null}
          {payload.party.ice ? (
            <Text style={styles.muted}>ICE {payload.party.ice}</Text>
          ) : null}
          {payload.party.email ? (
            <Text style={styles.muted}>{payload.party.email}</Text>
          ) : null}
        </View>

        <View style={styles.summary}>
          <View style={styles.tile}>
            <Text style={styles.tileLabel}>{fr ? "Total facturé" : "Invoiced"}</Text>
            <Text style={styles.tileValue}>
              {money(payload.totalInvoiced, payload.currency)}
            </Text>
          </View>
          <View style={styles.tile}>
            <Text style={styles.tileLabel}>{fr ? "Total payé" : "Paid"}</Text>
            <Text style={styles.tileValue}>
              {money(payload.totalPaid, payload.currency)}
            </Text>
          </View>
          <View style={styles.tile}>
            <Text style={styles.tileLabel}>{fr ? "Solde" : "Balance"}</Text>
            <Text
              style={[
                styles.tileValue,
                { color: payload.balance > 0 ? "#EF4444" : "#10B981" },
              ]}
            >
              {money(payload.balance, payload.currency)}
            </Text>
          </View>
        </View>

        <View style={styles.headRow}>
          <Text style={styles.number}>{fr ? "Facture" : "Invoice"}</Text>
          <Text style={styles.date}>{fr ? "Émise" : "Issued"}</Text>
          <Text style={styles.due}>{fr ? "Échéance" : "Due"}</Text>
          <Text style={styles.status}>{fr ? "Statut" : "Status"}</Text>
          <Text style={styles.money}>Total</Text>
          <Text style={styles.money}>{fr ? "Payé" : "Paid"}</Text>
          <Text style={styles.money}>{fr ? "Solde" : "Balance"}</Text>
        </View>

        {payload.rows.map((row) => (
          <View key={row.number} style={styles.row}>
            <Text style={styles.number}>{row.number}</Text>
            <Text style={styles.date}>{row.issueDate}</Text>
            <Text style={styles.due}>{row.dueDate ?? "—"}</Text>
            <Text style={styles.status}>{label(row.status)}</Text>
            <Text style={styles.money}>{money(row.total, payload.currency)}</Text>
            <Text style={styles.money}>{money(row.paid, payload.currency)}</Text>
            <Text style={styles.money}>{money(row.balance, payload.currency)}</Text>
          </View>
        ))}

        {payload.payments.length > 0 ? (
          <>
            <Text style={styles.section}>
              {fr ? "Paiements hors facture" : "Payments outside invoices"}
            </Text>
            <View style={styles.headRow}>
              <Text style={{ width: "40%" }}>{fr ? "Référence" : "Reference"}</Text>
              <Text style={{ width: "24%" }}>{fr ? "Date" : "Date"}</Text>
              <Text style={{ width: "20%" }}>{fr ? "Moyen" : "Method"}</Text>
              <Text style={{ width: "16%", textAlign: "right" }}>
                {fr ? "Montant" : "Amount"}
              </Text>
            </View>
            {payload.payments.map((payment) => (
              <View key={payment.reference} style={styles.row}>
                <Text style={{ width: "40%" }}>{payment.reference}</Text>
                <Text style={{ width: "24%" }}>{payment.paymentDate}</Text>
                <Text style={{ width: "20%" }}>{payment.method ?? "—"}</Text>
                <Text style={{ width: "16%", textAlign: "right" }}>
                  {money(payment.amount, payload.currency)}
                </Text>
              </View>
            ))}
          </>
        ) : null}

        <Text style={styles.footer}>
          {fr
            ? "Relevé généré automatiquement. Les montants sont exprimés dans la devise indiquée."
            : "Automatically generated statement. Amounts are shown in the stated currency."}
        </Text>
      </Page>
    </Document>
  );
}
