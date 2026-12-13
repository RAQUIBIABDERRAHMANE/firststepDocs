import React from "react";
import { Document, Image as PdfImage, Page, StyleSheet, Text, View } from "@react-pdf/renderer";

export interface InvoicePdfPayload {
  type: "INVOICE" | "QUOTE";
  number: string;
  issueDate: string;
  dueDate: string | null;
  currency: string;
  notes: string | null;
  language: "fr" | "en";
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
    bankName?: string | null;
    rib?: string | null;
  };
  party: {
    name: string;
    legalName?: string | null;
    ice?: string | null;
    address?: string | null;
    city?: string | null;
    email?: string | null;
  } | null;
  lines: Array<{
    description: string;
    quantity: number;
    unitPrice: number;
    taxRate: number;
    lineTotal: number;
  }>;
  subtotal: number;
  taxTotal: number;
  total: number;
  paidAmount: number;
}

const styles = StyleSheet.create({
  page: { padding: 40, fontSize: 9, color: "#0F172A", fontFamily: "Helvetica" },
  header: { flexDirection: "row", justifyContent: "space-between", marginBottom: 24 },
  brand: { fontSize: 16, fontWeight: "bold", color: "#0066FF" },
  logo: { width: 46, height: 46, objectFit: "contain", marginBottom: 6 },
  muted: { color: "#64748B" },
  title: { fontSize: 18, fontWeight: "bold", textAlign: "right" },
  number: { fontSize: 10, textAlign: "right", color: "#64748B" },
  columns: { flexDirection: "row", justifyContent: "space-between", marginBottom: 20 },
  block: { width: "48%" },
  blockTitle: { fontSize: 8, color: "#64748B", marginBottom: 4, textTransform: "uppercase" },
  row: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: "#E2E8F0", paddingVertical: 5 },
  headRow: { flexDirection: "row", backgroundColor: "#F1F5F9", paddingVertical: 6, paddingHorizontal: 4 },
  cellDescription: { width: "46%" },
  cellQty: { width: "12%", textAlign: "right" },
  cellPrice: { width: "18%", textAlign: "right" },
  cellTax: { width: "10%", textAlign: "right" },
  cellTotal: { width: "14%", textAlign: "right" },
  totals: { marginTop: 16, alignItems: "flex-end" },
  totalRow: { flexDirection: "row", width: 220, justifyContent: "space-between", paddingVertical: 2 },
  grandTotal: { borderTopWidth: 1, borderTopColor: "#0F172A", marginTop: 4, paddingTop: 4, fontWeight: "bold" },
  footer: { position: "absolute", bottom: 30, left: 40, right: 40, fontSize: 7, color: "#64748B" },
});

function money(value: number, currency: string) {
  return `${value.toFixed(2)} ${currency}`;
}

