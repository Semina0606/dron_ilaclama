import React from "react";
import { Document, Page, Text, View } from "@react-pdf/renderer";
import { formatDateTR, formatDecareTR } from "@/lib/date";
import { formatMoneyTR } from "@/lib/format";
import {
  PdfFooter,
  PdfHeader,
  pdfStyles,
  type PdfBusinessInfo,
} from "@/server/pdf/pdf-shared";

export interface OperationReceiptPdfModel {
  business: PdfBusinessInfo;
  generatedAt: string;
  id: string;
  operationDate: string;
  statusLabel: string;
  customerName: string;
  customerPhone: string;
  customerRegion: string;
  fieldName: string;
  cropType: string;
  operatorName: string;
  droneName: string | null;
  pricingModelLabel: string;
  sprayedDecare: string;
  durationHours: string;
  travelHours: string | null;
  decareRate: string;
  hourlyRate: string;
  extraFee: string;
  extraFeeNote: string;
  discount: string;
  subtotal: string;
  vatRate: string;
  vatAmount: string;
  totalAmount: string;
  dueLabel: string;
  notes: string;
}

export function OperationReceiptPdf({ data }: { data: OperationReceiptPdfModel }) {
  return (
    <Document title={`Operasyon Makbuzu - ${data.customerName}`}>
      <Page size="A4" style={pdfStyles.page}>
        <PdfHeader
          business={data.business}
          title="Operasyon Makbuzu"
          docNo={`OP-${data.id.slice(-8).toUpperCase()}`}
          dateLabel={formatDateTR(data.operationDate)}
        />

        <View style={pdfStyles.card}>
          <View style={pdfStyles.gridRow}>
            <View style={pdfStyles.gridCol}>
              <Text style={pdfStyles.label}>Müşteri</Text>
              <Text style={pdfStyles.value}>{data.customerName}</Text>
              <Text style={pdfStyles.muted}>
                {[data.customerPhone, data.customerRegion].filter(Boolean).join(" · ")}
              </Text>
            </View>
            <View style={pdfStyles.gridCol}>
              <Text style={pdfStyles.label}>Tarla / Ürün</Text>
              <Text style={pdfStyles.value}>
                {data.fieldName} ({data.cropType})
              </Text>
              <Text style={pdfStyles.muted}>
                Operatör: {data.operatorName}
                {data.droneName ? ` · Dron: ${data.droneName}` : ""}
              </Text>
            </View>
          </View>
          <View style={pdfStyles.gridRow}>
            <View style={pdfStyles.gridCol}>
              <Text style={pdfStyles.label}>Durum</Text>
              <Text style={pdfStyles.value}>{data.statusLabel}</Text>
            </View>
            <View style={pdfStyles.gridCol}>
              <Text style={pdfStyles.label}>Ödeme Vadesi</Text>
              <Text style={pdfStyles.value}>{data.dueLabel}</Text>
            </View>
          </View>
        </View>

        <Text style={pdfStyles.sectionTitle}>Hizmet Dökümü</Text>
        <View style={pdfStyles.tableHeader}>
          <Text style={{ flex: 3 }}>Açıklama</Text>
          <Text style={[{ flex: 1.5 }, pdfStyles.right]}>Miktar</Text>
          <Text style={[{ flex: 1.5 }, pdfStyles.right]}>Birim Fiyat</Text>
        </View>
        <View style={pdfStyles.tableRow}>
          <Text style={{ flex: 3 }}>
            Dron İlaçlama ({data.pricingModelLabel})
          </Text>
          <Text style={[{ flex: 1.5 }, pdfStyles.right]}>
            {formatDecareTR(data.sprayedDecare)} dönüm
          </Text>
          <Text style={[{ flex: 1.5 }, pdfStyles.right]}>
            {formatMoneyTR(data.decareRate)}
          </Text>
        </View>
        <View style={pdfStyles.tableRow}>
          <Text style={{ flex: 3 }}>
            Çalışma Süresi{data.travelHours ? ` (+ ${data.travelHours} sa yol)` : ""}
          </Text>
          <Text style={[{ flex: 1.5 }, pdfStyles.right]}>{data.durationHours} saat</Text>
          <Text style={[{ flex: 1.5 }, pdfStyles.right]}>
            {formatMoneyTR(data.hourlyRate)}
          </Text>
        </View>
        {Number(data.extraFee) > 0 ? (
          <View style={pdfStyles.tableRow}>
            <Text style={{ flex: 3 }}>
              Ekstra Ücret{data.extraFeeNote ? ` (${data.extraFeeNote})` : ""}
            </Text>
            <Text style={[{ flex: 1.5 }, pdfStyles.right]}>1</Text>
            <Text style={[{ flex: 1.5 }, pdfStyles.right]}>
              {formatMoneyTR(data.extraFee)}
            </Text>
          </View>
        ) : null}

        <View style={pdfStyles.totalsWrapper}>
          <View style={pdfStyles.totalsBox}>
            <View style={pdfStyles.totalRow}>
              <Text>Ara Toplam</Text>
              <Text>{formatMoneyTR(data.subtotal)}</Text>
            </View>
            {Number(data.discount) > 0 ? (
              <View style={pdfStyles.totalRow}>
                <Text>İndirim</Text>
                <Text>-{formatMoneyTR(data.discount)}</Text>
              </View>
            ) : null}
            <View style={pdfStyles.totalRow}>
              <Text>KDV (%{data.vatRate})</Text>
              <Text>{formatMoneyTR(data.vatAmount)}</Text>
            </View>
            <View style={pdfStyles.grandTotalRow}>
              <Text>Genel Toplam</Text>
              <Text>{formatMoneyTR(data.totalAmount)}</Text>
            </View>
          </View>
        </View>

        {data.notes ? (
          <View style={pdfStyles.noteBox}>
            <Text style={{ fontWeight: "bold", marginBottom: 2 }}>Notlar:</Text>
            <Text>{data.notes}</Text>
          </View>
        ) : null}

        <PdfFooter generatedAt={data.generatedAt} />
      </Page>
    </Document>
  );
}

