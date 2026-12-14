import React, { useState, useEffect, useCallback } from 'react';
import { apiClient } from '../api/client';
import type { DailySalesSummary, OrderReceipt } from '../types/pos';

interface SalesReportTabProps {
  onSelectReceipt: (receipt: OrderReceipt) => void;
}

export const SalesReportTab: React.FC<SalesReportTabProps> = ({ onSelectReceipt }) => {
  const todayStr = new Date().toISOString().slice(0, 10);
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [receiptSearch, setReceiptSearch] = useState<string>('');
  const [report, setReport] = useState<DailySalesSummary | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [exporting, setExporting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const loadReport = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.get<DailySalesSummary>('/orders/daily-report', {
        params: {
          report_date: selectedDate,
          search: receiptSearch.trim() || undefined,
        },
      });
      setReport(res.data);
    } catch {
      setError('နေ့စဉ်အရောင်းစာရင်း ရယူရာတွင် အမှားအယွင်းရှိနေပါသည်။');
    } finally {
      setLoading(false);
    }
  }, [selectedDate, receiptSearch]);

  const handleExportCsv = async () => {
    setExporting(true);
    setError(null);
    try {
      const res = await apiClient.get<Blob>('/orders/daily-report/export.csv', {
        params: {
          report_date: selectedDate,
          search: receiptSearch.trim() || undefined,
        },
        responseType: 'blob',
      });

      const blobUrl = window.URL.createObjectURL(
        new Blob([res.data], { type: 'text/csv;charset=utf-8;' })
      );
      const link = document.createElement('a');
      link.href = blobUrl;
      link.setAttribute('download', `sales-report-${selectedDate}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(blobUrl);
    } catch {
      setError('CSV ဖိုင် Export ထုတ်ယူရာတွင် အမှားအယွင်းရှိနေပါသည်။');
    } finally {
      setExporting(false);
    }
  };

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  return (
    <div className="max-w-7xl w-full mx-auto p-4 sm:p-6 space-y-6 animate-tab-enter">
      {/* Filter Controls */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs p-4 sm:p-5 flex flex-wrap gap-4 items-end justify-between transition-colors">
        <div className="flex flex-wrap gap-4 items-end">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              ရက်စွဲ ရွေးချယ်ရန်
            </label>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-800 focus:border-indigo-500 outline-none transition-all"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              ပြေစာနံပါတ် ရှာရန်
            </label>
            <input
              type="text"
              value={receiptSearch}
              onChange={(e) => setReceiptSearch(e.target.value)}
              placeholder="ဥပမာ - INV-20261214..."
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-3.5 py-2 text-sm text-slate-900 dark:text-white w-56 focus:bg-white dark:focus:bg-slate-800 focus:border-indigo-500 outline-none transition-all"
            />
          </div>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={exporting}
            className="btn-shimmer rounded-xl bg-teal-600 hover:bg-teal-700 active:scale-95 disabled:bg-slate-300 dark:disabled:bg-slate-800 text-white text-xs sm:text-sm font-semibold px-4 py-2.5 shadow-2xs transition-all cursor-pointer"
          >
            {exporting ? 'Export လုပ်နေသည်...' : 'Export CSV'}
          </button>

          <button
            type="button"
            onClick={loadReport}
            disabled={loading}
            className="rounded-xl bg-slate-900 dark:bg-indigo-600 hover:bg-slate-800 dark:hover:bg-indigo-500 active:scale-95 text-white text-xs sm:text-sm font-semibold px-4 py-2.5 transition-all cursor-pointer"
          >
            {loading ? 'ရှာနေသည်...' : 'စာရင်းပြန်ကြည့်မည်'}
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200 px-4 py-3 text-sm">
          {error}
        </div>
      )}

      {/* Daily Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 num-tabular">
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs p-5 hover:-translate-y-0.5 transition-all duration-200">
          <p className="text-xs text-slate-500 dark:text-slate-400 font-semibold">
            စုစုပေါင်း နေ့စဉ်ရောင်းရငွေ
          </p>
          <p className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1.5">
            {(report?.total_revenue ?? 0).toLocaleString()} Ks
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs p-5 hover:-translate-y-0.5 transition-all duration-200">
          <p className="text-xs text-slate-500 dark:text-slate-400 font-semibold">
            စုစုပေါင်း ပြေစာအရေအတွက်
          </p>
          <p className="text-2xl font-extrabold text-indigo-600 dark:text-indigo-400 mt-1.5">
            {report?.total_orders ?? 0} စောင်
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs p-5 hover:-translate-y-0.5 transition-all duration-200">
          <p className="text-xs text-slate-500 dark:text-slate-400 font-semibold">
            စုစုပေါင်း ပြန်အမ်းငွေ
          </p>
          <p className="text-2xl font-extrabold text-teal-600 dark:text-teal-400 mt-1.5">
            {(report?.total_change_given ?? 0).toLocaleString()} Ks
          </p>
        </div>
      </div>

      {/* Receipts Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs overflow-hidden transition-colors">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center">
          <h2 className="font-bold text-slate-900 dark:text-white">
            ပြေစာမှတ်တမ်းများ ({report?.report_date ?? selectedDate})
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50/90 dark:bg-slate-800/70 border-b border-slate-100 dark:border-slate-800 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-3.5 px-4">ပြေစာနံပါတ်</th>
                <th className="py-3.5 px-4">အချိန်</th>
                <th className="py-3.5 px-4 text-right">ကျသင့်ငွေ</th>
                <th className="py-3.5 px-4 text-right">ပေးငွေ</th>
                <th className="py-3.5 px-4 text-right">ပြန်အမ်းငွေ</th>
                <th className="py-3.5 px-4 text-right">အသေးစိတ်</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 num-tabular">
              {(report?.orders ?? []).length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400 dark:text-slate-500">
                    ရွေးချယ်ထားသော ရက်စွဲအတွက် ပြေစာမှတ်တမ်း မရှိပါ။
                  </td>
                </tr>
              ) : (
                report!.orders.map((order) => (
                  <tr
                    key={order.id}
                    className="hover:bg-indigo-50/30 dark:hover:bg-slate-800/50 transition-colors"
                  >
                    <td className="py-3.5 px-4 font-mono font-semibold text-slate-800 dark:text-slate-100">
                      {order.receipt_number}
                    </td>
                    <td className="py-3.5 px-4 text-slate-500 dark:text-slate-400">
                      {new Date(order.created_at).toLocaleTimeString()}
                    </td>
                    <td className="py-3.5 px-4 text-right font-semibold text-slate-900 dark:text-white">
                      {order.total_amount.toLocaleString()} Ks
                    </td>
                    <td className="py-3.5 px-4 text-right text-slate-600 dark:text-slate-300">
                      {order.paid_amount.toLocaleString()} Ks
                    </td>
                    <td className="py-3.5 px-4 text-right text-teal-700 dark:text-teal-300 font-medium">
                      {order.change_amount.toLocaleString()} Ks
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => onSelectReceipt(order)}
                        className="rounded-xl bg-indigo-50 dark:bg-indigo-950/70 hover:bg-indigo-100 dark:hover:bg-indigo-900/70 text-indigo-700 dark:text-indigo-300 font-semibold text-xs px-3 py-1.5 transition cursor-pointer"
                      >
                        ကြည့်ရန်
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};