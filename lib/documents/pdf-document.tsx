import { Document, Page, StyleSheet, Text, View } from "@react-pdf/renderer";

type PdfDocumentProps = {
  document: {
    document_type: string;
    document_number: string;
    client_name: string;
    client_address?: string | null;
    document_date: string;
    rfq_number?: string | null;
    purchase_order_number?: string | null;
    subtotal_cents: number;
    vat_amount_cents: number;
    total_cents: number;
    delivery_note?: string | null;
    notes?: string | null;
    items: Array<{ id: string; description: string; quantity: number; unit: string; unitPriceCents: number; lineTotalCents: number }>;
    letterhead_templates?: {
      company_name?: string | null;
      address?: string | null;
      email?: string | null;
      phone?: string | null;
      website?: string | null;
      banking_details?: Record<string, string>;
    } | null;
  };
};

const styles = StyleSheet.create({
  page: { padding: 36, fontSize: 10, color: "#0f172a" },
  header: { flexDirection: "row", justifyContent: "space-between", borderBottom: "1 solid #e2e8f0", paddingBottom: 16 },
  title: { fontSize: 22, fontWeight: 700, textTransform: "uppercase" },
  section: { marginTop: 18 },
  label: { color: "#64748b", fontSize: 9, textTransform: "uppercase" },
  table: { marginTop: 10, border: "1 solid #e2e8f0" },
  row: { flexDirection: "row", borderBottom: "1 solid #e2e8f0" },
  cell: { padding: 7 },
  totalRow: { flexDirection: "row", justifyContent: "flex-end", gap: 18, marginTop: 6 },
  footer: { position: "absolute", bottom: 24, left: 36, right: 36, flexDirection: "row", justifyContent: "space-between", color: "#64748b" }
});

function money(cents: number) {
  return `R ${(cents / 100).toFixed(2)}`;
}

export function QuoteForgePdfDocument({ document }: PdfDocumentProps) {
  const issuer = document.letterhead_templates;
  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <View>
            <Text style={{ fontSize: 16, fontWeight: 700 }}>{issuer?.company_name ?? "Quote Forge"}</Text>
            <Text>{issuer?.address ?? ""}</Text>
            <Text>{[issuer?.email, issuer?.phone, issuer?.website].filter(Boolean).join(" | ")}</Text>
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={styles.title}>{document.document_type}</Text>
            <Text>{document.document_number}</Text>
            <Text>{document.document_date}</Text>
          </View>
        </View>
        <View style={styles.section}>
          <Text style={styles.label}>Client</Text>
          <Text style={{ fontSize: 13, fontWeight: 700 }}>{document.client_name}</Text>
          <Text>{document.client_address ?? ""}</Text>
          <Text>{document.rfq_number ? `RFQ: ${document.rfq_number}` : ""}</Text>
          <Text>{document.purchase_order_number ? `PO: ${document.purchase_order_number}` : ""}</Text>
        </View>
        <View style={styles.table}>
          <View style={[styles.row, { backgroundColor: "#f8fafc", fontWeight: 700 }]}>
            <Text style={[styles.cell, { width: "46%" }]}>Description</Text>
            <Text style={[styles.cell, { width: "12%" }]}>Qty</Text>
            <Text style={[styles.cell, { width: "12%" }]}>Unit</Text>
            <Text style={[styles.cell, { width: "15%" }]}>Price</Text>
            <Text style={[styles.cell, { width: "15%" }]}>Total</Text>
          </View>
          {document.items.map((item) => (
            <View style={styles.row} key={item.id}>
              <Text style={[styles.cell, { width: "46%" }]}>{item.description}</Text>
              <Text style={[styles.cell, { width: "12%" }]}>{item.quantity}</Text>
              <Text style={[styles.cell, { width: "12%" }]}>{item.unit}</Text>
              <Text style={[styles.cell, { width: "15%" }]}>{money(item.unitPriceCents)}</Text>
              <Text style={[styles.cell, { width: "15%" }]}>{money(item.lineTotalCents)}</Text>
            </View>
          ))}
        </View>
        <View style={styles.section}>
          <View style={styles.totalRow}><Text>Subtotal</Text><Text>{money(document.subtotal_cents)}</Text></View>
          <View style={styles.totalRow}><Text>VAT</Text><Text>{money(document.vat_amount_cents)}</Text></View>
          <View style={[styles.totalRow, { fontSize: 14, fontWeight: 700 }]}><Text>Total</Text><Text>{money(document.total_cents)}</Text></View>
        </View>
        <View style={styles.section}>
          <Text style={styles.label}>Delivery and Notes</Text>
          <Text>{document.delivery_note ?? ""}</Text>
          <Text>{document.notes ?? ""}</Text>
        </View>
        <View style={styles.section}>
          <Text style={styles.label}>Banking Details</Text>
          <Text>{issuer?.banking_details ? Object.entries(issuer.banking_details).map(([key, value]) => `${key}: ${value}`).join(" | ") : ""}</Text>
        </View>
        <View style={styles.section}>
          <Text>Authorised signature: ______________________________</Text>
        </View>
        <View style={styles.footer} fixed>
          <Text>Quote Forge</Text>
          <Text render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
}
