import { Document, Image, Page, StyleSheet, Text, View } from "@react-pdf/renderer";

type PdfDocumentProps = {
  document: {
    document_type: string;
    document_number: string;
    client_name: string;
    client_email?: string | null;
    client_phone?: string | null;
    client_address?: string | null;
    client_details?: string | null;
    document_date: string;
    due_date?: string | null;
    rfq_number?: string | null;
    purchase_order_number?: string | null;
    validity?: string | null;
    status?: string | null;
    subtotal_cents: number;
    vat_amount_cents: number;
    total_cents: number;
    delivery_note?: string | null;
    notes?: string | null;
    items: Array<{ id: string; description: string; quantity: number; unit: string; unitPriceCents: number; lineTotalCents: number }>;
    letterhead_templates?: {
      company_name?: string | null;
      reg_no?: string | null;
      vat_number?: string | null;
      csd_number?: string | null;
      address?: string | null;
      email?: string | null;
      phone?: string | null;
      website?: string | null;
      logo_url?: string | null;
      banking_details?: Record<string, string>;
    } | null;
    document_title?: string | null;
  };
};

const accent = "#F59E0B";
const slate = "#0f172a";
const muted = "#64748b";

const styles = StyleSheet.create({
  page: { padding: "28 32 46", fontSize: 9, color: slate, fontFamily: "Helvetica", backgroundColor: "#ffffff" },
  header: { flexDirection: "row", justifyContent: "space-between", gap: 18, borderBottom: "1 solid #d9e2ec", paddingBottom: 14 },
  issuer: { flexDirection: "row", gap: 10, width: "58%" },
  logo: { width: 58, height: 58, objectFit: "contain" },
  companyName: { fontSize: 15, fontWeight: 700, color: slate, marginBottom: 5 },
  metaLine: { color: "#334155", lineHeight: 1.35 },
  documentPanel: { width: "36%", borderLeft: `3 solid ${accent}`, backgroundColor: "#f8fafc", padding: 10 },
  title: { fontSize: 20, fontWeight: 700, color: slate, textTransform: "uppercase", marginBottom: 8 },
  detailRow: { flexDirection: "row", justifyContent: "space-between", gap: 8, marginBottom: 3 },
  detailLabel: { color: muted, textTransform: "uppercase", fontSize: 7.5 },
  detailValue: { fontWeight: 700, textAlign: "right", maxWidth: "58%" },
  clientPanel: { marginTop: 14, backgroundColor: "#f8fafc", border: "1 solid #e2e8f0", borderLeft: `3 solid ${accent}`, padding: 12 },
  sectionTitle: { color: muted, fontSize: 8, fontWeight: 700, textTransform: "uppercase", marginBottom: 6 },
  clientName: { fontSize: 13, fontWeight: 700, marginBottom: 4 },
  table: { marginTop: 14, border: "1 solid #d9e2ec" },
  tableHeader: { flexDirection: "row", backgroundColor: slate, color: "#ffffff", fontSize: 8, fontWeight: 700, textTransform: "uppercase" },
  row: { flexDirection: "row", borderTop: "1 solid #e2e8f0", minHeight: 27 },
  cell: { padding: "7 7" },
  descriptionCell: { width: "47%" },
  qtyCell: { width: "10%", textAlign: "right" },
  unitCell: { width: "12%" },
  moneyCell: { width: "15.5%", textAlign: "right" },
  summaryArea: { marginTop: 14, flexDirection: "row", justifyContent: "space-between", gap: 16 },
  notes: { width: "57%" },
  totals: { width: "38%", border: "1 solid #e2e8f0" },
  totalLine: { flexDirection: "row", justifyContent: "space-between", padding: "7 9", borderBottom: "1 solid #e2e8f0" },
  grandTotal: { backgroundColor: slate, color: "#ffffff", fontSize: 12, fontWeight: 700, borderBottom: "0 solid #ffffff" },
  bankingPanel: { marginTop: 12, padding: 10, backgroundColor: "#fffbeb", border: `1 solid ${accent}`, borderLeft: `3 solid ${accent}` },
  bankingGrid: { marginTop: 4, flexDirection: "row", flexWrap: "wrap", gap: 6 },
  bankingItem: { width: "48%", marginTop: 5 },
  bankingLabel: { color: muted, fontSize: 7.5, fontWeight: 700, textTransform: "uppercase", marginBottom: 2 },
  bankingValue: { color: slate, fontSize: 9.5, fontWeight: 700 },
  signature: { marginTop: 18, paddingTop: 12, borderTop: "1 solid #cbd5e1", width: "46%" },
  footer: {
    position: "absolute",
    bottom: 22,
    left: 32,
    right: 32,
    flexDirection: "row",
    justifyContent: "space-between",
    borderTop: "1 solid #e2e8f0",
    paddingTop: 8,
    color: muted,
    fontSize: 8
  }
});

