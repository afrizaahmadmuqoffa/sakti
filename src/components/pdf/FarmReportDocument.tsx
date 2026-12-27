import React from 'react';
import { Document, Page, StyleSheet, Text, View } from '@react-pdf/renderer';
import type { FarmHealthSummary } from '@/lib/accounting/engine';
import { formatIdr } from '@/lib/calculations';

export interface FarmReportMonthlyRow {
  month: string;
  incomeIdr: number;
  expenseIdr: number;
  cashInIdr: number;
  cashOutIdr: number;
}

export interface FarmReportPdfPayload {
  ownerName: string;
  locationLabel: string;
  landScopeLabel: string;
  periodLabel: string;
  printedAtLabel: string;
  monthlyRows: FarmReportMonthlyRow[];
  activeDebtIdr: number;
  overdueDebtCount: number;
  receivableIdr: number;
  cashBalanceIdr?: number;
  activeCycleCostIdr: number;
  activeCycleCount: number;
  totalAssetsIdr: number;
  activeDaysCount: number;
  cyclesCount: number;
  notes?: string;
}

const styles = StyleSheet.create({
  page: {
    paddingTop: 32,
    paddingBottom: 32,
    paddingHorizontal: 32,
    fontFamily: 'Helvetica',
    fontSize: 9.5,
    color: '#1a3320',
    backgroundColor: '#ffffff',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    borderBottomWidth: 2,
    borderBottomColor: '#1a3320',
    paddingBottom: 12,
    marginBottom: 14,
  },
  brandEyebrow: {
    fontSize: 8.5,
    fontFamily: 'Helvetica-Bold',
    color: '#2e7d32',
    letterSpacing: 1,
    marginBottom: 4,
  },
  docTitle: {
    fontSize: 15,
    fontFamily: 'Helvetica-Bold',
    color: '#1a3320',
  },
  docSubtitle: {
    fontSize: 9.5,
    color: '#4a614e',
    marginTop: 3,
  },
  metaRight: {
    alignItems: 'flex-end',
  },
  periodBadge: {
    backgroundColor: '#eef6ee',
    borderWidth: 1,
    borderColor: '#b7ddb9',
    borderRadius: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    fontSize: 8.5,
    fontFamily: 'Helvetica-Bold',
    color: '#1e5b24',
  },
  printedText: {
    fontSize: 8,
    color: '#5a705d',
    marginTop: 5,
  },
  section: {
    marginBottom: 14,
  },
  sectionTitle: {
    fontSize: 10.5,
    fontFamily: 'Helvetica-Bold',
    color: '#1a3320',
    borderBottomWidth: 1,
    borderBottomColor: '#d7e2d7',
    paddingBottom: 4,
    marginBottom: 8,
  },
  infoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  infoCell: {
    width: '48.5%',
    backgroundColor: '#f8faf8',
    borderWidth: 1,
    borderColor: '#e2e8e0',
    borderRadius: 5,
    padding: 8,
  },
  infoLabel: {
    fontSize: 7.5,
    color: '#5a705d',
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  infoValue: {
    fontSize: 9.5,
    fontFamily: 'Helvetica-Bold',
    color: '#1a3320',
  },
  table: {
    borderWidth: 1,
    borderColor: '#d7e2d7',
    borderRadius: 5,
    overflow: 'hidden',
  },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: '#eef6ee',
    borderBottomWidth: 1,
    borderBottomColor: '#d7e2d7',
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  tableRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: '#eef2ee',
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  tableTotal: {
    flexDirection: 'row',
    backgroundColor: '#f8faf8',
    paddingVertical: 7,
    paddingHorizontal: 8,
  },
  colMonth: { width: '20%', fontSize: 8.5 },
  colMoney: { width: '16%', fontSize: 8.5, textAlign: 'right' },
  boldText: { fontFamily: 'Helvetica-Bold', color: '#1a3320' },
  mutedText: { color: '#5a705d' },
  positionRow: {
    flexDirection: 'row',
    gap: 8,
  },
  positionBox: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#d7e2d7',
    borderRadius: 5,
    padding: 8,
    backgroundColor: '#f8faf8',
  },
  positionLabel: {
    fontSize: 7.5,
    color: '#5a705d',
    marginBottom: 3,
  },
  positionVal: {
    fontSize: 10,
    fontFamily: 'Helvetica-Bold',
    color: '#1a3320',
  },
  healthCard: {
    borderWidth: 1,
    borderColor: '#d7e2d7',
    borderRadius: 6,
    padding: 10,
    backgroundColor: '#fafcfa',
    gap: 7,
  },
  healthItem: {
    borderBottomWidth: 1,
    borderBottomColor: '#ebefeb',
    paddingBottom: 6,
  },
  healthHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  healthName: {
    fontSize: 9,
    fontFamily: 'Helvetica-Bold',
    color: '#1a3320',
  },
  healthStatus: {
    fontSize: 9,
    fontFamily: 'Helvetica-Bold',
    color: '#1e5b24',
  },
  healthStatusWarn: {
    color: '#9a6700',
  },
  healthStatusAlert: {
    color: '#b42318',
  },
  healthDesc: {
    fontSize: 8.5,
    color: '#4a614e',
    lineHeight: 1.35,
  },
  tipsBox: {
    marginTop: 4,
    paddingTop: 4,
  },
  tipLine: {
    fontSize: 8.5,
    color: '#344c39',
    marginTop: 2,
    lineHeight: 1.35,
  },
  footer: {
    marginTop: 14,
    borderTopWidth: 1,
    borderTopColor: '#d7e2d7',
    paddingTop: 8,
    fontSize: 7.8,
    color: '#5a705d',
    lineHeight: 1.35,
  },
});

