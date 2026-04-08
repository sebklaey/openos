/**
 * Generate a professional monthly invoice PDF using jsPDF.
 */
import jsPDF from "jspdf";
import type { Invoice } from "./enterprise-billing";
import { PLANS, ENTERPRISE_PAYMENT_ADDRESS } from "./enterprise-billing";

export function generateInvoicePdf(invoice: Invoice): void {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const pageW = 210;
  const margin = 20;
  const contentW = pageW - margin * 2;
  let y = margin;

  const gray = "#6B7280";
  const dark = "#111827";
  const pink = "#FF2E63";
  const cyan = "#08D9D6";

  // ── Header ──
  doc.setFillColor(11, 13, 17);
  doc.rect(0, 0, pageW, 45, "F");

  doc.setTextColor(255, 46, 99);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  doc.text("OPENOS", margin, 18);

  doc.setTextColor(8, 217, 214);
  doc.setFontSize(9);
  doc.text("Human Identity Protocol", margin, 25);

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.text("INVOICE", pageW - margin, 18, { align: "right" });

  doc.setFontSize(9);
  doc.setTextColor(200, 200, 200);
  doc.text(invoice.id, pageW - margin, 25, { align: "right" });

  const issuedDate = new Date(invoice.issuedAt);
  doc.text(`Issued: ${issuedDate.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}`, pageW - margin, 32, { align: "right" });

  y = 55;

  // ── From / To ──
  const colW = contentW / 2;

  doc.setTextColor(gray);
  doc.setFontSize(8);
  doc.setFont("helvetica", "normal");
  doc.text("FROM", margin, y);

  doc.setTextColor(dark);
  doc.setFontSize(10);
  doc.setFont("helvetica", "bold");
  doc.text("OpenOS Protocol GmbH", margin, y + 6);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(gray);
  doc.text("Decentralized Identity Services", margin, y + 12);
  doc.text("Base Chain (L2)", margin, y + 17);
  doc.text("VAT: DE123456789", margin, y + 22);

  doc.setTextColor(gray);
  doc.setFontSize(8);
  doc.text("BILL TO", margin + colW, y);

  doc.setTextColor(dark);
  doc.setFontSize(10);
  doc.setFont("helvetica", "bold");
  doc.text(invoice.companyName, margin + colW, y + 6);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(gray);
  doc.text(invoice.companyEmail, margin + colW, y + 12);
  if (invoice.companyAddress) {
    doc.text(invoice.companyAddress, margin + colW, y + 17);
  }
  if (invoice.companyVatId) {
    doc.text(`VAT: ${invoice.companyVatId}`, margin + colW, y + (invoice.companyAddress ? 22 : 17));
  }

  y += 35;

  // ── Subscription Info ──
  doc.setDrawColor(230, 230, 230);
  doc.line(margin, y, pageW - margin, y);
  y += 8;

  const plan = PLANS[invoice.tier];

  doc.setTextColor(dark);
  doc.setFontSize(10);
  doc.setFont("helvetica", "bold");
  doc.text("Subscription Details", margin, y);
  y += 8;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(gray);

  const details = [
    ["Plan", plan.name],
    ["Billing Period", invoice.month],
    ["Verification Limit", plan.verificationLimit === 0 ? "Unlimited" : plan.verificationLimit.toLocaleString()],
    ["Verifications Used", invoice.verificationsUsed.toLocaleString()],
    ["Payment Method", "$HASH Token (Base Chain)"],
  ];

  for (const [label, value] of details) {
    doc.setTextColor(gray);
    doc.text(label, margin, y);
    doc.setTextColor(dark);
    doc.text(value, margin + 55, y);
    y += 6;
  }

  y += 5;

  // ── Line Items Table ──
  doc.setDrawColor(230, 230, 230);
  doc.line(margin, y, pageW - margin, y);
  y += 2;

  // Table header
  doc.setFillColor(249, 250, 251);
  doc.rect(margin, y, contentW, 8, "F");
  doc.setTextColor(gray);
  doc.setFontSize(8);
  doc.setFont("helvetica", "bold");
  doc.text("ITEM", margin + 3, y + 5.5);
  doc.text("QTY", margin + 90, y + 5.5);
  doc.text("RATE", margin + 115, y + 5.5);
  doc.text("AMOUNT", pageW - margin - 3, y + 5.5, { align: "right" });
  y += 10;

  // Line item
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(dark);
  doc.text(`${plan.name} — Monthly Subscription`, margin + 3, y + 5);
  doc.text("1", margin + 90, y + 5);
  doc.text(`${invoice.hashAmount.toLocaleString()} HASH`, margin + 115, y + 5);
  doc.text(`$${invoice.netAmount.toFixed(2)}`, pageW - margin - 3, y + 5, { align: "right" });
  y += 8;

  doc.setDrawColor(240, 240, 240);
  doc.line(margin, y, pageW - margin, y);
  y += 3;

  // Usage line
  doc.setTextColor(gray);
  doc.text(`API Verifications (${invoice.verificationsUsed.toLocaleString()} calls)`, margin + 3, y + 5);
  doc.text("—", margin + 90, y + 5);
  doc.text(`$${invoice.pricePerVerification?.toFixed(4) || plan.pricePerVerification.toFixed(4)}/call`, margin + 115, y + 5);
  doc.setTextColor(dark);
  doc.text("Included", pageW - margin - 3, y + 5, { align: "right" });
  y += 10;

  doc.setDrawColor(230, 230, 230);
  doc.line(margin, y, pageW - margin, y);
  y += 5;

  // ── Totals ──
  const totalsX = margin + 100;
  const totalsValX = pageW - margin - 3;

  doc.setTextColor(gray);
  doc.setFontSize(9);
  doc.text("Subtotal (Net)", totalsX, y);
  doc.setTextColor(dark);
  doc.text(`$${invoice.netAmount.toFixed(2)}`, totalsValX, y, { align: "right" });
  y += 6;

  doc.setTextColor(gray);
  doc.text(`VAT (${(invoice.taxRate * 100).toFixed(0)}%)`, totalsX, y);
  doc.setTextColor(dark);
  doc.text(`$${invoice.taxAmount.toFixed(2)}`, totalsValX, y, { align: "right" });
  y += 6;

  if (invoice.companyVatId) {
    doc.setTextColor(cyan);
    doc.setFontSize(7);
    doc.text("Reverse charge — VAT exempt (EU B2B)", totalsX, y);
    y += 5;
  }

  doc.setDrawColor(11, 13, 17);
  doc.setLineWidth(0.5);
  doc.line(totalsX, y, pageW - margin, y);
  y += 6;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(dark);
  doc.text("Total Due", totalsX, y);
  doc.text(`$${invoice.grossAmount.toFixed(2)}`, totalsValX, y, { align: "right" });
  y += 5;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(pink);
  doc.text(`${invoice.hashAmount.toLocaleString()} HASH`, totalsValX, y, { align: "right" });
  y += 12;

  // ── Payment Info ──
  doc.setFillColor(249, 250, 251);
  doc.roundedRect(margin, y, contentW, 25, 3, 3, "F");
  y += 7;

  doc.setTextColor(gray);
  doc.setFontSize(8);
  doc.text("PAYMENT DETAILS", margin + 5, y);
  y += 6;

  doc.setTextColor(dark);
  doc.setFontSize(8);
  doc.text(`Payment Address: ${ENTERPRISE_PAYMENT_ADDRESS}`, margin + 5, y);
  y += 5;
  doc.text(`Transaction Hash: ${invoice.paymentTxHash}`, margin + 5, y);
  y += 5;
  doc.setTextColor(8, 180, 170);
  doc.text("STATUS: PAID ✓", margin + 5, y);

  // ── Footer ──
  const footerY = 280;
  doc.setDrawColor(230, 230, 230);
  doc.line(margin, footerY - 5, pageW - margin, footerY - 5);
  doc.setTextColor(gray);
  doc.setFontSize(7);
  doc.text("OpenOS Protocol — Human Identity Verification API", margin, footerY);
  doc.text("https://openos.lovable.app/enterprise", margin, footerY + 4);
  doc.text(`Invoice ${invoice.id} · Generated ${new Date().toISOString().split("T")[0]}`, pageW - margin, footerY, { align: "right" });
  doc.text("Powered by Base Chain · Paid in $HASH", pageW - margin, footerY + 4, { align: "right" });

  // Save
  doc.save(`OpenOS-Invoice-${invoice.id}.pdf`);
}