function money(cents: number) {
  return `R ${(Number(cents || 0) / 100).toFixed(2)}`;
}

function formatDate(value?: string | null) {
  if (!value) return "";
  return value;
}

function documentTitle(document: PdfDocumentProps["document"]) {
  if (document.document_title) return document.document_title;
  if (document.document_type === "invoice") return "Invoice";
  return "Quotation";
}

function compact(values: Array<string | null | undefined>) {
  return values.map((value) => value?.trim()).filter(Boolean) as string[];
}

const bankingLabels: Record<string, string> = {
  bank: "Bank",
  account_name: "Account Name",
  account_number: "Account Number",
  branch_code: "Branch Code"
};

const bankingOrder = ["bank", "account_name", "account_number", "branch_code"];

function bankingRows(details?: Record<string, string>) {
  if (!details) return [];
  const rows = Object.entries(details)
    .filter((entry): entry is [string, string] => typeof entry[1] === "string" && entry[1].trim().length > 0)
    .map(([key, value]) => ({
      key,
      label: bankingLabels[key] ?? key.replace(/_/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase()),
      value: value.trim()
    }));
  return rows.sort((a, b) => {
    const aIndex = bankingOrder.indexOf(a.key);
    const bIndex = bankingOrder.indexOf(b.key);
    if (aIndex === -1 && bIndex === -1) return a.label.localeCompare(b.label);
    if (aIndex === -1) return 1;
    if (bIndex === -1) return -1;
    return aIndex - bIndex;
  });
}

function Detail({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null;
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
  );
}

function Header({ document }: PdfDocumentProps) {
  const issuer = document.letterhead_templates;
  const issuerNumbers = compact([
    issuer?.reg_no ? `Reg: ${issuer.reg_no}` : null,
    issuer?.vat_number ? `VAT: ${issuer.vat_number}` : null,
    issuer?.csd_number ? `CSD: ${issuer.csd_number}` : null
  ]);
  return (
    <View style={styles.header}>
      <View style={styles.issuer}>
        {/* eslint-disable-next-line jsx-a11y/alt-text */}
        {issuer?.logo_url ? <Image src={issuer.logo_url} style={styles.logo} /> : null}
        <View>
          <Text style={styles.companyName}>{issuer?.company_name ?? "Quote Forge"}</Text>
          {issuerNumbers.length > 0 ? <Text style={styles.metaLine}>{issuerNumbers.join("  |  ")}</Text> : null}
          {issuer?.address ? <Text style={styles.metaLine}>{issuer.address}</Text> : null}
          {compact([issuer?.email, issuer?.phone, issuer?.website]).length > 0 ? <Text style={styles.metaLine}>{compact([issuer?.email, issuer?.phone, issuer?.website]).join("  |  ")}</Text> : null}
        </View>
      </View>
      <View style={styles.documentPanel}>
        <Text style={styles.title}>{documentTitle(document)}</Text>
        <Detail label="Number" value={document.document_number} />
        <Detail label="RFQ" value={document.rfq_number} />
        <Detail label="PO" value={document.purchase_order_number} />
        <Detail label="Date" value={formatDate(document.document_date)} />
        <Detail label={document.document_type === "invoice" ? "Due" : "Validity"} value={document.document_type === "invoice" ? formatDate(document.due_date) : document.validity} />
        <Detail label="Status" value={document.status} />
      </View>
    </View>
  );
}

function ClientBlock({ document }: PdfDocumentProps) {
  const lines = compact([
    document.client_email,
    document.client_phone,
    document.client_address,
    document.rfq_number ? `Reference: ${document.rfq_number}` : null,
    document.client_details
  ]);
  return (
    <View style={styles.clientPanel} wrap={false}>
      <Text style={styles.sectionTitle}>{document.document_type === "invoice" ? "Bill To" : "Prepared For"}</Text>
      <Text style={styles.clientName}>{document.client_name}</Text>
      {lines.map((line) => (
        <Text style={styles.metaLine} key={line}>{line}</Text>
      ))}
    </View>
  );
}