function statusStyle(tone: FarmHealthSummary['profitTone']) {
  if (tone === 'alert') return [styles.healthStatus, styles.healthStatusAlert];
  if (tone === 'warn') return [styles.healthStatus, styles.healthStatusWarn];
  return styles.healthStatus;
}

export function FarmReportDocument({
  report,
  health,
}: {
  report: FarmReportPdfPayload;
  health: FarmHealthSummary;
}) {
  return (
    <Document
      title={`Laporan Keuangan Usaha UMKM - ${report.ownerName}`}
      author="Sakti - Catatan Keuangan Petani"
      subject="Laporan Keuangan Usaha Standar UMKM"
    >
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <View>
            <Text style={styles.brandEyebrow}>SAKTI · CATATAN USAHA TANI</Text>
            <Text style={styles.docTitle}>LAPORAN KEUANGAN USAHA STANDAR UMKM</Text>
            <Text style={styles.docSubtitle}>
              Laba Rugi, Arus Kas &amp; Posisi Kasbon/Aset
            </Text>
          </View>
          <View style={styles.metaRight}>
            <Text style={styles.periodBadge}>{report.periodLabel}</Text>
            <Text style={styles.printedText}>Dicetak: {report.printedAtLabel}</Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>1. Identitas Usaha &amp; Cakupan Catatan</Text>
          <View style={styles.infoGrid}>
            <View style={styles.infoCell}>
              <Text style={styles.infoLabel}>Pemilik Usaha</Text>
              <Text style={styles.infoValue}>{report.ownerName}</Text>
            </View>
            <View style={styles.infoCell}>
              <Text style={styles.infoLabel}>Lokasi Usaha</Text>
              <Text style={styles.infoValue}>{report.locationLabel}</Text>
            </View>
            <View style={styles.infoCell}>
              <Text style={styles.infoLabel}>Cakupan Lahan &amp; Siklus</Text>
              <Text style={styles.infoValue}>
                {report.landScopeLabel} · {report.cyclesCount} Siklus
              </Text>
            </View>
            <View style={styles.infoCell}>
              <Text style={styles.infoLabel}>Keaktifan Pencatatan</Text>
              <Text style={styles.infoValue}>{report.activeDaysCount} Hari Transaksi</Text>
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>2. Laporan Laba Rugi &amp; Arus Kas Bulanan</Text>
          <View style={styles.table}>
            <View style={styles.tableHeader}>
              <Text style={[styles.colMonth, styles.boldText]}>Periode / Bulan</Text>
              <Text style={[styles.colMoney, styles.boldText]}>Pendapatan</Text>
              <Text style={[styles.colMoney, styles.boldText]}>Biaya</Text>
              <Text style={[styles.colMoney, styles.boldText]}>Laba</Text>
              <Text style={[styles.colMoney, styles.boldText]}>Kas Masuk</Text>
              <Text style={[styles.colMoney, styles.boldText]}>Kas Keluar</Text>
            </View>

            {report.monthlyRows.length === 0 ? (
              <View style={styles.tableRow}>
                <Text style={[styles.colMonth, styles.mutedText]}>Belum ada transaksi</Text>
                <Text style={[styles.colMoney, styles.mutedText]}>Rp 0</Text>
                <Text style={[styles.colMoney, styles.mutedText]}>Rp 0</Text>
                <Text style={[styles.colMoney, styles.mutedText]}>Rp 0</Text>
                <Text style={[styles.colMoney, styles.mutedText]}>Rp 0</Text>
                <Text style={[styles.colMoney, styles.mutedText]}>Rp 0</Text>
              </View>
            ) : (
              report.monthlyRows.map((row) => {
                const net = row.incomeIdr - row.expenseIdr;
                return (
                  <View key={row.month} style={styles.tableRow}>
                    <Text style={styles.colMonth}>{row.month}</Text>
                    <Text style={styles.colMoney}>{formatIdr(row.incomeIdr)}</Text>
                    <Text style={styles.colMoney}>{formatIdr(row.expenseIdr)}</Text>
                    <Text style={styles.colMoney}>
                      {net >= 0 ? `+${formatIdr(net)}` : formatIdr(net)}
                    </Text>
                    <Text style={styles.colMoney}>{formatIdr(row.cashInIdr)}</Text>
                    <Text style={styles.colMoney}>{formatIdr(row.cashOutIdr)}</Text>
                  </View>
                );
              })
            )}

            <View style={styles.tableTotal}>
              <Text style={[styles.colMonth, styles.boldText]}>Total Periode</Text>
              <Text style={[styles.colMoney, styles.boldText]}>
                {formatIdr(health.totalIncomeIdr)}
              </Text>
              <Text style={[styles.colMoney, styles.boldText]}>
                {formatIdr(health.totalExpenseIdr)}
              </Text>
              <Text style={[styles.colMoney, styles.boldText]}>
                {health.netProfitIdr >= 0
                  ? `+${formatIdr(health.netProfitIdr)}`
                  : formatIdr(health.netProfitIdr)}
              </Text>
              <Text style={[styles.colMoney, styles.boldText]}>
                {formatIdr(health.totalCashInIdr)}
              </Text>
              <Text style={[styles.colMoney, styles.boldText]}>
                {formatIdr(health.totalCashOutIdr)}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>3. Posisi Kas, Kasbon &amp; Aset Usaha</Text>
          <View style={styles.positionRow}>
            <View style={styles.positionBox}>
              <Text style={styles.positionLabel}>Saldo Arus Kas</Text>
              <Text style={styles.positionVal}>{formatIdr(health.netCashIdr)}</Text>
            </View>
            <View style={styles.positionBox}>
              <Text style={styles.positionLabel}>Piutang Pembeli</Text>
              <Text style={styles.positionVal}>{formatIdr(health.receivableIdr)}</Text>
            </View>
            <View style={styles.positionBox}>
              <Text style={styles.positionLabel}>Sisa Kasbon / Utang</Text>
              <Text style={styles.positionVal}>{formatIdr(health.activeDebtIdr)}</Text>
            </View>
            <View style={styles.positionBox}>
              <Text style={styles.positionLabel}>Total Nilai Aset</Text>
              <Text style={styles.positionVal}>{formatIdr(health.totalAssetsIdr)}</Text>
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>4. Ringkasan Kesehatan Usaha</Text>
          <View style={styles.healthCard}>
            <View style={styles.healthItem}>
              <View style={styles.healthHeaderRow}>
                <Text style={styles.healthName}>Status Usaha</Text>
                <Text style={statusStyle(health.profitTone)}>{health.profitStatusLabel}</Text>
              </View>
              <Text style={styles.healthDesc}>{health.profitSummary}</Text>
            </View>

            <View style={styles.healthItem}>
              <View style={styles.healthHeaderRow}>
                <Text style={styles.healthName}>Rasio Biaya vs Pendapatan</Text>
                <Text style={statusStyle(health.expenseRatioTone)}>
                  {health.expenseRatioPct !== null ? `${health.expenseRatioPct}%` : 'Belum terhitung'}
                </Text>
              </View>
              <Text style={styles.healthDesc}>{health.expenseRatioLabel}</Text>
            </View>

            <View style={styles.healthItem}>
              <View style={styles.healthHeaderRow}>
                <Text style={styles.healthName}>Peringatan Beban Kasbon</Text>
                <Text style={statusStyle(health.debtBurdenTone)}>{health.debtBurdenLabel}</Text>
              </View>
              <Text style={styles.healthDesc}>{health.debtBurdenNote}</Text>
            </View>

            <View style={styles.tipsBox}>
              <Text style={styles.healthName}>Catatan Keputusan Usaha</Text>
              {health.actionTips.map((tip, idx) => (
                <Text key={idx} style={styles.tipLine}>
                  • {tip}
                </Text>
              ))}
              {report.notes ? (
                <Text style={styles.tipLine}>• Catatan tambahan: {report.notes}</Text>
              ) : null}
            </View>
          </View>
        </View>

        <Text style={styles.footer}>
          Catatan: Laporan Keuangan Usaha Standar UMKM ini disusun dari pembukuan harian pemilik usaha di aplikasi Sakti sebagai alat bantu evaluasi dan pengambilan keputusan usaha secara mandiri.
        </Text>
      </Page>
    </Document>
  );
}
