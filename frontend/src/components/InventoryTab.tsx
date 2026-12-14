import React, { useState } from 'react';
import { apiClient } from '../api/client';
import type {
  Product,
  ProductCreatePayload,
  ProductRestockPayload,
  ProductScheduleUpdatePayload,
} from '../types/pos';

interface InventoryTabProps {
  products: Product[];
  onProductsChanged: () => Promise<void>;
}

export const InventoryTab: React.FC<InventoryTabProps> = ({ products, onProductsChanged }) => {
  const [barcode, setBarcode] = useState('');
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [stock, setStock] = useState('');
  const [timeRestricted, setTimeRestricted] = useState(false);
  const [saleStart, setSaleStart] = useState('08:00');
  const [saleEnd, setSaleEnd] = useState('23:59');

  const [filterQuery, setFilterQuery] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

  const [restockTarget, setRestockTarget] = useState<Product | null>(null);
  const [addQty, setAddQty] = useState('');
  const [newPrice, setNewPrice] = useState('');
  const [restocking, setRestocking] = useState(false);

  const [scheduleTarget, setScheduleTarget] = useState<Product | null>(null);
  const [schedEnabled, setSchedEnabled] = useState(false);
  const [schedStart, setSchedStart] = useState('08:00');
  const [schedEnd, setSchedEnd] = useState('23:59');
  const [savingSchedule, setSavingSchedule] = useState(false);

  const generateAutoBarcode = () => {
    setBarcode(`BC${Date.now().toString().slice(-8)}`);
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    const parsedPrice = parseFloat(price);
    const parsedStock = parseInt(stock, 10);

    if (!barcode.trim() || !name.trim()) {
      setFeedback({ type: 'error', msg: 'Barcode နှင့် ပစ္စည်းအမည် ဖြည့်သွင်းပါ။' });
      return;
    }
    if (isNaN(parsedPrice) || parsedPrice <= 0) {
      setFeedback({ type: 'error', msg: 'ရောင်းဈေးကို 0 ထက်ကြီးသော ဂဏန်းထည့်ပါ။' });
      return;
    }
    if (isNaN(parsedStock) || parsedStock < 0) {
      setFeedback({ type: 'error', msg: 'အစပိုင်း Stock ကို 0 သို့မဟုတ် 0 ထက်ကြီးသော ကိန်းပြည့်ထည့်ပါ။' });
      return;
    }

    setSubmitting(true);
    try {
      const payload: ProductCreatePayload = {
        barcode: barcode.trim(),
        name: name.trim(),
        price: parsedPrice,
        stock: parsedStock,
        time_restriction_enabled: timeRestricted,
        sale_start_time: timeRestricted ? saleStart : null,
        sale_end_time: timeRestricted ? saleEnd : null,
      };
      await apiClient.post('/products/', payload);
      setFeedback({ type: 'success', msg: `'${payload.name}' ပစ္စည်းအသစ် ထည့်သွင်းပြီးပါပြီ။` });
      setBarcode('');
      setName('');
      setPrice('');
      setStock('');
      setTimeRestricted(false);
      await onProductsChanged();
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { detail?: string } } };
      setFeedback({
        type: 'error',
        msg: axiosErr.response?.data?.detail || 'ပစ္စည်းထည့်သွင်းရာတွင် အမှားအယွင်းရှိပါသည်။',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const openRestockModal = (product: Product) => {
    setRestockTarget(product);
    setAddQty('');
    setNewPrice('');
    setFeedback(null);
  };

  const handleRestockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restockTarget) return;

    const qtyNum = parseInt(addQty, 10);
    if (isNaN(qtyNum) || qtyNum <= 0) {
      setFeedback({ type: 'error', msg: 'ထပ်ဖြည့်မည့် Stock အရေအတွက်ကို 0 ထက်ကြီးသော ကိန်းပြည့်ထည့်ပါ။' });
      return;
    }

    const payload: ProductRestockPayload = { add_quantity: qtyNum };
    if (newPrice.trim() !== '') {
      const parsedNewPrice = parseFloat(newPrice);
      if (isNaN(parsedNewPrice) || parsedNewPrice <= 0) {
        setFeedback({ type: 'error', msg: 'ဈေးနှုန်းအသစ်သည် 0 ထက်ကြီးရပါမည်။' });
        return;
      }
      payload.new_price = parsedNewPrice;
    }

    setRestocking(true);
    try {
      await apiClient.post(`/products/${restockTarget.id}/restock`, payload);
      setFeedback({
        type: 'success',
        msg: `'${restockTarget.name}' အတွက် Stock +${qtyNum} ဖြည့်တင်းပြီးပါပြီ။`,
      });
      setRestockTarget(null);
      await onProductsChanged();
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { detail?: string } } };
      setFeedback({
        type: 'error',
        msg: axiosErr.response?.data?.detail || 'Stock ဖြည့်တင်းရာတွင် အမှားအယွင်းရှိပါသည်။',
      });
    } finally {
      setRestocking(false);
    }
  };

  const openScheduleModal = (product: Product) => {
    setScheduleTarget(product);
    setSchedEnabled(product.time_restriction_enabled);
    setSchedStart(product.sale_start_time || '08:00');
    setSchedEnd(product.sale_end_time || '23:59');
    setFeedback(null);
  };

  const handleScheduleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!scheduleTarget) return;
    setSavingSchedule(true);
    try {
      const payload: ProductScheduleUpdatePayload = {
        time_restriction_enabled: schedEnabled,
        sale_start_time: schedEnabled ? schedStart : null,
        sale_end_time: schedEnabled ? schedEnd : null,
      };
      await apiClient.patch(`/products/${scheduleTarget.id}/schedule`, payload);
      setFeedback({
        type: 'success',
        msg: `'${scheduleTarget.name}' ရောင်းချိန် သတ်မှတ်ချက်ကို သိမ်းဆည်းပြီးပါပြီ။`,
      });
      setScheduleTarget(null);
      await onProductsChanged();
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { detail?: string } } };
      setFeedback({
        type: 'error',
        msg: axiosErr.response?.data?.detail || 'ရောင်းချိန် သိမ်းဆည်းရာတွင် အမှားအယွင်းရှိပါသည်။',
      });
    } finally {
      setSavingSchedule(false);
    }
  };

  const visibleProducts = products.filter(
    (p) =>
      p.name.toLowerCase().includes(filterQuery.toLowerCase()) ||
      p.barcode.toLowerCase().includes(filterQuery.toLowerCase())
  );

  const lowStockCount = products.filter((p) => p.stock <= 5).length;

  return (
    <div className="max-w-7xl w-full mx-auto p-4 sm:p-6 space-y-6 animate-tab-enter">
      {feedback && (
        <div
          className={`rounded-2xl px-4 py-3 text-sm font-medium flex items-center justify-between border animate-tab-enter ${
            feedback.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
              : 'bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
          }`}
        >
          <span>{feedback.msg}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="font-bold px-2 hover:opacity-70 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs p-5 sm:p-6 transition-colors">
          <div className="mb-5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              New Item
            </span>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
              ပစ္စည်းအသစ်နှင့် Barcode မှတ်ရန်
            </h2>
          </div>

          <form onSubmit={handleCreateProduct} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Barcode
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={barcode}
                  onChange={(e) => setBarcode(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') e.preventDefault();
                  }}
                  placeholder="8851234567890"
                  className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-3.5 py-2.5 text-sm font-mono text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-800 focus:border-indigo-500 outline-none"
                />
                <button
                  type="button"
                  onClick={generateAutoBarcode}
                  className="rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold px-3 py-2.5 cursor-pointer"
                >
                  Auto Code
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                ပစ္စည်းအမည်
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="ဥပမာ - Beer / Alcohol"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-800 focus:border-indigo-500 outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  ရောင်းဈေး (Ks)
                </label>
                <input
                  type="number"
                  step="any"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="3000"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white num-tabular focus:bg-white dark:focus:bg-slate-800 focus:border-indigo-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  အစပိုင်း Stock
                </label>
                <input
                  type="number"
                  value={stock}
                  onChange={(e) => setStock(e.target.value)}
                  placeholder="25"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white num-tabular focus:bg-white dark:focus:bg-slate-800 focus:border-indigo-500 outline-none"
                />
              </div>
            </div>

            <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3.5 space-y-3">
              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  ရောင်းချိန် ကန့်သတ်မည် (7-Eleven Style)
                </span>
                <input
                  type="checkbox"
                  checked={timeRestricted}
                  onChange={(e) => setTimeRestricted(e.target.checked)}
                  className="rounded accent-indigo-600 w-4 h-4"
                />
              </label>

              {timeRestricted && (
                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">စတင်ချိန်</label>
                    <input
                      type="time"
                      value={saleStart}
                      onChange={(e) => setSaleStart(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">ပြီးဆုံးချိန်</label>
                    <input
                      type="time"
                      value={saleEnd}
                      onChange={(e) => setSaleEnd(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="btn-shimmer w-full rounded-xl bg-indigo-600 hover:bg-indigo-700 active:scale-[0.99] disabled:bg-slate-300 dark:disabled:bg-slate-800 text-white font-semibold py-3 text-sm shadow-sm shadow-indigo-600/20 transition-all cursor-pointer"
            >
              {submitting ? 'သိမ်းဆည်းနေသည်...' : 'ပစ္စည်းစာရင်းထဲ ထည့်မည်'}
            </button>
          </form>
        </div>

        <div className="lg:col-span-8 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs overflow-hidden transition-colors">
          <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                လက်ရှိပစ္စည်းနှင့် Stock စာရင်း
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 num-tabular">
                စုစုပေါင်း {products.length} မျိုး • လက်ကျန်နည်းနေသည် ({lowStockCount})
              </p>
            </div>
            <input
              type="text"
              value={filterQuery}
              onChange={(e) => setFilterQuery(e.target.value)}
              placeholder="အမည် သို့မဟုတ် Barcode ရှာရန်..."
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-3.5 py-2 text-sm text-slate-900 dark:text-white w-full sm:w-64 focus:bg-white dark:focus:bg-slate-800 focus:border-indigo-500 outline-none"
            />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50/90 dark:bg-slate-800/70 border-b border-slate-100 dark:border-slate-800 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th className="py-3.5 px-4">Barcode</th>
                  <th className="py-3.5 px-4">ပစ္စည်း / ရောင်းချိန်</th>
                  <th className="py-3.5 px-4 text-right">ဈေးနှုန်း</th>
                  <th className="py-3.5 px-4 text-right">လက်ကျန်</th>
                  <th className="py-3.5 px-4 text-right">လုပ်ဆောင်ချက်</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {visibleProducts.map((item) => (
                  <tr
                    key={item.id}
                    className="hover:bg-indigo-50/30 dark:hover:bg-slate-800/50 transition-colors"
                  >
                    <td className="py-3.5 px-4 font-mono text-xs text-slate-500 dark:text-slate-400">
                      {item.barcode}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-800 dark:text-slate-100">
                        {item.name}
                      </div>
                      {item.time_restriction_enabled ? (
                        <span className="inline-block mt-1 text-[11px] font-mono px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 ring-1 ring-amber-600/20">
                          {item.sale_start_time} - {item.sale_end_time}
                        </span>
                      ) : (
                        <span className="inline-block mt-1 text-[11px] text-slate-400">
                          ၂၄ နာရီ ရောင်းချခွင့်
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right font-semibold text-slate-900 dark:text-white num-tabular">
                      {item.price.toLocaleString()} Ks
                    </td>
                    <td className="py-3.5 px-4 text-right num-tabular">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          item.stock <= 5
                            ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 ring-1 ring-rose-600/20'
                            : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 ring-1 ring-emerald-600/20'
                        }`}
                      >
                        {item.stock}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right space-x-1.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openScheduleModal(item)}
                        className="rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold px-2.5 py-1.5 transition cursor-pointer"
                      >
                        အချိန်ညှိရန်
                      </button>
                      <button
                        type="button"
                        onClick={() => openRestockModal(item)}
                        className="rounded-xl bg-teal-600 hover:bg-teal-700 active:scale-95 text-white text-xs font-semibold px-3 py-1.5 shadow-2xs transition cursor-pointer"
                      >
                        + Stock
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Restock Modal */}
      {restockTarget && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-slate-100 dark:border-slate-800 animate-modal-enter">
            <h3 className="font-bold text-lg text-slate-900 dark:text-white">Stock ဖြည့်တင်းရန်</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 num-tabular">
              ပစ္စည်း:{' '}
              <strong className="text-slate-900 dark:text-white">{restockTarget.name}</strong>{' '}
              (လက်ကျန်: {restockTarget.stock})
            </p>

            <form onSubmit={handleRestockSubmit} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  ထပ်မံပေါင်းထည့်မည့် အရေအတွက်
                </label>
                <input
                  type="number"
                  value={addQty}
                  onChange={(e) => setAddQty(e.target.value)}
                  placeholder="ဥပမာ - 20"
                  autoFocus
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white num-tabular focus:bg-white dark:focus:bg-slate-800 focus:border-teal-600 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  ဈေးနှုန်းအသစ် (မပြောင်းလိုပါက လွတ်ထားပါ)
                </label>
                <input
                  type="number"
                  step="any"
                  value={newPrice}
                  onChange={(e) => setNewPrice(e.target.value)}
                  placeholder={`${restockTarget.price}`}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white num-tabular focus:bg-white dark:focus:bg-slate-800 focus:border-teal-600 outline-none"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRestockTarget(null)}
                  className="flex-1 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 py-2.5 font-semibold text-xs transition cursor-pointer"
                >
                  မလုပ်တော့ပါ
                </button>
                <button
                  type="submit"
                  disabled={restocking}
                  className="flex-1 rounded-xl bg-teal-600 hover:bg-teal-700 text-white py-2.5 font-semibold text-xs shadow-xs transition cursor-pointer"
                >
                  {restocking ? 'သိမ်းနေသည်...' : 'အတည်ပြုမည်'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Time Window Modal */}
      {scheduleTarget && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-slate-100 dark:border-slate-800 animate-modal-enter">
            <h3 className="font-bold text-lg text-slate-900 dark:text-white">
              ရောင်းချိန် ကန့်သတ်ရန်
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              ပစ္စည်း: <strong className="text-slate-900 dark:text-white">{scheduleTarget.name}</strong>
            </p>

            <form onSubmit={handleScheduleSubmit} className="mt-4 space-y-4">
              <label className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-700 p-3 cursor-pointer">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  အချိန်ကန့်သတ်ချက် အသုံးပြုမည်
                </span>
                <input
                  type="checkbox"
                  checked={schedEnabled}
                  onChange={(e) => setSchedEnabled(e.target.checked)}
                  className="rounded accent-indigo-600 w-4 h-4"
                />
              </label>

              {schedEnabled && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Start Time
                    </label>
                    <input
                      type="time"
                      value={schedStart}
                      onChange={(e) => setSchedStart(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      End Time
                    </label>
                    <input
                      type="time"
                      value={schedEnd}
                      onChange={(e) => setSchedEnd(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white"
                    />
                  </div>
                </div>
              )}

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setScheduleTarget(null)}
                  className="flex-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 py-2.5 font-semibold text-xs cursor-pointer"
                >
                  မလုပ်တော့ပါ
                </button>
                <button
                  type="submit"
                  disabled={savingSchedule}
                  className="flex-1 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white py-2.5 font-semibold text-xs cursor-pointer"
                >
                  {savingSchedule ? 'သိမ်းနေသည်...' : 'သိမ်းဆည်းမည်'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};