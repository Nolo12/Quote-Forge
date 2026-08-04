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
      layout_variant?: "classic" | "executive" | "tender" | "compact" | string | null;
      theme_accent_color?: string | null;
      quotation_terms_text?: string | null;
      invoice_terms_text?: string | null;
      pro_forma_terms_text?: string | null;
      footer_text?: string | null;
    } | null;
    document_title?: string | null;
  };
};

const defaultAccent = "#F59E0B";
const slate = "#0f172a";
const muted = "#64748b";

const styles = StyleSheet.create({
  page: { padding: "28 32 46", fontSize: 9, color: slate, fontFamily: "Helvetica", backgroundColor: "#ffffff" },
  compactPage: { padding: "24 28 42", fontSize: 8.5 },
  executiveBand: { marginBottom: 12, padding: "10 12", backgroundColor: slate, color: "#ffffff", flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  executiveBandTitle: { fontSize: 22, fontWeight: 700, textTransform: "uppercase", color: "#ffffff" },
  executiveBandNumber: { fontSize: 9, color: "#cbd5e1", textAlign: "right" },
  executiveLogo: { width: 58, height: 58, objectFit: "contain" },
  executiveIdentity: { marginBottom: 12, padding: "10 12", backgroundColor: "#f8fafc", borderBottom: "1 solid #e2e8f0" },
  tenderFrame: { flexDirection: "row", gap: 14, borderBottom: "1 solid #d9e2ec", paddingBottom: 14 },
  tenderSideRail: { width: "28%", padding: 10, backgroundColor: "#f8fafc", borderRight: `4 solid ${defaultAccent}` },
  tenderLogo: { width: 78, height: 78, objectFit: "contain", marginBottom: 10 },
  tenderMain: { width: "68%" },
  tenderBadge: { marginBottom: 8, padding: "5 8", alignSelf: "flex-start", backgroundColor: "#fffbeb", color: slate, fontSize: 8, fontWeight: 700, textTransform: "uppercase" },
  tenderTitle: { fontSize: 24, fontWeight: 700, textTransform: "uppercase", marginBottom: 8 },
  header: { flexDirection: "row", justifyContent: "space-between", gap: 18, borderBottom: "1 solid #d9e2ec", paddingBottom: 14 },
  executiveHeader: { backgroundColor: "#f8fafc", padding: 12, borderBottom: "0 solid #ffffff" },
  tenderHeader: { borderTop: `4 solid ${defaultAccent}`, paddingTop: 10 },
  compactHeader: { paddingBottom: 8, gap: 10 },
  compactMasthead: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", borderBottom: "1 solid #d9e2ec", paddingBottom: 10 },
  compactTitleBlock: { width: "42%" },
  compactIdentityBlock: { width: "42%" },
  compactLogoRight: { width: 58, height: 58, objectFit: "contain", alignSelf: "flex-end", marginBottom: 4 },
  issuer: { flexDirection: "row", gap: 12, width: "62%" },
  compactIssuer: { width: "70%", gap: 8 },
  logo: { width: 96, height: 96, objectFit: "contain" },
  compactLogo: { width: 56, height: 56 },
  companyName: { fontSize: 15, fontWeight: 700, color: slate, marginBottom: 5 },
  executiveCompanyName: { fontSize: 17 },
  compactCompanyName: { fontSize: 12, marginBottom: 3 },
  metaLine: { color: "#334155", lineHeight: 1.35 },
  documentPanel: { width: "32%", borderLeft: `3 solid ${defaultAccent}`, backgroundColor: "#f8fafc", padding: 10 },
  executiveDocumentPanel: { backgroundColor: slate, color: "#ffffff", borderLeft: `3 solid ${defaultAccent}` },
  tenderDocumentPanel: { backgroundColor: "#fffbeb" },
  compactDocumentPanel: { width: "26%", padding: 7, backgroundColor: "#ffffff", borderLeft: "0 solid #ffffff", borderTop: `3 solid ${defaultAccent}` },
  title: { fontSize: 20, fontWeight: 700, color: slate, textTransform: "uppercase", marginBottom: 8 },
  executiveTitle: { color: "#ffffff" },
  compactTitle: { fontSize: 17, marginBottom: 6 },
  detailRow: { flexDirection: "row", justifyContent: "space-between", gap: 8, marginBottom: 3 },
  detailLabel: { color: muted, textTransform: "uppercase", fontSize: 7.5 },
  executiveDetailLabel: { color: "#cbd5e1" },
  detailValue: { fontWeight: 700, textAlign: "right", maxWidth: "58%" },
  clientPanel: { marginTop: 14, backgroundColor: "#f8fafc", border: "1 solid #e2e8f0", borderLeft: `3 solid ${defaultAccent}`, padding: 12 },
  executiveClientPanel: { backgroundColor: "#ffffff", border: "1 solid #cbd5e1", borderLeft: "0 solid #ffffff", borderTop: `3 solid ${defaultAccent}` },
  tenderClientPanel: { backgroundColor: "#fffbeb" },
  compactClientPanel: { marginTop: 10, padding: 9, backgroundColor: "#ffffff", border: "0 solid #ffffff", borderBottom: "1 solid #cbd5e1", borderLeft: "0 solid #ffffff" },
  sectionTitle: { color: muted, fontSize: 8, fontWeight: 700, textTransform: "uppercase", marginBottom: 6 },
  clientName: { fontSize: 13, fontWeight: 700, marginBottom: 4 },
  table: { marginTop: 14, border: "1 solid #d9e2ec" },
  executiveTable: { border: "0 solid #ffffff", borderTop: `3 solid ${defaultAccent}` },
  tenderTable: { border: "1 solid #fcd34d" },
  compactTable: { marginTop: 10, border: "0 solid #ffffff", borderTop: "1 solid #0f172a" },
  tableHeader: { flexDirection: "row", backgroundColor: slate, color: "#ffffff", fontSize: 8, fontWeight: 700, textTransform: "uppercase" },
  executiveTableHeader: { backgroundColor: "#1e293b" },
  tenderTableHeader: { color: slate },
  compactTableHeader: { backgroundColor: "#ffffff", color: slate, borderBottom: "1 solid #0f172a" },
  row: { flexDirection: "row", borderTop: "1 solid #e2e8f0", minHeight: 27 },
  executiveRow: { borderTop: "1 solid #cbd5e1" },
  tenderRow: { backgroundColor: "#fffbeb" },
  compactRow: { minHeight: 23 },
  cell: { padding: "7 7" },
  compactCell: { padding: "5 6" },
  descriptionCell: { width: "47%" },
  qtyCell: { width: "10%", textAlign: "right" },
  unitCell: { width: "12%" },
  moneyCell: { width: "15.5%", textAlign: "right" },
  summaryArea: { marginTop: 14, flexDirection: "row", justifyContent: "space-between", gap: 16 },
  executiveSummaryArea: { marginTop: 16, paddingTop: 10, borderTop: "1 solid #cbd5e1" },
  tenderSummaryArea: { marginTop: 16, padding: 10, backgroundColor: "#f8fafc" },
  compactSummaryArea: { marginTop: 10, gap: 10 },
  notes: { width: "57%" },
  tenderNotes: { width: "52%" },
  compactNotes: { width: "54%" },
  totals: { width: "38%", border: "1 solid #e2e8f0" },
  executiveTotals: { border: "0 solid #ffffff", borderTop: `3 solid ${defaultAccent}` },
  tenderTotals: { backgroundColor: "#ffffff", border: `1 solid ${defaultAccent}` },
  compactTotals: { width: "40%", border: "0 solid #ffffff", borderTop: "1 solid #0f172a" },
  totalLine: { flexDirection: "row", justifyContent: "space-between", padding: "7 9", borderBottom: "1 solid #e2e8f0" },
  grandTotal: { backgroundColor: slate, color: "#ffffff", fontSize: 12, fontWeight: 700, borderBottom: "0 solid #ffffff" },
  tenderGrandTotal: { color: slate },
  compactGrandTotal: { backgroundColor: "#ffffff", color: slate, borderTop: "1 solid #0f172a" },
  bankingPanel: { marginTop: 12, padding: 10, backgroundColor: "#fffbeb", border: `1 solid ${defaultAccent}`, borderLeft: `3 solid ${defaultAccent}` },
  executiveBankingPanel: { backgroundColor: "#f8fafc", borderLeft: "0 solid #ffffff", borderTop: `3 solid ${defaultAccent}` },
  tenderBankingPanel: { backgroundColor: "#ffffff" },
  compactBankingPanel: { backgroundColor: "#ffffff", border: "0 solid #ffffff", borderLeft: `2 solid ${defaultAccent}` },
  bankingGrid: { marginTop: 4, flexDirection: "row", flexWrap: "wrap", gap: 6 },
  bankingItem: { width: "48%", marginTop: 5 },
  bankingLabel: { color: muted, fontSize: 7.5, fontWeight: 700, textTransform: "uppercase", marginBottom: 2 },
  bankingValue: { color: slate, fontSize: 9.5, fontWeight: 700 },
  signature: { marginTop: 18, paddingTop: 12, borderTop: "1 solid #cbd5e1", width: "46%" },
  termsPanel: { marginTop: 12, paddingTop: 8, borderTop: "1 solid #e2e8f0" },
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

function layoutVariant(document: PdfDocumentProps["document"]) {
  const variant = document.letterhead_templates?.layout_variant;
  return variant === "executive" || variant === "tender" || variant === "compact" ? variant : "classic";
}

function accentFor(document: PdfDocumentProps["document"]) {
  const accent = document.letterhead_templates?.theme_accent_color;
  return accent && /^#[0-9A-Fa-f]{6}$/.test(accent) ? accent : defaultAccent;
}

function termsFor(document: PdfDocumentProps["document"]) {
  const issuer = document.letterhead_templates;
  const title = documentTitle(document).toLowerCase();
  if (title.includes("pro forma")) return issuer?.pro_forma_terms_text;
  if (document.document_type === "invoice") return issuer?.invoice_terms_text;
  return issuer?.quotation_terms_text;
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

function Detail({ label, value, variant }: { label: string; value?: string | null; variant: ReturnType<typeof layoutVariant> }) {
  if (!value) return null;
  return (
    <View style={styles.detailRow}>
      <Text style={[styles.detailLabel, ...(variant === "executive" ? [styles.executiveDetailLabel] : [])]}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
  );
}

function issuerNumbersFor(issuer: PdfDocumentProps["document"]["letterhead_templates"]) {
  return compact([
    issuer?.reg_no ? `Reg: ${issuer.reg_no}` : null,
    issuer?.vat_number ? `VAT: ${issuer.vat_number}` : null,
    issuer?.csd_number ? `CSD: ${issuer.csd_number}` : null
  ]);
}

function CompanyText({ issuer, variant }: { issuer: PdfDocumentProps["document"]["letterhead_templates"]; variant: ReturnType<typeof layoutVariant> }) {
  const issuerNumbers = issuerNumbersFor(issuer);
  return (
    <View>
      <Text style={[styles.companyName, ...(variant === "executive" ? [styles.executiveCompanyName] : []), ...(variant === "compact" ? [styles.compactCompanyName] : [])]}>{issuer?.company_name ?? "Quote Forge"}</Text>
      {issuerNumbers.length > 0 ? <Text style={styles.metaLine}>{issuerNumbers.join("  |  ")}</Text> : null}
      {issuer?.address ? <Text style={styles.metaLine}>{issuer.address}</Text> : null}
      {compact([issuer?.email, issuer?.phone, issuer?.website]).length > 0 ? <Text style={styles.metaLine}>{compact([issuer?.email, issuer?.phone, issuer?.website]).join("  |  ")}</Text> : null}
    </View>
  );
}

function IssuerBlock({ issuer, variant }: { issuer: NonNullable<PdfDocumentProps["document"]["letterhead_templates"]> | null | undefined; variant: ReturnType<typeof layoutVariant> }) {
  return (
    <View style={[styles.issuer, ...(variant === "compact" ? [styles.compactIssuer] : [])]}>
      {/* eslint-disable-next-line jsx-a11y/alt-text */}
      {issuer?.logo_url ? <Image src={issuer.logo_url} style={[styles.logo, ...(variant === "compact" ? [styles.compactLogo] : [])]} /> : null}
      <CompanyText issuer={issuer} variant={variant} />
    </View>
  );
}

function DocumentPanel({ document, variant }: { document: PdfDocumentProps["document"]; variant: ReturnType<typeof layoutVariant> }) {
  const accent = accentFor(document);
  return (
    <View style={[styles.documentPanel, { borderLeft: `3 solid ${accent}` }, ...(variant === "executive" ? [{ ...styles.executiveDocumentPanel, borderLeft: `3 solid ${accent}` }] : []), ...(variant === "tender" ? [styles.tenderDocumentPanel] : []), ...(variant === "compact" ? [styles.compactDocumentPanel] : [])]}>
      <Text style={[styles.title, ...(variant === "executive" ? [styles.executiveTitle] : []), ...(variant === "compact" ? [styles.compactTitle] : [])]}>{documentTitle(document)}</Text>
      <Detail label="Number" value={document.document_number} variant={variant} />
      <Detail label="RFQ" value={document.rfq_number} variant={variant} />
      <Detail label="PO" value={document.purchase_order_number} variant={variant} />
      <Detail label="Date" value={formatDate(document.document_date)} variant={variant} />
      <Detail label={document.document_type === "invoice" ? "Due" : "Validity"} value={document.document_type === "invoice" ? formatDate(document.due_date) : document.validity} variant={variant} />
      <Detail label="Status" value={document.status} variant={variant} />
    </View>
  );
}

function HeaderContent({ document }: PdfDocumentProps) {
  const issuer = document.letterhead_templates;
  const variant = layoutVariant(document);
  const accent = accentFor(document);
  if (variant === "executive") {
    return (
      <>
        <View style={[styles.executiveBand, { borderBottom: `3 solid ${accent}` }]}>
          {/* eslint-disable-next-line jsx-a11y/alt-text */}
          {issuer?.logo_url ? <Image src={issuer.logo_url} style={styles.executiveLogo} /> : <Text />}
          <Text style={styles.executiveBandTitle}>{documentTitle(document)}</Text>
          <Text style={styles.executiveBandNumber}>{document.document_number}</Text>
        </View>
        <View style={styles.executiveIdentity}>
          <CompanyText issuer={issuer} variant={variant} />
        </View>
        <View style={[styles.header, styles.executiveHeader]}>
          <View style={{ width: "62%" }}>
            <Text style={styles.sectionTitle}>Executive Submission</Text>
            <Text style={styles.metaLine}>Prepared with company-specific letterhead, terms and sender identity.</Text>
          </View>
          <DocumentPanel document={document} variant={variant} />
        </View>
      </>
    );
  }
  if (variant === "tender") {
    return (
      <View style={styles.tenderFrame}>
        <View style={[styles.tenderSideRail, { borderRight: `4 solid ${accent}` }]}>
          {/* eslint-disable-next-line jsx-a11y/alt-text */}
          {issuer?.logo_url ? <Image src={issuer.logo_url} style={styles.tenderLogo} /> : null}
          <CompanyText issuer={issuer} variant={variant} />
        </View>
        <View style={styles.tenderMain}>
          <Text style={[styles.tenderBadge, { backgroundColor: accent }]}>Tender Submission</Text>
          <Text style={styles.tenderTitle}>{documentTitle(document)}</Text>
          <DocumentPanel document={document} variant={variant} />
        </View>
      </View>
    );
  }
  if (variant === "compact") {
    return (
      <View style={styles.compactMasthead}>
        <View style={styles.compactTitleBlock}>
          <Text style={[styles.title, styles.compactTitle]}>{documentTitle(document)}</Text>
          <Detail label="Number" value={document.document_number} variant={variant} />
          <Detail label="Date" value={formatDate(document.document_date)} variant={variant} />
          <Detail label="RFQ" value={document.rfq_number} variant={variant} />
        </View>
        <View style={styles.compactIdentityBlock}>
          {/* eslint-disable-next-line jsx-a11y/alt-text */}
          {issuer?.logo_url ? <Image src={issuer.logo_url} style={styles.compactLogoRight} /> : null}
          <CompanyText issuer={issuer} variant={variant} />
        </View>
      </View>
    );
  }
  return (
    <View style={styles.header}>
      <IssuerBlock issuer={issuer} variant={variant} />
      <DocumentPanel document={document} variant={variant} />
    </View>
  );
}

function Header({ document }: PdfDocumentProps) {
  return <HeaderContent document={document} />;
}

function ClientBlock({ document }: PdfDocumentProps) {
  const variant = layoutVariant(document);
  const accent = accentFor(document);
  const lines = compact([
    document.client_email,
    document.client_phone,
    document.client_address,
    document.rfq_number ? `Reference: ${document.rfq_number}` : null,
    document.client_details
  ]);
  return (
    <View style={[
      styles.clientPanel,
      { borderLeft: `3 solid ${accent}` },
      ...(variant === "executive" ? [{ ...styles.executiveClientPanel, borderTop: `3 solid ${accent}` }] : []),
      ...(variant === "tender" ? [styles.tenderClientPanel] : []),
      ...(variant === "compact" ? [styles.compactClientPanel] : [])
    ]} wrap={false}>
      <Text style={styles.sectionTitle}>{document.document_type === "invoice" ? "Bill To" : "Prepared For"}</Text>
      <Text style={styles.clientName}>{document.client_name}</Text>
      {lines.map((line) => (
        <Text style={styles.metaLine} key={line}>{line}</Text>
      ))}
    </View>
  );
}

function TableHeader({ document }: PdfDocumentProps) {
  const variant = layoutVariant(document);
  const accent = accentFor(document);
  return (
    <View style={[
      styles.tableHeader,
      ...(variant === "executive" ? [styles.executiveTableHeader] : []),
      ...(variant === "tender" ? [{ ...styles.tenderTableHeader, backgroundColor: accent }] : []),
      ...(variant === "compact" ? [styles.compactTableHeader] : [])
    ]} fixed>
      <Text style={[styles.cell, ...(variant === "compact" ? [styles.compactCell] : []), styles.descriptionCell]}>Description</Text>
      <Text style={[styles.cell, ...(variant === "compact" ? [styles.compactCell] : []), styles.qtyCell]}>Qty</Text>
      <Text style={[styles.cell, ...(variant === "compact" ? [styles.compactCell] : []), styles.unitCell]}>Unit</Text>
      <Text style={[styles.cell, ...(variant === "compact" ? [styles.compactCell] : []), styles.moneyCell]}>Unit Price</Text>
      <Text style={[styles.cell, ...(variant === "compact" ? [styles.compactCell] : []), styles.moneyCell]}>Total</Text>
    </View>
  );
}

function LineRow({ item, document, index }: { item: PdfDocumentProps["document"]["items"][number]; document: PdfDocumentProps["document"]; index: number }) {
  const variant = layoutVariant(document);
  return (
    <View style={[
      styles.row,
      ...(variant === "executive" ? [styles.executiveRow] : []),
      ...(variant === "tender" && index % 2 === 0 ? [styles.tenderRow] : []),
      ...(variant === "compact" ? [styles.compactRow] : [])
    ]} wrap={false}>
      <Text style={[styles.cell, ...(variant === "compact" ? [styles.compactCell] : []), styles.descriptionCell]}>{item.description}</Text>
      <Text style={[styles.cell, ...(variant === "compact" ? [styles.compactCell] : []), styles.qtyCell]}>{item.quantity}</Text>
      <Text style={[styles.cell, ...(variant === "compact" ? [styles.compactCell] : []), styles.unitCell]}>{item.unit}</Text>
      <Text style={[styles.cell, ...(variant === "compact" ? [styles.compactCell] : []), styles.moneyCell]}>{money(item.unitPriceCents)}</Text>
      <Text style={[styles.cell, ...(variant === "compact" ? [styles.compactCell] : []), styles.moneyCell]}>{money(item.lineTotalCents)}</Text>
    </View>
  );
}

function Footer({ document }: PdfDocumentProps) {
  return (
    <View style={styles.footer} fixed>
      <Text>{document.letterhead_templates?.footer_text || document.letterhead_templates?.company_name || "Quote Forge"} | {document.document_number}</Text>
      <Text render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`} />
    </View>
  );
}

function FinalSummary({ document }: PdfDocumentProps) {
  const issuer = document.letterhead_templates;
  const accent = accentFor(document);
  const variant = layoutVariant(document);
  const banking = bankingRows(issuer?.banking_details);
  const terms = termsFor(document);
  return (
    <>
      <View style={[
        styles.summaryArea,
        ...(variant === "executive" ? [styles.executiveSummaryArea] : []),
        ...(variant === "tender" ? [styles.tenderSummaryArea] : []),
        ...(variant === "compact" ? [styles.compactSummaryArea] : [])
      ]} wrap={false}>
        <View style={[
          styles.notes,
          ...(variant === "tender" ? [styles.tenderNotes] : []),
          ...(variant === "compact" ? [styles.compactNotes] : [])
        ]}>
          <Text style={styles.sectionTitle}>Delivery And Notes</Text>
          {document.delivery_note ? <Text style={styles.metaLine}>{document.delivery_note}</Text> : null}
          {document.notes ? <Text style={styles.metaLine}>{document.notes}</Text> : null}
        </View>
        <View style={[
          styles.totals,
          ...(variant === "executive" ? [{ ...styles.executiveTotals, borderTop: `3 solid ${accent}` }] : []),
          ...(variant === "tender" ? [{ ...styles.tenderTotals, border: `1 solid ${accent}` }] : []),
          ...(variant === "compact" ? [styles.compactTotals] : [])
        ]}>
          <View style={styles.totalLine}><Text>Subtotal</Text><Text>{money(document.subtotal_cents)}</Text></View>
          <View style={styles.totalLine}><Text>VAT</Text><Text>{money(document.vat_amount_cents)}</Text></View>
          <View style={[
            styles.totalLine,
            styles.grandTotal,
            ...(variant === "tender" ? [{ ...styles.tenderGrandTotal, backgroundColor: accent }] : []),
            ...(variant === "compact" ? [styles.compactGrandTotal] : [])
          ]}><Text>Total</Text><Text>{money(document.total_cents)}</Text></View>
        </View>
      </View>
      {banking.length > 0 ? (
        <View style={[
          styles.bankingPanel,
          { border: `1 solid ${accent}`, borderLeft: `3 solid ${accent}` },
          ...(variant === "executive" ? [{ ...styles.executiveBankingPanel, border: `1 solid #e2e8f0`, borderTop: `3 solid ${accent}` }] : []),
          ...(variant === "tender" ? [styles.tenderBankingPanel] : []),
          ...(variant === "compact" ? [{ ...styles.compactBankingPanel, borderLeft: `2 solid ${accent}` }] : [])
        ]} wrap={false}>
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
      {terms?.trim() ? (
        <View style={styles.termsPanel} wrap={false}>
          <Text style={styles.sectionTitle}>Terms</Text>
          <Text style={styles.metaLine}>{terms}</Text>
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
  const variant = layoutVariant(document);
  return (
    <Document title={`${documentTitle(document)} ${document.document_number}`}>
      {itemPages.map((pageItems, pageIndex) => (
        <Page key={`${document.document_number}-${pageIndex}`} size="A4" style={[styles.page, ...(variant === "compact" ? [styles.compactPage] : [])]}>
          <Header document={document} />
          {pageIndex === 0 ? <ClientBlock document={document} /> : null}
          <View style={[
            styles.table,
            ...(variant === "executive" ? [{ ...styles.executiveTable, borderTop: `3 solid ${accentFor(document)}` }] : []),
            ...(variant === "tender" ? [styles.tenderTable] : []),
            ...(variant === "compact" ? [styles.compactTable] : [])
          ]}>
            <TableHeader document={document} />
            {pageItems.map((item, index) => <LineRow document={document} index={index} item={item} key={item.id} />)}
          </View>
          {pageIndex === itemPages.length - 1 ? <FinalSummary document={document} /> : null}
          <Footer document={document} />
        </Page>
      ))}
    </Document>
  );
}
