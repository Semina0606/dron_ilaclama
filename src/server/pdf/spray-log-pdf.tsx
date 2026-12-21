import React from "react";
import { Document, Page, Text, View } from "@react-pdf/renderer";
import { formatDateTR, formatDecareTR } from "@/lib/date";
import {
  PdfFooter,
  PdfHeader,
  pdfStyles,
  type PdfBusinessInfo,
} from "@/server/pdf/pdf-shared";

export interface FieldSprayLogPdfModel {
  business: PdfBusinessInfo;
  generatedAt: string;
  fieldId: string;
  fieldName: string;
  cropType: string;
  areaDecare: string;
  customerName: string;
  customerPhone: string;
  dateRangeLabel: string;
  rows: Array<{
    operationDate: string;
    productName: string;
    registrationNo: string | null;
    dosePerDecare: string;
    waterPerDecare: string;
    targetPest: string | null;
    windKmh: string | null;
    tempC: string | null;
    preHarvestDays: number | null;
    operatorName: string;
  }>;
}

export function FieldSprayLogReportPdf({ data }: { data: FieldSprayLogPdfModel }) {
  return (
    <Document title={`İlaçlama Kayıt Raporu - ${data.fieldName}`}>
      <Page size="A4" style={pdfStyles.page}>
        <PdfHeader
          business={data.business}
          title="İlaçlama Kayıt Raporu"
          docNo={`IKR-${data.fieldId.slice(-8).toUpperCase()}`}
          dateLabel={data.dateRangeLabel}
        />

        <View style={pdfStyles.card}>
          <View style={pdfStyles.gridRow}>
            <View style={pdfStyles.gridCol}>
              <Text style={pdfStyles.label}>Müşteri</Text>
              <Text style={pdfStyles.value}>{data.customerName}</Text>
              {data.customerPhone ? (
                <Text style={pdfStyles.muted}>{data.customerPhone}</Text>
              ) : null}
            </View>
            <View style={pdfStyles.gridCol}>
              <Text style={pdfStyles.label}>Tarla / Ürün</Text>
              <Text style={pdfStyles.value}>
                {data.fieldName} ({data.cropType})
              </Text>
              <Text style={pdfStyles.muted}>
                Alan: {formatDecareTR(data.areaDecare)} dönüm
              </Text>
            </View>
          </View>
        </View>

        <Text style={pdfStyles.sectionTitle}>
          Uygulama Kayıtları ({data.rows.length} kayıt)
        </Text>
        <View style={pdfStyles.tableHeader}>
          <Text style={{ flex: 1.1 }}>Tarih</Text>
          <Text style={{ flex: 2.0 }}>Ürün / Ruhsat</Text>
          <Text style={{ flex: 1.2 }}>Doz / Su (da)</Text>
          <Text style={{ flex: 1.4 }}>Hedef / Hava</Text>
          <Text style={[{ flex: 0.9 }, pdfStyles.right]}>Bekleme</Text>
        </View>

        {data.rows.length === 0 ? (
          <View style={pdfStyles.tableRow}>
            <Text style={{ flex: 1 }}>
              Seçili tarih aralığında ilaçlama kayıt defteri girdisi bulunmuyor.
            </Text>
          </View>
        ) : (
          data.rows.map((row, idx) => {
            const weatherParts = [
              row.windKmh ? `${row.windKmh} km/sa` : null,
              row.tempC ? `${row.tempC} °C` : null,
            ].filter(Boolean);
            return (
              <View key={idx} style={pdfStyles.tableRow}>
                <Text style={{ flex: 1.1 }}>{formatDateTR(row.operationDate)}</Text>
                <Text style={{ flex: 2.0 }}>
                  {row.productName}
                  {row.registrationNo ? ` (${row.registrationNo})` : ""}
                </Text>
                <Text style={{ flex: 1.2 }}>
                  {row.dosePerDecare} / {row.waterPerDecare} L
                </Text>
                <Text style={{ flex: 1.4 }}>
                  {[row.targetPest, weatherParts.join(", ")]
                    .filter(Boolean)
                    .join(" · ") || "—"}
                </Text>
                <Text style={[{ flex: 0.9 }, pdfStyles.right]}>
                  {row.preHarvestDays !== null ? `${row.preHarvestDays} gün` : "—"}
                </Text>
              </View>
            );
          })
        )}

        <View style={pdfStyles.noteBox}>
          <Text style={{ fontWeight: "bold", marginBottom: 2 }}>
            Bilgilendirme Notu:
          </Text>
          <Text>
            Bu rapordaki ürün, doz ve hasat öncesi bekleme bilgileri saha
            kullanıcıları tarafından ürün etiketine göre girilmiştir. Uygulama
            mevzuat değerlendirmesi veya zirai tavsiye üretmez.
          </Text>
        </View>

        <PdfFooter generatedAt={data.generatedAt} />
      </Page>
    </Document>
  );
}