export interface PaymentReceiptPdfModel {
  business: PdfBusinessInfo;
  generatedAt: string;
  id: string;
  date: string;
  customerName: string;
  customerPhone: string;
  methodLabel: string;
  amount: string;
  description: string;
  checkNo: string | null;
  checkDueDate: string | null;
  allocations: Array<{
    operationDate: string;
    fieldName: string;
    allocatedAmount: string;
  }>;
  unallocatedAmount: string;
}

export function PaymentReceiptPdf({ data }: { data: PaymentReceiptPdfModel }) {
  return (
    <Document title={`Tahsilat Makbuzu - ${data.customerName}`}>
      <Page size="A4" style={pdfStyles.page}>
        <PdfHeader
          business={data.business}
          title="Tahsilat Makbuzu"
          docNo={`TH-${data.id.slice(-8).toUpperCase()}`}
          dateLabel={formatDateTR(data.date)}
        />

        <View style={pdfStyles.card}>
          <View style={pdfStyles.gridRow}>
            <View style={pdfStyles.gridCol}>
              <Text style={pdfStyles.label}>Ödeme Yapan Müşteri</Text>
              <Text style={pdfStyles.value}>{data.customerName}</Text>
              {data.customerPhone ? (
                <Text style={pdfStyles.muted}>{data.customerPhone}</Text>
              ) : null}
            </View>
            <View style={pdfStyles.gridCol}>
              <Text style={pdfStyles.label}>Ödeme Yöntemi</Text>
              <Text style={pdfStyles.value}>{data.methodLabel}</Text>
              {data.checkNo ? (
                <Text style={pdfStyles.muted}>
                  Çek No: {data.checkNo}
                  {data.checkDueDate ? ` · Vade: ${formatDateTR(data.checkDueDate)}` : ""}
                </Text>
              ) : null}
            </View>
          </View>
        </View>

        <Text style={pdfStyles.sectionTitle}>Tahsilat Dağılımı</Text>
        <View style={pdfStyles.tableHeader}>
          <Text style={{ flex: 1.5 }}>İşlem Tarihi</Text>
          <Text style={{ flex: 3 }}>Tarla / Alacak</Text>
          <Text style={[{ flex: 1.5 }, pdfStyles.right]}>Mahsup Tutarı</Text>
        </View>
        {data.allocations.length > 0 ? (
          data.allocations.map((a, idx) => (
            <View key={idx} style={pdfStyles.tableRow}>
              <Text style={{ flex: 1.5 }}>{formatDateTR(a.operationDate)}</Text>
              <Text style={{ flex: 3 }}>{a.fieldName}</Text>
              <Text style={[{ flex: 1.5 }, pdfStyles.right]}>
                {formatMoneyTR(a.allocatedAmount)}
              </Text>
            </View>
          ))
        ) : (
          <View style={pdfStyles.tableRow}>
            <Text style={{ flex: 4.5 }}>Müşteri cari avans / genel tahsilat</Text>
            <Text style={[{ flex: 1.5 }, pdfStyles.right]}>
              {formatMoneyTR(data.amount)}
            </Text>
          </View>
        )}

        <View style={pdfStyles.totalsWrapper}>
          <View style={pdfStyles.totalsBox}>
            {Number(data.unallocatedAmount) > 0 ? (
              <View style={pdfStyles.totalRow}>
                <Text>Avans (Dağıtılmamış)</Text>
                <Text>{formatMoneyTR(data.unallocatedAmount)}</Text>
              </View>
            ) : null}
            <View style={pdfStyles.grandTotalRow}>
              <Text>Tahsil Edilen Toplam</Text>
              <Text>{formatMoneyTR(data.amount)}</Text>
            </View>
          </View>
        </View>

        {data.description ? (
          <View style={pdfStyles.noteBox}>
            <Text style={{ fontWeight: "bold", marginBottom: 2 }}>Açıklama:</Text>
            <Text>{data.description}</Text>
          </View>
        ) : null}

        <PdfFooter generatedAt={data.generatedAt} />
      </Page>
    </Document>
  );
}

