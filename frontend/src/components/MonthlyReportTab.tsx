import React, { useState, useEffect, useCallback } from 'react';
import { apiClient } from '../api/client';
import type { MonthlySalesSummary, OrderReceipt } from '../types/pos';

interface MonthlyReportTabProps {
  onSelectReceipt: (receipt: OrderReceipt) => void;
}

export const MonthlyReportTab: React.FC<MonthlyReportTabProps> = ({ onSelectReceipt }) => {
  const defaultMonth = new Date().toISOString().slice(0, 7);
  const [selectedMonth, setSelectedMonth] = useState<string>(defaultMonth);
  const [report, setReport] = useState<MonthlySalesSummary | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const loadMonthlyReport = useCallback(async () => {
    const parts = selectedMonth.split('-');
    const yearNum = parseInt(parts[0], 10);
    const monthNum = parseInt(parts[1], 10);

    if (isNaN(yearNum) || isNaN(monthNum) || monthNum < 1 || monthNum > 12) {
      setError('လ/နှစ် ရွေးချယ်မှု မှန်ကန်စွာ ပြုလုပ်ပါ။');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.get<MonthlySalesSummary>('/orders/monthly-report', {
        params: { year: yearNum, month: monthNum },
      });
      setReport(res.data);
    } catch {
      setError('လစဉ်အရောင်းစာရင်း ရယူရာတွင် အမှားအယွင်းရှိနေပါသည်။');
    } finally {
      setLoading(false);
    }
  }, [selectedMonth]);

  useEffect(() => {
    loadMonthlyReport();
  }, [loadMonthlyReport]);

  const maxSoldQty =
    report && report.top_products.length > 0
      ? Math.max(...report.top_products.map((p) => p.total_quantity_sold), 1)
      : 1;

  return (
    <div className="max-w-7xl w-full mx-auto p-4 sm:p-6 space-y-6 animate-tab-enter">
      {/* Month Filter Bar */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs p-4 sm:p-5 flex flex-wrap gap-4 items-end justify-between transition-colors">
        <div>
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
            လစဉ်အစီရင်ခံစာ ရွေးချယ်ရန် (YYYY-MM)
          </label>
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-800 focus:border-indigo-500 outline-none transition-all"
          />
        </div>

        <button
          type="button"
          onClick={loadMonthlyReport}
          disabled={loading}
          className="rounded-xl bg-slate-900 dark:bg-indigo-600 hover:bg-slate-800 dark:hover:bg-indigo-500 active:scale-95 text-white text-xs sm:text-sm font-semibold px-4 py-2.5 transition-all cursor-pointer"
        >
          {loading ? 'တွက်ချက်နေသည်...' : 'အစီရင်ခံစာ ပြန်ကြည့်မည်'}
        </button>
      </div>

      {error && (
        <div className="rounded-2xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200 px-4 py-3 text-sm">
          {error}
        </div>
      )}

      {/* Monthly KPI Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 num-tabular">
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs p-5 hover:-translate-y-0.5 transition-all duration-200">
          <p className="text-xs text-slate-500 dark:text-slate-400 font-semibold">
            လစဉ် စုစုပေါင်း ရောင်းရငွေ
          </p>
          <p className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1.5">
            {(report?.total_revenue ?? 0).toLocaleString()} Ks
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs p-5 hover:-translate-y-0.5 transition-all duration-200">
          <p className="text-xs text-slate-500 dark:text-slate-400 font-semibold">
            ရောင်းချရသည့် ပစ္စည်းအရေအတွက်
          </p>
          <p className="text-2xl font-extrabold text-teal-600 dark:text-teal-400 mt-1.5">
            {(report?.total_units_sold ?? 0).toLocaleString()} ခု
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs p-5 hover:-translate-y-0.5 transition-all duration-200">
          <p className="text-xs text-slate-500 dark:text-slate-400 font-semibold">
            စုစုပေါင်း ပြေစာအရေအတွက်
          </p>
          <p className="text-2xl font-extrabold text-indigo-600 dark:text-indigo-400 mt-1.5">
            {(report?.total_orders ?? 0).toLocaleString()} စောင်
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs p-5 hover:-translate-y-0.5 transition-all duration-200">
          <p className="text-xs text-slate-500 dark:text-slate-400 font-semibold">
            ပြေစာတစ်စောင် ပျမ်းမျှတန်ဖိုး
          </p>
          <p className="text-2xl font-extrabold text-amber-600 dark:text-amber-400 mt-1.5">
            {(report?.average_order_value ?? 0).toLocaleString()} Ks
          </p>
        </div>
      </div>

      {/* Best-Selling Products Ranking */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs p-5 sm:p-6 transition-colors">
        <div className="flex flex-wrap justify-between items-center border-b border-slate-100 dark:border-slate-800 pb-3.5 mb-5 gap-2">
          <div>
            <h2 className="font-bold text-slate-900 dark:text-white">
              အရောင်းရဆုံး ပစ္စည်းများ ({report?.report_month ?? selectedMonth})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              ရောင်းအား (Quantity) အလိုက် အစဉ်လိုက် ပြသထားပါသည်
            </p>
          </div>
        </div>

        {(report?.top_products ?? []).length === 0 ? (
          <p className="text-slate-400 dark:text-slate-500 text-center py-8 text-sm">
            ဤလအတွက် ရောင်းချပြီးသော ပစ္စည်းမှတ်တမ်း မရှိသေးပါ။
          </p>
        ) : (
          <div className="space-y-4 num-tabular">
            {report!.top_products.map((prod, idx) => {
              const widthPct = Math.max(
                6,
                Math.round((prod.total_quantity_sold / maxSoldQty) * 100)
              );
              return (
                <div key={prod.product_id} className="space-y-1.5">
                  <div className="flex flex-wrap justify-between items-center text-sm gap-2">
                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded-full bg-indigo-50 dark:bg-indigo-950/80 text-indigo-700 dark:text-indigo-300 text-xs font-bold inline-flex items-center justify-center">
                        {idx + 1}
                      </span>
                      <span className="font-semibold text-slate-800 dark:text-slate-100">
                        {prod.product_name}
                      </span>
                      <span className="text-xs font-mono text-slate-400">({prod.barcode})</span>
                    </div>
                    <div className="text-right text-xs sm:text-sm">
                      <span className="font-bold text-teal-700 dark:text-teal-300">
                        {prod.total_quantity_sold.toLocaleString()} ခု ရောင်းရ
                      </span>
                      <span className="mx-2 text-slate-300 dark:text-slate-600">|</span>
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {prod.total_revenue.toLocaleString()} Ks
                      </span>
                    </div>
                  </div>
                  <div className="w-full bg-slate-100 dark:bg-slate-800 h-2.5 rounded-full overflow-hidden">
                    <div
                      className="bg-gradient-to-r from-indigo-600 to-teal-500 h-2.5 rounded-full animate-bar-grow"
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Monthly Orders List */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs overflow-hidden transition-colors">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <h2 className="font-bold text-slate-900 dark:text-white">လစဉ် ပြေစာစာရင်း</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50/90 dark:bg-slate-800/70 border-b border-slate-100 dark:border-slate-800 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-3.5 px-4">ပြေစာနံပါတ်</th>
                <th className="py-3.5 px-4">ရက်စွဲ/အချိန်</th>
                <th className="py-3.5 px-4 text-right">ကျသင့်ငွေ</th>
                <th className="py-3.5 px-4 text-right">ပြေစာ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 num-tabular">
              {(report?.orders ?? []).length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-10 text-center text-slate-400 dark:text-slate-500">
                    ပြေစာမှတ်တမ်း မရှိပါ။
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
                      {new Date(order.created_at).toLocaleString()}
                    </td>
                    <td className="py-3.5 px-4 text-right font-semibold text-slate-900 dark:text-white">
                      {order.total_amount.toLocaleString()} Ks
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