export function InvoicePdf({ payload }: { payload: InvoicePdfPayload }) {
  const fr = payload.language === "fr";
  const title = payload.type === "QUOTE" ? (fr ? "DEVIS" : "QUOTE") : fr ? "FACTURE" : "INVOICE";
  const remaining = Math.round((payload.total - payload.paidAmount) * 100) / 100;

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
            {payload.company.phone ? <Text style={styles.muted}>{payload.company.phone}</Text> : null}
            {payload.company.email ? <Text style={styles.muted}>{payload.company.email}</Text> : null}
          </View>
          <View>
            <Text style={styles.title}>{title}</Text>
            <Text style={styles.number}>{payload.number}</Text>
            <Text style={styles.number}>
              {fr ? "Émise le" : "Issued"} {payload.issueDate}
            </Text>
            {payload.dueDate ? (
              <Text style={styles.number}>
                {fr ? "Échéance" : "Due"} {payload.dueDate}
              </Text>
            ) : null}
          </View>
        </View>

        <View style={styles.columns}>
          <View style={styles.block}>
            <Text style={styles.blockTitle}>{fr ? "Émetteur" : "Issuer"}</Text>
            <Text>{payload.company.name}</Text>
            {payload.company.ice ? (
              <Text style={styles.muted}>ICE {payload.company.ice}</Text>
            ) : null}
            {payload.company.taxIdentifier ? (
              <Text style={styles.muted}>IF {payload.company.taxIdentifier}</Text>
            ) : null}
          </View>
          <View style={styles.block}>
            <Text style={styles.blockTitle}>{fr ? "Client" : "Client"}</Text>
            <Text>{payload.party?.name ?? "—"}</Text>
            {payload.party?.legalName ? <Text>{payload.party.legalName}</Text> : null}
            {payload.party?.address ? <Text style={styles.muted}>{payload.party.address}</Text> : null}
            {payload.party?.city ? <Text style={styles.muted}>{payload.party.city}</Text> : null}
            {payload.party?.ice ? <Text style={styles.muted}>ICE {payload.party.ice}</Text> : null}
          </View>
        </View>

        <View style={styles.headRow}>
          <Text style={[styles.cellDescription, { fontWeight: "bold" }]}>
            {fr ? "Description" : "Description"}
          </Text>
          <Text style={[styles.cellQty, { fontWeight: "bold" }]}>Qté</Text>
          <Text style={[styles.cellPrice, { fontWeight: "bold" }]}>
            {fr ? "Prix unitaire" : "Unit price"}
          </Text>
          <Text style={[styles.cellTax, { fontWeight: "bold" }]}>TVA</Text>
          <Text style={[styles.cellTotal, { fontWeight: "bold" }]}>Total</Text>
        </View>

        {payload.lines.map((line, index) => (
          <View key={index} style={styles.row}>
            <Text style={styles.cellDescription}>{line.description}</Text>
            <Text style={styles.cellQty}>{line.quantity}</Text>
            <Text style={styles.cellPrice}>{money(line.unitPrice, payload.currency)}</Text>
            <Text style={styles.cellTax}>{line.taxRate}%</Text>
            <Text style={styles.cellTotal}>{money(line.lineTotal, payload.currency)}</Text>
          </View>
        ))}

        <View style={styles.totals}>
          <View style={styles.totalRow}>
            <Text style={styles.muted}>{fr ? "Sous-total" : "Subtotal"}</Text>
            <Text>{money(payload.subtotal, payload.currency)}</Text>
          </View>
          <View style={styles.totalRow}>
            <Text style={styles.muted}>TVA</Text>
            <Text>{money(payload.taxTotal, payload.currency)}</Text>
          </View>
          <View style={[styles.totalRow, styles.grandTotal]}>
            <Text>{fr ? "Total" : "Total"}</Text>
            <Text>{money(payload.total, payload.currency)}</Text>
          </View>
          {payload.paidAmount > 0 ? (
            <>
              <View style={styles.totalRow}>
                <Text style={styles.muted}>{fr ? "Payé" : "Paid"}</Text>
                <Text>{money(payload.paidAmount, payload.currency)}</Text>
              </View>
              <View style={styles.totalRow}>
                <Text style={styles.muted}>{fr ? "Reste à payer" : "Balance"}</Text>
                <Text>{money(remaining, payload.currency)}</Text>
              </View>
            </>
          ) : null}
        </View>

        {payload.notes ? (
          <View style={{ marginTop: 20 }}>
            <Text style={styles.blockTitle}>{fr ? "Notes" : "Notes"}</Text>
            <Text style={styles.muted}>{payload.notes}</Text>
          </View>
        ) : null}

        <Text style={styles.footer}>
          {payload.company.bankName
            ? `${fr ? "Banque" : "Bank"}: ${payload.company.bankName}`
            : ""}
          {payload.company.rib ? `  •  RIB: ${payload.company.rib}` : ""}
        </Text>
      </Page>
    </Document>
  );
}