export interface QuotePdfModel {
  business: PdfBusinessInfo;
  generatedAt: string;
  id: string;
  createdDate: string;
  validUntil: string;
  statusLabel: string;
  recipientName: string;
  recipientPhone: string;
  fieldName: string | null;
  pricingModelLabel: string;
  estimatedDecare: string;
  estimatedDurationHours: string;
  decareRate: string;
  hourlyRate: string;
  extraFee: string;
  extraFeeNote: string;
  discount: string;
  subtotal: string;
  vatRate: string;
  vatAmount: string;
  totalAmount: string;
  notes: string;
}

export function QuotePdf({ data }: { data: QuotePdfModel }) {
  return (
    <Document title={`Fiyat Teklifi - ${data.recipientName}`}>
      <Page size="A4" style={pdfStyles.page}>
        <PdfHeader
          business={data.business}
          title="Fiyat Teklifi"
          docNo={`TK-${data.id.slice(-8).toUpperCase()}`}
          dateLabel={formatDateTR(data.createdDate)}
        />

        <View style={pdfStyles.card}>
          <View style={pdfStyles.gridRow}>
            <View style={pdfStyles.gridCol}>
              <Text style={pdfStyles.label}>Teklif Verilen</Text>
              <Text style={pdfStyles.value}>{data.recipientName}</Text>
              {data.recipientPhone ? (
                <Text style={pdfStyles.muted}>{data.recipientPhone}</Text>
              ) : null}
            </View>
            <View style={pdfStyles.gridCol}>
              <Text style={pdfStyles.label}>Geçerlilik Tarihi</Text>
              <Text style={pdfStyles.value}>{formatDateTR(data.validUntil)}</Text>
              <Text style={pdfStyles.muted}>Durum: {data.statusLabel}</Text>
            </View>
          </View>
        </View>

        <Text style={pdfStyles.sectionTitle}>Teklif Kalemleri</Text>
        <View style={pdfStyles.tableHeader}>
          <Text style={{ flex: 3 }}>Hizmet</Text>
          <Text style={[{ flex: 1.5 }, pdfStyles.right]}>Tahmini Miktar</Text>
          <Text style={[{ flex: 1.5 }, pdfStyles.right]}>Birim Tarife</Text>
        </View>
        <View style={pdfStyles.tableRow}>
          <Text style={{ flex: 3 }}>
            Dron İlaçlama ({data.pricingModelLabel})
            {data.fieldName ? ` — ${data.fieldName}` : ""}
          </Text>
          <Text style={[{ flex: 1.5 }, pdfStyles.right]}>
            {formatDecareTR(data.estimatedDecare)} dönüm
          </Text>
          <Text style={[{ flex: 1.5 }, pdfStyles.right]}>
            {formatMoneyTR(data.decareRate)}
          </Text>
        </View>
        {Number(data.estimatedDurationHours) > 0 ? (
          <View style={pdfStyles.tableRow}>
            <Text style={{ flex: 3 }}>Tahmini Çalışma Süresi</Text>
            <Text style={[{ flex: 1.5 }, pdfStyles.right]}>
              {data.estimatedDurationHours} saat
            </Text>
            <Text style={[{ flex: 1.5 }, pdfStyles.right]}>
              {formatMoneyTR(data.hourlyRate)}
            </Text>
          </View>
        ) : null}

        <View style={pdfStyles.totalsWrapper}>
          <View style={pdfStyles.totalsBox}>
            <View style={pdfStyles.totalRow}>
              <Text>Ara Toplam</Text>
              <Text>{formatMoneyTR(data.subtotal)}</Text>
            </View>
            {Number(data.extraFee) > 0 ? (
              <View style={pdfStyles.totalRow}>
                <Text>Ekstra ({data.extraFeeNote || "Diğer"})</Text>
                <Text>{formatMoneyTR(data.extraFee)}</Text>
              </View>
            ) : null}
            {Number(data.discount) > 0 ? (
              <View style={pdfStyles.totalRow}>
                <Text>İndirim</Text>
                <Text>-{formatMoneyTR(data.discount)}</Text>
              </View>
            ) : null}
            <View style={pdfStyles.totalRow}>
              <Text>KDV (%{data.vatRate})</Text>
              <Text>{formatMoneyTR(data.vatAmount)}</Text>
            </View>
            <View style={pdfStyles.grandTotalRow}>
              <Text>Teklif Toplamı</Text>
              <Text>{formatMoneyTR(data.totalAmount)}</Text>
            </View>
          </View>
        </View>

        {data.notes ? (
          <View style={pdfStyles.noteBox}>
            <Text style={{ fontWeight: "bold", marginBottom: 2 }}>Koşullar & Notlar:</Text>
            <Text>{data.notes}</Text>
          </View>
        ) : null}

        <PdfFooter generatedAt={data.generatedAt} />
      </Page>
    </Document>
  );
}