function TableHeader() {
  return (
    <View style={styles.tableHeader} fixed>
      <Text style={[styles.cell, styles.descriptionCell]}>Description</Text>
      <Text style={[styles.cell, styles.qtyCell]}>Qty</Text>
      <Text style={[styles.cell, styles.unitCell]}>Unit</Text>
      <Text style={[styles.cell, styles.moneyCell]}>Unit Price</Text>
      <Text style={[styles.cell, styles.moneyCell]}>Total</Text>
    </View>
  );
}

function LineRow({ item }: { item: PdfDocumentProps["document"]["items"][number] }) {
  return (
    <View style={styles.row} wrap={false}>
      <Text style={[styles.cell, styles.descriptionCell]}>{item.description}</Text>
      <Text style={[styles.cell, styles.qtyCell]}>{item.quantity}</Text>
      <Text style={[styles.cell, styles.unitCell]}>{item.unit}</Text>
      <Text style={[styles.cell, styles.moneyCell]}>{money(item.unitPriceCents)}</Text>
      <Text style={[styles.cell, styles.moneyCell]}>{money(item.lineTotalCents)}</Text>
    </View>
  );
}

function Footer({ document }: PdfDocumentProps) {
  return (
    <View style={styles.footer} fixed>
      <Text>{document.letterhead_templates?.company_name ?? "Quote Forge"} | {document.document_number}</Text>
      <Text render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`} />
    </View>
  );
}

function FinalSummary({ document }: PdfDocumentProps) {
  const issuer = document.letterhead_templates;
  const banking = bankingRows(issuer?.banking_details);
  return (
    <>
      <View style={styles.summaryArea} wrap={false}>
        <View style={styles.notes}>
          <Text style={styles.sectionTitle}>Delivery And Notes</Text>
          {document.delivery_note ? <Text style={styles.metaLine}>{document.delivery_note}</Text> : null}
          {document.notes ? <Text style={styles.metaLine}>{document.notes}</Text> : null}
        </View>
        <View style={styles.totals}>
          <View style={styles.totalLine}><Text>Subtotal</Text><Text>{money(document.subtotal_cents)}</Text></View>
          <View style={styles.totalLine}><Text>VAT</Text><Text>{money(document.vat_amount_cents)}</Text></View>
          <View style={[styles.totalLine, styles.grandTotal]}><Text>Total</Text><Text>{money(document.total_cents)}</Text></View>
        </View>
      </View>
      {banking.length > 0 ? (
        <View style={styles.bankingPanel} wrap={false}>
          <Text style={styles.sectionTitle}>Payment Details</Text>
          <View style={styles.bankingGrid}>
            {banking.map((row) => (
              <View style={styles.bankingItem} key={row.key}>
                <Text style={styles.bankingLabel}>{row.label}</Text>
                <Text style={styles.bankingValue}>{row.value}</Text>
              </View>
            ))}
          </View>
        </View>
      ) : null}
      <View style={styles.signature} wrap={false}>
        <Text>Authorised signature</Text>
      </View>
    </>
  );
}

function chunkItems(items: PdfDocumentProps["document"]["items"]) {
  const firstPageRows = 11;
  const laterPageRows = 20;
  const pages: Array<typeof items> = [items.slice(0, firstPageRows)];
  for (let index = firstPageRows; index < items.length; index += laterPageRows) {
    pages.push(items.slice(index, index + laterPageRows));
  }
  return pages.length > 0 ? pages : [[]];
}

export function QuoteForgePdfDocument({ document }: PdfDocumentProps) {
  const itemPages = chunkItems(document.items);
  return (
    <Document title={`${documentTitle(document)} ${document.document_number}`}>
      {itemPages.map((pageItems, pageIndex) => (
        <Page key={`${document.document_number}-${pageIndex}`} size="A4" style={styles.page}>
          <Header document={document} />
          {pageIndex === 0 ? <ClientBlock document={document} /> : null}
          <View style={styles.table}>
            <TableHeader />
            {pageItems.map((item) => <LineRow item={item} key={item.id} />)}
          </View>
          {pageIndex === itemPages.length - 1 ? <FinalSummary document={document} /> : null}
          <Footer document={document} />
        </Page>
      ))}
    </Document>
  );
}
