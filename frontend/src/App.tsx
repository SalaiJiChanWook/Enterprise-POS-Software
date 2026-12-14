import React, { useState, useEffect, useCallback } from 'react';
import { apiClient, tokenStorage } from './api/client';
import type { AuthUser, CartItem, OrderReceipt, Product } from './types/pos';
import { LoginModal } from './components/LoginModal';
import { SalesReportTab } from './components/SalesReportTab';
import { InventoryTab } from './components/InventoryTab';
import { MonthlyReportTab } from './components/MonthlyReportTab';
import { UsersTab } from './components/UsersTab';

type ActiveTab = 'pos' | 'inventory' | 'daily_reports' | 'monthly_reports' | 'users';
const THEME_STORAGE_KEY = 'pos_theme_mode';

const SunIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2" />
    <path d="M12 20v2" />
    <path d="m4.93 4.93 1.41 1.41" />
    <path d="m17.66 17.66 1.41 1.41" />
    <path d="M2 12h2" />
    <path d="M20 12h2" />
    <path d="m6.34 17.66-1.41 1.41" />
    <path d="m19.07 4.93-1.41 1.41" />
  </svg>
);

const MoonIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
  </svg>
);

export default function App() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    return saved === 'dark';
  });

  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [authChecking, setAuthChecking] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<ActiveTab>('pos');
  const [products, setProducts] = useState<Product[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [search, setSearch] = useState('');
  const [paidAmount, setPaidAmount] = useState<string>('');
  const [mobileCartOpen, setMobileCartOpen] = useState<boolean>(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<OrderReceipt | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
      localStorage.setItem(THEME_STORAGE_KEY, 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem(THEME_STORAGE_KEY, 'light');
    }
  }, [darkMode]);

  const handleLogout = useCallback(() => {
    tokenStorage.clear();
    setCurrentUser(null);
    setActiveTab('pos');
    setCart([]);
    setProducts([]);
    setMobileCartOpen(false);
    setError(null);
  }, []);

  useEffect(() => {
    const verifySession = async () => {
      const savedToken = tokenStorage.get();
      if (!savedToken) {
        setAuthChecking(false);
        return;
      }
      try {
        const res = await apiClient.get<AuthUser>('/auth/me');
        setCurrentUser(res.data);
      } catch {
        tokenStorage.clear();
        setCurrentUser(null);
      } finally {
        setAuthChecking(false);
      }
    };
    verifySession();
  }, []);

  const fetchProducts = useCallback(async () => {
    if (!currentUser) return;
    try {
      const res = await apiClient.get<Product[]>('/products/');
      setProducts(res.data);
    } catch (err: unknown) {
      const axiosErr = err as { response?: { status?: number } };
      if (axiosErr.response?.status === 401) {
        handleLogout();
        return;
      }
      setError('ပစ္စည်းစာရင်း ရယူရာတွင် အမှားအယွင်းရှိနေပါသည်။ Server ကို စစ်ဆေးပါ။');
    }
  }, [currentUser, handleLogout]);

  useEffect(() => {
    if (currentUser) {
      fetchProducts();
    }
  }, [currentUser, fetchProducts]);

  const isAdmin = currentUser?.role === 'admin';

  const switchTab = (tab: ActiveTab) => {
    setError(null);
    setMobileCartOpen(false);
    if (tab !== 'pos' && !isAdmin) {
      setError('ဤ Tab ကို Admin Role ဖြင့်သာ ကြည့်ရှုခွင့်ရှိပါသည်။');
      setActiveTab('pos');
      return;
    }
    setActiveTab(tab);
  };

  const addToCart = (product: Product) => {
    setError(null);
    if (product.stock <= 0) {
      setError(`'${product.name}' ပစ္စည်းပြတ်နေပါသည်။`);
      return;
    }

    setCart((prev) => {
      const existing = prev.find((item) => item.product.id === product.id);
      if (existing) {
        if (existing.quantity + 1 > product.stock) {
          setError(`'${product.name}' လက်ကျန် (${product.stock}) ထက် ပိုထည့်၍မရပါ။`);
          return prev;
        }
        return prev.map((item) =>
          item.product.id === product.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
  };

  const updateQuantity = (productId: number, delta: number) => {
    setError(null);
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.product.id === productId) {
            const newQty = item.quantity + delta;
            if (newQty > item.product.stock) {
              setError(`လက်ကျန် (${item.product.stock}) ထက် ကျော်လွန်နေပါသည်။`);
              return item;
            }
            return { ...item, quantity: newQty };
          }
          return item;
        })
        .filter((item) => item.quantity > 0)
    );
  };

  const handleBarcodeKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && search.trim() !== '') {
      const matched = products.find((p) => p.barcode === search.trim());
      if (matched) {
        addToCart(matched);
        setSearch('');
      }
    }
  };

  const totalAmount = cart.reduce(
    (sum, item) => sum + item.product.price * item.quantity,
    0
  );
  const totalItemsInCart = cart.reduce((sum, item) => sum + item.quantity, 0);
  const parsedPaid = parseFloat(paidAmount);
  const liveChange = !isNaN(parsedPaid) && parsedPaid >= totalAmount ? parsedPaid - totalAmount : 0;

  const handleCheckout = async () => {
    if (cart.length === 0) return;

    if (isNaN(parsedPaid) || parsedPaid < totalAmount) {
      setError('ပေးချေငွေ မှန်ကန်စွာ ထည့်သွင်းပါ (ကျသင့်ငွေထက် မနည်းရပါ)။');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const payload = {
        items: cart.map((c) => ({
          product_id: c.product.id,
          quantity: c.quantity,
        })),
        paid_amount: parsedPaid,
      };
      const res = await apiClient.post<OrderReceipt>('/orders/checkout', payload);
      setReceipt(res.data);
      setCart([]);
      setPaidAmount('');
      setMobileCartOpen(false);
      await fetchProducts();
    } catch (err: unknown) {
      const axiosErr = err as { response?: { status?: number; data?: { detail?: string } } };
      if (axiosErr.response?.status === 401) {
        handleLogout();
        return;
      }
      setError(axiosErr.response?.data?.detail || 'ငွေရှင်းရာတွင် အမှားအယွင်း ဖြစ်ပေါ်ပါသည်။');
    } finally {
      setLoading(false);
    }
  };

  if (authChecking) {
    return (
      <div className="min-h-screen bg-[#f4f7f9] dark:bg-slate-950 text-slate-600 dark:text-slate-300 flex flex-col items-center justify-center gap-3">
        <div className="w-8 h-8 rounded-full border-3 border-indigo-600 border-t-transparent animate-spin" />
        <span className="text-xs font-medium">Session စစ်ဆေးနေပါသည်...</span>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <LoginModal
        onLoginSuccess={(user) => {
          setCurrentUser(user);
          setActiveTab('pos');
        }}
      />
    );
  }

  const filteredProducts = products.filter(
    (p) =>
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.barcode.toLowerCase().includes(search.toLowerCase())
  );

  const navItems: { key: ActiveTab; label: string; adminOnly?: boolean }[] = [
    { key: 'pos', label: 'POS' },
    { key: 'inventory', label: 'Inventory', adminOnly: true },
    { key: 'daily_reports', label: 'Daily Report', adminOnly: true },
    { key: 'monthly_reports', label: 'Monthly Report', adminOnly: true },
    { key: 'users', label: 'Users', adminOnly: true },
  ];

  const renderCartPanel = () => (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs p-5 flex flex-col justify-between h-full transition-colors">
      <div>
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3.5 mb-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              အရောင်းစာရင်း (Cart)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 num-tabular">
              ရွေးချယ်ထားသည်: {totalItemsInCart} ခု
            </p>
          </div>
          {cart.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setCart([]);
                setPaidAmount('');
              }}
              className="text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline active:scale-95 transition cursor-pointer"
            >
              Clear All
            </button>
          )}
        </div>

        {cart.length === 0 ? (
          <div className="py-14 text-center">
            <p className="text-sm font-medium text-slate-400">ပစ္စည်းများ ရွေးချယ်ပါ</p>
            <p className="text-xs text-slate-400 mt-1">
              ကတ်ကို နှိပ်ပါ သို့မဟုတ် Barcode Scan ဖတ်ပါ
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-72 overflow-y-auto pr-1 num-tabular">
            {cart.map((item) => (
              <div
                key={item.product.id}
                className="flex justify-between items-center py-3 gap-2 animate-tab-enter"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-sm text-slate-800 dark:text-slate-100 truncate">
                    {item.product.name}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {item.product.price.toLocaleString()} Ks × {item.quantity} ={' '}
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      {(item.product.price * item.quantity).toLocaleString()} Ks
                    </span>
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => updateQuantity(item.product.id, -1)}
                    className="w-7 h-7 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 active:scale-90 rounded-lg font-bold text-slate-700 dark:text-slate-200 transition cursor-pointer"
                  >
                    −
                  </button>
                  <span className="w-6 text-center text-sm font-bold text-slate-900 dark:text-slate-100">
                    {item.quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => updateQuantity(item.product.id, 1)}
                    className="w-7 h-7 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 active:scale-90 rounded-lg font-bold text-slate-700 dark:text-slate-200 transition cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="border-t border-slate-100 dark:border-slate-800 pt-4 mt-4 space-y-3.5 num-tabular">
        <div className="flex justify-between items-baseline">
          <span className="text-sm font-medium text-slate-600 dark:text-slate-300">
            စုစုပေါင်း ကျသင့်ငွေ
          </span>
          <span className="text-2xl font-extrabold text-slate-900 dark:text-white">
            {totalAmount.toLocaleString()} Ks
          </span>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
            ပေးငွေ (Paid Amount)
          </label>
          <input
            type="number"
            value={paidAmount}
            onChange={(e) => setPaidAmount(e.target.value)}
            placeholder="0"
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-3.5 py-2.5 text-right font-bold text-lg text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-800 focus:border-indigo-500 outline-none transition-all"
          />

          {totalAmount > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-2">
              <button
                type="button"
                onClick={() => setPaidAmount(String(totalAmount))}
                className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 active:scale-95 text-slate-700 dark:text-slate-200 text-xs font-semibold transition cursor-pointer"
              >
                အတိအကျ
              </button>
              {[1000, 5000, 10000].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setPaidAmount(String(totalAmount + preset))}
                  className="px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/70 hover:bg-indigo-100 dark:hover:bg-indigo-900/70 active:scale-95 text-indigo-700 dark:text-indigo-300 text-xs font-semibold transition cursor-pointer"
                >
                  +{preset.toLocaleString()}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between rounded-xl bg-teal-50/80 dark:bg-teal-950/40 border border-teal-100 dark:border-teal-900/60 px-3.5 py-2.5 text-sm">
          <span className="text-slate-600 dark:text-slate-300 font-medium">ပြန်အမ်းငွေ</span>
          <span className="font-bold text-teal-700 dark:text-teal-300">
            {liveChange.toLocaleString()} Ks
          </span>
        </div>

        <button
          type="button"
          onClick={handleCheckout}
          disabled={loading || cart.length === 0}
          className="btn-shimmer w-full rounded-xl bg-gradient-to-r from-indigo-600 via-indigo-500 to-teal-500 hover:from-indigo-700 hover:to-teal-600 active:scale-[0.98] disabled:from-slate-200 disabled:to-slate-200 dark:disabled:from-slate-800 dark:disabled:to-slate-800 disabled:text-slate-400 text-white font-bold py-3.5 text-sm shadow-md shadow-indigo-600/20 transition-all cursor-pointer disabled:cursor-not-allowed"
        >
          {loading ? 'လုပ်ဆောင်နေပါသည်...' : 'ငွေရှင်းမည် (Checkout)'}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f4f7f9] dark:bg-slate-950 text-slate-800 dark:text-slate-100 flex flex-col transition-colors">
      <header className="sticky top-0 z-30 bg-white/85 dark:bg-slate-900/85 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap justify-between items-center gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-600 to-teal-500 text-white font-extrabold flex items-center justify-center text-xs shadow-xs transition-transform hover:scale-105">
              POS
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900 dark:text-white leading-none">
                POS SYSTEM
              </h1>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                {currentUser.username} •{' '}
                <span className="font-semibold text-indigo-600 dark:text-indigo-400 uppercase">
                  {currentUser.role}
                </span>
              </span>
            </div>
          </div>

          <nav className="flex items-center gap-1 bg-slate-100/90 dark:bg-slate-800/90 p-1 rounded-2xl overflow-x-auto max-w-full">
            {navItems
              .filter((item) => !item.adminOnly || isAdmin)
              .map((item) => {
                const active = activeTab === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => switchTab(item.key)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap active:scale-95 transition-all duration-200 cursor-pointer ${
                      active
                        ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setDarkMode((prev) => !prev)}
              aria-label={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              title={darkMode ? 'Light Mode ပြောင်းရန်' : 'Dark Mode ပြောင်းရန်'}
              className="group rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 active:scale-95 text-slate-700 dark:text-amber-300 text-xs font-semibold px-3 py-2 inline-flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <span
                key={darkMode ? 'moon' : 'sun'}
                className="animate-icon-switch inline-flex items-center justify-center"
              >
                {darkMode ? (
                  <MoonIcon className="w-4 h-4 text-indigo-300" />
                ) : (
                  <SunIcon className="w-4 h-4 text-amber-500" />
                )}
              </span>
              <span className="hidden sm:inline">{darkMode ? 'Dark' : 'Light'}</span>
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:border-rose-200 hover:text-rose-700 dark:hover:text-rose-300 active:scale-95 text-slate-600 dark:text-slate-300 text-xs font-semibold px-3.5 py-2 transition-all cursor-pointer"
            >
              Logout
            </button>
          </div>
        </div>
      </header>

      {error && (
        <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 pt-4 animate-tab-enter">
          <div className="rounded-2xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 px-4 py-3 text-sm font-medium flex justify-between items-center">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setError(null)}
              className="font-bold px-2 hover:opacity-70 cursor-pointer"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {activeTab === 'pos' && (
        <div className="flex-1 max-w-7xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 p-4 sm:p-6 pb-24 lg:pb-6 items-start animate-tab-enter">
          <div className="lg:col-span-8 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs p-4 sm:p-5 flex flex-col transition-colors">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  ပစ္စည်းစာရင်း
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  ပစ္စည်းကို နှိပ်ပါ သို့မဟုတ် Barcode Scan ဖတ်ပါ
                </p>
              </div>
              <input
                type="text"
                placeholder="ပစ္စည်းအမည် ရှာရန် / Barcode..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={handleBarcodeKeyDown}
                className="w-full sm:w-72 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-800 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 outline-none transition-all"
                autoFocus
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3.5 num-tabular">
              {filteredProducts.map((product) => {
                const inCart = cart.find((c) => c.product.id === product.id);
                return (
                  <button
                    type="button"
                    key={product.id}
                    onClick={() => addToCart(product)}
                    disabled={product.stock === 0}
                    className={`group p-4 rounded-2xl border text-left transition-all duration-200 flex flex-col justify-between min-h-32 ${
                      product.stock === 0
                        ? 'bg-slate-50 dark:bg-slate-800/40 border-slate-200/70 dark:border-slate-800 opacity-50 cursor-not-allowed'
                        : 'bg-white dark:bg-slate-800/70 border-slate-200/90 dark:border-slate-700/80 hover:border-indigo-400 dark:hover:border-indigo-500 hover:shadow-md hover:-translate-y-0.5 active:scale-[0.98] cursor-pointer'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[11px] font-mono text-slate-400">
                          #{product.barcode}
                        </span>
                        {inCart && (
                          <span className="px-2 py-0.5 rounded-full bg-indigo-600 text-white text-[11px] font-bold animate-icon-switch">
                            ×{inCart.quantity}
                          </span>
                        )}
                      </div>
                      <h3 className="font-semibold text-sm text-slate-800 dark:text-slate-100 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 mt-1.5 line-clamp-2 transition-colors">
                        {product.name}
                      </h3>
                    </div>
                    <div className="mt-4 pt-2 border-t border-slate-100 dark:border-slate-700/70 flex items-baseline justify-between">
                      <p className="text-indigo-600 dark:text-indigo-400 font-bold text-sm">
                        {product.price.toLocaleString()} Ks
                      </p>
                      <p
                        className={`text-[11px] font-medium ${
                          product.stock <= 5
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-slate-400'
                        }`}
                      >
                        လက်ကျန်: {product.stock}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="hidden lg:block lg:col-span-4 sticky top-20">
            {renderCartPanel()}
          </div>
        </div>
      )}

      {activeTab === 'pos' && totalItemsInCart > 0 && (
        <div className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-slate-900/95 backdrop-blur-md text-white px-4 py-3 flex items-center justify-between shadow-2xl num-tabular animate-tab-enter">
          <div>
            <div className="text-[11px] text-slate-300">{totalItemsInCart} ခု ရွေးထားသည်</div>
            <div className="text-base font-extrabold">{totalAmount.toLocaleString()} Ks</div>
          </div>
          <button
            type="button"
            onClick={() => setMobileCartOpen(true)}
            className="btn-shimmer rounded-xl bg-indigo-500 hover:bg-indigo-400 active:scale-95 text-white text-xs font-bold px-4 py-2.5 transition cursor-pointer"
          >
            ငွေရှင်းရန် ကြည့်မည်
          </button>
        </div>
      )}

      {mobileCartOpen && (
        <div className="lg:hidden fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-end">
          <div className="w-full max-h-[88vh] overflow-y-auto bg-white dark:bg-slate-900 rounded-t-3xl p-4 animate-modal-enter">
            <div className="flex justify-between items-center mb-2 px-1">
              <span className="text-xs font-semibold text-slate-400">Checkout Drawer</span>
              <button
                type="button"
                onClick={() => setMobileCartOpen(false)}
                className="text-xs font-bold text-slate-600 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 px-3 py-1 rounded-full cursor-pointer"
              >
                ပိတ်မည် ✕
              </button>
            </div>
            {renderCartPanel()}
          </div>
        </div>
      )}

      {activeTab === 'inventory' && isAdmin && (
        <InventoryTab products={products} onProductsChanged={fetchProducts} />
      )}

      {activeTab === 'daily_reports' && isAdmin && (
        <SalesReportTab onSelectReceipt={(selected) => setReceipt(selected)} />
      )}

      {activeTab === 'monthly_reports' && isAdmin && (
        <MonthlyReportTab onSelectReceipt={(selected) => setReceipt(selected)} />
      )}

      {activeTab === 'users' && isAdmin && <UsersTab currentUser={currentUser} />}

      {receipt && (
        <div className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div
            id="pos-printable-receipt"
            className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-100 dark:border-slate-800 num-tabular animate-modal-enter"
          >
            <div className="text-center border-b border-dashed border-slate-300 dark:border-slate-700 pb-4">
              <span className="text-[11px] font-bold uppercase tracking-widest text-indigo-600 dark:text-indigo-400">
                POS SYSTEM
              </span>
              <h3 className="font-extrabold text-xl text-slate-900 dark:text-white mt-0.5">
                ငွေရှင်းပြေစာ (RECEIPT)
              </h3>
              <p className="font-mono text-xs text-slate-500 dark:text-slate-400 mt-1">
                {receipt.receipt_number}
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {new Date(receipt.created_at).toLocaleString()}
              </p>
            </div>

            {receipt.items && receipt.items.length > 0 && (
              <div className="border-b border-dashed border-slate-300 dark:border-slate-700 py-3.5 my-2 space-y-2 text-xs">
                {receipt.items.map((line, idx) => (
                  <div key={`${line.product_id}-${idx}`} className="flex justify-between gap-2">
                    <span className="text-slate-700 dark:text-slate-300">
                      {line.product_name} × {line.quantity}
                    </span>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {line.line_total.toLocaleString()} Ks
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div className="py-3 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">ကျသင့်ငွေ:</span>
                <span className="font-bold text-slate-900 dark:text-white">
                  {receipt.total_amount.toLocaleString()} Ks
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">ပေးငွေ:</span>
                <span>{receipt.paid_amount.toLocaleString()} Ks</span>
              </div>
              <div className="flex justify-between text-base font-extrabold text-teal-600 dark:text-teal-400 border-t border-slate-100 dark:border-slate-800 pt-2.5">
                <span>ပြန်အမ်းငွေ:</span>
                <span>{receipt.change_amount.toLocaleString()} Ks</span>
              </div>
            </div>

            <div className="flex gap-2 mt-3">
              <button
                type="button"
                onClick={() => window.print()}
                className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 active:scale-95 text-slate-800 dark:text-slate-100 py-2.5 text-sm font-semibold transition cursor-pointer"
              >
                Print ထုတ်မည်
              </button>
              <button
                type="button"
                onClick={() => setReceipt(null)}
                className="flex-1 rounded-xl bg-slate-900 dark:bg-indigo-600 hover:bg-slate-800 dark:hover:bg-indigo-500 active:scale-95 text-white py-2.5 text-sm font-semibold transition cursor-pointer"
              >
                ပိတ်မည်
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}