export interface CustomerStatementPdfModel {
  business: PdfBusinessInfo;
  generatedAt: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  customerRegion: string;
  dateLabel: string;
  totalReceivables: string;
  totalPaid: string;
  netBalance: string;
  entries: Array<{
    date: string;
    kind: "BORÇ" | "ÖDEME";
    description: string;
    debit: string | null;
    credit: string | null;
  }>;
}

export function CustomerStatementPdf({
  data,
}: {
  data: CustomerStatementPdfModel;
}) {
  const isAdvance = Number(data.netBalance) < 0;

  return (
    <Document title={`Müşteri Ekstresi - ${data.customerName}`}>
      <Page size="A4" style={pdfStyles.page}>
        <PdfHeader
          business={data.business}
          title="Müşteri Cari Ekstresi"
          docNo={`EK-${data.customerId.slice(-8).toUpperCase()}`}
          dateLabel={data.dateLabel}
        />

        <View style={pdfStyles.card}>
          <View style={pdfStyles.gridRow}>
            <View style={pdfStyles.gridCol}>
              <Text style={pdfStyles.label}>Müşteri</Text>
              <Text style={pdfStyles.value}>{data.customerName}</Text>
              <Text style={pdfStyles.muted}>
                {[data.customerPhone, data.customerRegion].filter(Boolean).join(" · ")}
              </Text>
            </View>
            <View style={pdfStyles.gridCol}>
              <Text style={pdfStyles.label}>
                {isAdvance ? "Müşteri Avans Bakiyesi" : "Güncel Kalan Borç"}
              </Text>
              <Text style={pdfStyles.value}>
                {formatMoneyTR(
                  isAdvance
                    ? String(Math.abs(Number(data.netBalance)))
                    : data.netBalance,
                )}
              </Text>
            </View>
          </View>
        </View>

        <Text style={pdfStyles.sectionTitle}>Hareket Dökümü</Text>
        <View style={pdfStyles.tableHeader}>
          <Text style={{ flex: 1.2 }}>Tarih</Text>
          <Text style={{ flex: 0.9 }}>Tür</Text>
          <Text style={{ flex: 2.9 }}>Açıklama</Text>
          <Text style={[{ flex: 1.3 }, pdfStyles.right]}>Borç</Text>
          <Text style={[{ flex: 1.3 }, pdfStyles.right]}>Tahsilat</Text>
        </View>
        {data.entries.map((entry, idx) => (
          <View key={idx} style={pdfStyles.tableRow}>
            <Text style={{ flex: 1.2 }}>{formatDateTR(entry.date)}</Text>
            <Text style={{ flex: 0.9 }}>{entry.kind}</Text>
            <Text style={{ flex: 2.9 }}>{entry.description}</Text>
            <Text style={[{ flex: 1.3 }, pdfStyles.right]}>
              {entry.debit ? formatMoneyTR(entry.debit) : "—"}
            </Text>
            <Text style={[{ flex: 1.3 }, pdfStyles.right]}>
              {entry.credit ? formatMoneyTR(entry.credit) : "—"}
            </Text>
          </View>
        ))}

        <View style={pdfStyles.totalsWrapper}>
          <View style={pdfStyles.totalsBox}>
            <View style={pdfStyles.totalRow}>
              <Text>Toplam Borç</Text>
              <Text>{formatMoneyTR(data.totalReceivables)}</Text>
            </View>
            <View style={pdfStyles.totalRow}>
              <Text>Toplam Ödeme</Text>
              <Text>{formatMoneyTR(data.totalPaid)}</Text>
            </View>
            <View style={pdfStyles.grandTotalRow}>
              <Text>{isAdvance ? "Avans Bakiyesi" : "Net Bakiye"}</Text>
              <Text>{formatMoneyTR(data.netBalance)}</Text>
            </View>
          </View>
        </View>

        <PdfFooter generatedAt={data.generatedAt} />
      </Page>
    </Document>
  );
}
