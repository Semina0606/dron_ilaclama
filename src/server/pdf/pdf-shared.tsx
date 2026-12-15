import fs from "node:fs";
import path from "node:path";
import React from "react";
import {
  Font,
  Image,
  StyleSheet,
  Text,
  View,
  renderToBuffer,
} from "@react-pdf/renderer";
import type { DocumentProps } from "@react-pdf/renderer";

export interface PdfBusinessInfo {
  companyName: string;
  phone: string;
  address: string;
  iban: string;
  logoDataUri: string | null;
}

let fontRegistered = false;

export function ensureTurkishPdfFontsRegistered(): void {
  if (fontRegistered) return;

  const regularPath = path.join(process.cwd(), "public", "fonts", "DejaVuSans.ttf");
  const boldPath = path.join(
    process.cwd(),
    "public",
    "fonts",
    "DejaVuSans-Bold.ttf",
  );

  if (fs.existsSync(regularPath) && fs.existsSync(boldPath)) {
    Font.register({
      family: "DrotarSans",
      fonts: [
        { src: regularPath, fontWeight: "normal" },
        { src: boldPath, fontWeight: "bold" },
      ],
    });
  } else {
    Font.register({
      family: "DrotarSans",
      src: "Helvetica",
    });
  }
  fontRegistered = true;
}

export function getDefaultLogoDataUri(): string | null {
  const pngPath = path.join(process.cwd(), "public", "icons", "icon-192.png");
  if (!fs.existsSync(pngPath)) return null;
  const buf = fs.readFileSync(pngPath);
  return `data:image/png;base64,${buf.toString("base64")}`;
}

export const pdfStyles = StyleSheet.create({
  page: {
    fontFamily: "DrotarSans",
    fontSize: 9.5,
    color: "#111827",
    paddingTop: 32,
    paddingBottom: 42,
    paddingHorizontal: 34,
    lineHeight: 1.45,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    borderBottomWidth: 1.5,
    borderBottomColor: "#15803D",
    paddingBottom: 12,
    marginBottom: 16,
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    maxWidth: "62%",
  },
  logo: {
    width: 38,
    height: 38,
    borderRadius: 6,
  },
  companyName: {
    fontSize: 13,
    fontWeight: "bold",
    color: "#14532D",
  },
  muted: {
    fontSize: 8.5,
    color: "#4B5563",
  },
  docMeta: {
    alignItems: "flex-end",
    maxWidth: "36%",
  },
  docTitle: {
    fontSize: 13,
    fontWeight: "bold",
    color: "#15803D",
    textTransform: "uppercase",
  },
  docNumber: {
    fontSize: 8.5,
    color: "#374151",
    marginTop: 2,
  },
  sectionTitle: {
    fontSize: 10,
    fontWeight: "bold",
    color: "#14532D",
    marginBottom: 6,
    marginTop: 10,
  },
  card: {
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 6,
    padding: 10,
    marginBottom: 10,
    backgroundColor: "#F9FAFB",
  },
  gridRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 4,
  },
  gridCol: {
    flex: 1,
  },
  label: {
    fontSize: 8,
    color: "#6B7280",
  },
  value: {
    fontSize: 9.5,
    fontWeight: "bold",
    color: "#111827",
  },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: "#ECFDF3",
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: "#BBF7D0",
    paddingVertical: 6,
    paddingHorizontal: 8,
    fontWeight: "bold",
    fontSize: 8.5,
    color: "#14532D",
  },
  tableRow: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
    paddingVertical: 6,
    paddingHorizontal: 8,
    fontSize: 8.8,
  },
  right: {
    textAlign: "right",
  },
  totalsWrapper: {
    marginTop: 12,
    alignItems: "flex-end",
  },
  totalsBox: {
    width: 220,
    borderWidth: 1,
    borderColor: "#D1FAE5",
    borderRadius: 6,
    padding: 10,
    backgroundColor: "#F0FDF4",
  },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  grandTotalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderTopWidth: 1,
    borderTopColor: "#15803D",
    paddingTop: 6,
    marginTop: 4,
    fontWeight: "bold",
    fontSize: 11,
    color: "#14532D",
  },
  noteBox: {
    marginTop: 12,
    padding: 8,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 6,
    fontSize: 8.5,
    color: "#374151",
  },
  footer: {
    position: "absolute",
    left: 34,
    right: 34,
    bottom: 18,
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
    paddingTop: 6,
    flexDirection: "row",
    justifyContent: "space-between",
    fontSize: 7.5,
    color: "#6B7280",
  },
});

export function PdfHeader({
  business,
  title,
  docNo,
  dateLabel,
}: {
  business: PdfBusinessInfo;
  title: string;
  docNo: string;
  dateLabel: string;
}) {
  return (
    <View style={pdfStyles.header}>
      <View style={pdfStyles.brandRow}>
        {business.logoDataUri ? (
          // eslint-disable-next-line jsx-a11y/alt-text
          <Image src={business.logoDataUri} style={pdfStyles.logo} />
        ) : null}
        <View>
          <Text style={pdfStyles.companyName}>
            {business.companyName || "DROTAR Dron İlaçlama"}
          </Text>
          {business.phone ? (
            <Text style={pdfStyles.muted}>Tel: {business.phone}</Text>
          ) : null}
          {business.address ? (
            <Text style={pdfStyles.muted}>{business.address}</Text>
          ) : null}
          {business.iban ? (
            <Text style={pdfStyles.muted}>IBAN: {business.iban}</Text>
          ) : null}
        </View>
      </View>

      <View style={pdfStyles.docMeta}>
        <Text style={pdfStyles.docTitle}>{title}</Text>
        <Text style={pdfStyles.docNumber}>Belge No: {docNo}</Text>
        <Text style={pdfStyles.docNumber}>Tarih: {dateLabel}</Text>
      </View>
    </View>
  );
}

export function PdfFooter({ generatedAt }: { generatedAt: string }) {
  return (
    <View style={pdfStyles.footer} fixed>
      <Text>DROTAR Ön Muhasebe & Operasyon Sistemi — Bilgi amaçlıdır.</Text>
      <Text>Oluşturulma: {generatedAt}</Text>
    </View>
  );
}

export async function renderPdfElementToBuffer(
  element: React.ReactElement,
): Promise<Buffer> {
  ensureTurkishPdfFontsRegistered();
  return renderToBuffer(element as React.ReactElement<DocumentProps>);
}
