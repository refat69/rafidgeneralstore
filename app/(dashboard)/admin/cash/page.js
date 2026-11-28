'use client';

import { useEffect, useState } from 'react';
import { taka } from '@/lib/money';
import toast from 'react-hot-toast';

export default function CashPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);

  // Active modal or tab: 'in' | 'out' | null
  const [modalType, setModalType] = useState(null);
  const [formAmount, setFormAmount] = useState('');
  const [formSource, setFormSource] = useState('home_capital');
  const [formCategory, setFormCategory] = useState('বাড়ি থেকে আনা (বিকাশ ও মাল কেনা)');
  const [formDesc, setFormDesc] = useState('');

  // Drawer 1: Daily Home Cash Edit Modal (বিকাশ ও মাল কেনার ক্যাশ)
  const [showDailyHomeCashModal, setShowDailyHomeCashModal] = useState(false);
  const [dailyHomeCashAmount, setDailyHomeCashAmount] = useState('');
  const [dailyHomeCashDesc, setDailyHomeCashDesc] = useState('আজকে বাড়ি থেকে আনা ক্যাশ');

  // Drawer 2: Sales Opening Change Edit Modal (আগের ভাংতি ক্যাশ)
  const [showSalesOpeningModal, setShowSalesOpeningModal] = useState(false);
  const [salesOpeningAmount, setSalesOpeningAmount] = useState('');
  const [salesOpeningDesc, setSalesOpeningDesc] = useState('কাউন্টার ড্রয়ারে আগের ভাংতি ক্যাশ');

  // Drawer 2: Withdraw Sales Cash Modal (দোকানের বিক্রি থেকে বাড়ি নেওয়া)
  const [showWithdrawSalesModal, setShowWithdrawSalesModal] = useState(false);
  const [withdrawSalesAmount, setWithdrawSalesAmount] = useState('');
  const [withdrawSalesDesc, setWithdrawSalesDesc] = useState('আজকের বিক্রির ক্যাশ বাড়ি নিয়ে যাওয়া');

  // Transaction Edit Modal
  const [editingTx, setEditingTx] = useState(null);
  const [editTxAmount, setEditTxAmount] = useState('');
  const [editTxDesc, setEditTxDesc] = useState('');
  const [editTxCategory, setEditTxCategory] = useState('');

  useEffect(() => {
    loadData();
  }, []);

  function loadData() {
    fetch('/api/cash?t=' + Date.now())
      .then((r) => r.json())
      .then(setData)
      .catch(() => { });
  }

  // Drawer 1: Open Daily Home Cash Modal
  function openDailyHomeCashModal() {
    setDailyHomeCashAmount(data?.drawer1?.todayCapital ? String(data.drawer1.todayCapital) : '');
    setDailyHomeCashDesc('আজকে বাড়ি থেকে আনা ক্যাশ');
    setShowDailyHomeCashModal(true);
  }

  async function handleSaveDailyHomeCash(e) {
    e.preventDefault();
    const amt = Number(dailyHomeCashAmount);
    if (isNaN(amt) || amt < 0) {
      toast.error('সঠিক টাকার পরিমাণ লিখুন');
      return;
    }
    setLoading(true);
    const res = await fetch('/api/cash', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'set_daily_home_capital',
        amount: amt,
        description: dailyHomeCashDesc.trim() || 'আজকে বাড়ি থেকে আনা ক্যাশ',
      }),
    });
    setLoading(false);
    if (!res.ok) {
      toast.error('বাড়ি থেকে আনা ক্যাশ আপডেট করতে সমস্যা হয়েছে');
      return;
    }
    toast.success('✅ আজকের বাড়ি থেকে আনা ক্যাশ সফলভাবে আপডেট হয়েছে!');
    setShowDailyHomeCashModal(false);
    loadData();
  }

  // Drawer 2: Open Opening Change Modal
  function openSalesOpeningModal() {
    setSalesOpeningAmount(data?.drawer2?.openingChange ? String(data.drawer2.openingChange) : '');
    setSalesOpeningDesc('কাউন্টার ড্রয়ারে আগের ভাংতি ক্যাশ');
    setShowSalesOpeningModal(true);
  }

  async function handleSaveSalesOpening(e) {
    e.preventDefault();
    const amt = Number(salesOpeningAmount);
    if (isNaN(amt) || amt < 0) {
      toast.error('সঠিক টাকার পরিমাণ লিখুন');
      return;
    }
    setLoading(true);
    const res = await fetch('/api/cash', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'set_sales_opening_cash',
        amount: amt,
        description: salesOpeningDesc.trim() || 'কাউন্টার ড্রয়ারে আগের ভাংতি ক্যাশ',
      }),
    });
    setLoading(false);
    if (!res.ok) {
      toast.error('আগের ভাংতি ক্যাশ আপডেট করতে সমস্যা হয়েছে');
      return;
    }
    toast.success('✅ আগের ভাংতি ক্যাশ সফলভাবে আপডেট হয়েছে!');
    setShowSalesOpeningModal(false);
    loadData();
  }

  // Drawer 2: Withdraw Sales Cash
  function openWithdrawSalesModal() {
    setWithdrawSalesAmount('');
    setWithdrawSalesDesc('আজকের বিক্রির ক্যাশ বাড়ি নিয়ে যাওয়া');
    setShowWithdrawSalesModal(true);
  }

  async function handleSaveWithdrawSales(e) {
    e.preventDefault();
    const amt = Number(withdrawSalesAmount);
    if (isNaN(amt) || amt <= 0) {
      toast.error('সঠিক টাকার পরিমাণ লিখুন');
      return;
    }
    setLoading(true);
    const res = await fetch('/api/cash', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'withdraw_sales_cash',
        amount: amt,
        description: withdrawSalesDesc.trim() || 'আজকের বিক্রির ক্যাশ বাড়ি নিয়ে যাওয়া',
      }),
    });
    setLoading(false);
    if (!res.ok) {
      toast.error('বিক্রির ক্যাশ উত্তোলন সংরক্ষণ করতে সমস্যা হয়েছে');
      return;
    }
    toast.success('✅ বাড়ি নিয়ে যাওয়া ক্যাশ সফলভাবে সংরক্ষিত হয়েছে!');
    setShowWithdrawSalesModal(false);
    loadData();
  }

  // Transaction Edit
  function openEditTxModal(tx) {
    setEditingTx(tx);
    setEditTxAmount(String(tx.amount || ''));
    setEditTxDesc(tx.description || '');
    setEditTxCategory(tx.category || '');
  }

  async function handleUpdateTx(e) {
    e.preventDefault();
    if (!editingTx) return;
    const amt = Number(editTxAmount);
    if (isNaN(amt) || amt < 0) {
      toast.error('সঠিক টাকার পরিমাণ লিখুন');
      return;
    }
    setLoading(true);
    const res = await fetch('/api/cash', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: editingTx._id,
        amount: amt,
        description: editTxDesc.trim(),
        category: editTxCategory,
      }),
    });
    setLoading(false);
    if (!res.ok) {
      toast.error('লেনদেন আপডেট করতে সমস্যা হয়েছে');
      return;
    }
    toast.success('✅ লেনদেন সফলভাবে আপডেট হয়েছে!');
    setEditingTx(null);
    loadData();
  }

  async function handleAddCashTx(e) {
    e.preventDefault();
    const amt = Number(formAmount);
    if (!amt || amt <= 0) {
      toast.error('সঠিক টাকার পরিমাণ লিখুন');
      return;
    }

    setLoading(true);
    const res = await fetch('/api/cash', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: modalType,
        source: formSource,
        category: formCategory,
        amount: amt,
        description: formDesc.trim() || (modalType === 'in' ? 'বাড়ি থেকে আনা ক্যাশ' : 'ক্যাশ উত্তোলন / বাড়ি পাঠানো'),
      }),
    });
    setLoading(false);

    if (!res.ok) {
      toast.error('ক্যাশ লেনদেন সংরক্ষণ করতে সমস্যা হয়েছে');
      return;
    }

    toast.success(modalType === 'in' ? '✅ ক্যাশ জমা সফলভাবে সংরক্ষিত হয়েছে' : '✅ ক্যাশ উত্তোলন সংরক্ষিত হয়েছে');
    setModalType(null);
    setFormAmount('');
    setFormDesc('');
    loadData();
  }

  async function handleDelete(id) {
    if (!confirm('এই ক্যাশ এন্ট্রিটি মুছে ফেলতে চান?')) return;
    await fetch(`/api/cash?id=${id}`, { method: 'DELETE' });
    toast.success('ক্যাশ এন্ট্রি মুছে ফেলা হয়েছে');
    loadData();
  }

  if (!data) return <div className="empty mt">ক্যাশ হিসাব লোড হচ্ছে...</div>;

  const { drawer1 = {}, drawer2 = {}, summary = {}, today = {}, transactions = [] } = data;
  const totalCashInHand = data.cashInHand ?? ((drawer1.balance || 0) + (drawer2.balance || 0));

  return (
    <div>
      {/* Top Bar */}
      <div className="topbar">
        <div>
          <h2>💵 ক্যাশবাক্স ও নগদ হিসাব (Two Cash Drawers)</h2>
          <div className="sub">
            দোকানের ২টি পৃথক ক্যাশ ড্রয়ার: 📱 বিকাশ ও মাল কেনার ক্যাশ এবং 🛒 দোকান বিক্রি ও ভাংতি ক্যাশ
          </div>
        </div>
        <div className="flex" style={{ gap: 10, flexWrap: 'wrap' }}>
          <button
            className="btn blue"
            onClick={openDailyHomeCashModal}
          >
            🏠 বাক্স ১: আনা ক্যাশ এডিট
          </button>
          <button
            className="btn purple"
            style={{ background: '#7c3aed', color: '#fff' }}
            onClick={openSalesOpeningModal}
          >
            🪙 বাক্স ২: আগের ভাংতি এডিট
          </button>
          <button
            className="btn red"
            onClick={openWithdrawSalesModal}
          >
            📤 বাক্স ২: ক্যাশ বাড়ি নেওয়া
          </button>
        </div>
      </div>

      {/* Top 4 KPI Cards */}
      <div className="grid cols-4 mb" style={{ marginBottom: 16 }}>
        {/* Total Cash In Hand */}
        <div
          className="card"
          style={{
            borderLeft: `5px solid ${totalCashInHand >= 0 ? '#16a34a' : '#dc2626'}`,
            background: totalCashInHand >= 0 ? '#f0fdf4' : '#fef2f2',
          }}
        >
          <div className="label" style={{ fontWeight: 'bold' }}>💰 দোকানে সর্বমোট নগদ ক্যাশ (Total Cash)</div>
          <div className={`value ${totalCashInHand >= 0 ? 'green' : 'red'}`} style={{ fontSize: 30 }}>
            {taka(totalCashInHand)}
          </div>
          <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>
            বাক্স ১ ({taka(drawer1.balance || 0)}) + বাক্স ২ ({taka(drawer2.balance || 0)})
          </div>
        </div>

        {/* Drawer 1: bKash & Wholesale Cash */}
        <div className="card" style={{ borderLeft: '4px solid #2563eb', background: '#eff6ff' }}>
          <div className="flex between align-center">
            <span className="label" style={{ color: '#1e40af', fontWeight: 'bold' }}>📱 ক্যাশ বাক্স ১ (বিকাশ ও মাল)</span>
            <button
              className="btn sm blue"
              style={{ padding: '2px 8px', fontSize: 11 }}
              onClick={openDailyHomeCashModal}
            >
              ✏️ এডিট
            </button>
          </div>
          <div className="value blue">{taka(drawer1.balance || 0)}</div>
          <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>
            আজকের আনা: <b>{taka(drawer1.todayCapital || 0)}</b>
          </div>
        </div>

        {/* Drawer 2: Sales & Counter Cash */}
        <div className="card" style={{ borderLeft: '4px solid #059669', background: '#ecfdf5' }}>
          <div className="flex between align-center">
            <span className="label" style={{ color: '#065f46', fontWeight: 'bold' }}>🛒 ক্যাশ বাক্স ২ (বিক্রি ও ভাংতি)</span>
            <button
              className="btn sm green"
              style={{ padding: '2px 8px', fontSize: 11 }}
              onClick={openSalesOpeningModal}
            >
              ✏️ এডিট
            </button>
          </div>
          <div className="value green">{taka(drawer2.balance || 0)}</div>
          <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>
            আগের ভাংতি: <b>{taka(drawer2.openingChange || 0)}</b>
          </div>
        </div>

        {/* Cash Withdrawn to Home Today */}
        <div className="card" style={{ borderLeft: '4px solid #e11d48' }}>
          <div className="flex between align-center">
            <span className="label">📤 আজ বাড়ি নিয়ে যাওয়া ক্যাশ</span>
            <button
              className="btn sm red"
              style={{ padding: '2px 8px', fontSize: 11 }}
              onClick={openWithdrawSalesModal}
            >
              ➕ নতুন
            </button>
          </div>
          <div className="value red">{taka(drawer2.todayWithdrawnHome || today.todayWithdrawnToHome || 0)}</div>
          <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>
            বিক্রির ক্যাশ থেকে বাড়ি ফেরত নেওয়া টাকা
          </div>
        </div>
      </div>

      {/* Two Dedicated Cash Boxes (Side-by-Side) */}
      <div className="grid cols-2 mb" style={{ marginBottom: 18, gap: 16 }}>
        {/* =========================================
            DRAWER 1: বিকাশ ও পাইকারি মাল কেনার ক্যাশ
            ========================================= */}
        <div
          className="card"
          style={{
            border: '2px solid #93c5fd',
            borderRadius: 12,
            background: '#ffffff',
            boxShadow: '0 4px 6px -1px rgba(0,0,0,0.06)',
          }}
        >
          <div
            style={{
              background: 'linear-gradient(135deg, #1e40af 0%, #3b82f6 100%)',
              color: '#ffffff',
              padding: '12px 16px',
              borderRadius: '10px 10px 0 0',
              margin: '-16px -16px 14px -16px',
            }}
          >
            <div className="flex between align-center">
              <div>
                <h3 style={{ margin: 0, color: '#fff', fontSize: 16 }}>📱 ক্যাশ বাক্স ১: বিকাশ ও পাইকারি মাল কেনার ক্যাশ</h3>
                <div style={{ fontSize: 12, opacity: 0.9, marginTop: 2 }}>
                  বিকাশ ক্যাশআউট ও কোম্পানির মাল কেনার মূলধন
                </div>
              </div>
              <button
                className="btn sm"
                style={{ background: '#ffffff', color: '#1e40af', fontWeight: 'bold' }}
                onClick={openDailyHomeCashModal}
              >
                ✏️ আনা ক্যাশ এডিট
              </button>
            </div>
          </div>

          <div
            style={{
              background: '#eff6ff',
              padding: '8px 12px',
              borderRadius: 8,
              fontSize: 12.5,
              color: '#1e40af',
              marginBottom: 12,
              border: '1px solid #bfdbfe',
            }}
          >
            💡 <b>নিয়ম:</b> এই ক্যাশে পূর্বের ডাটা জমা থাকে না। প্রতিদিন বাড়ি থেকে যত টাকা আনবেন, ঠিক তত টাকা দিয়ে শুরু হবে।
          </div>

          <div style={{ fontSize: 13.5, lineHeight: 2.2 }}>
            <div className="flex between" style={{ borderBottom: '1px dashed #e2e8f0', paddingBottom: 2 }}>
              <span>🏠 <b>আজকে বাড়ি থেকে আনা ক্যাশ:</b></span>
              <span className="flex align-center gap">
                <b className="blue" style={{ fontSize: 15 }}>+{taka(drawer1.todayCapital || 0)}</b>
                <button
                  className="btn sm text blue"
                  style={{ padding: '0 4px', fontSize: 11 }}
                  onClick={openDailyHomeCashModal}
                >
                  [এডিট]
                </button>
              </span>
            </div>

            <div className="flex between" style={{ borderBottom: '1px dashed #e2e8f0', paddingBottom: 2 }}>
              <span>📲 আজকের বিকাশ ক্যাশ-ইন (কাস্টমার থেকে নগদ প্রাপ্তি):</span>
              <b className="green">+{taka(drawer1.bkashCashIn || 0)}</b>
            </div>

            <div className="flex between" style={{ borderBottom: '1px dashed #e2e8f0', paddingBottom: 2, color: '#dc2626' }}>
              <span>💸 আজকের বিকাশ ক্যাশ-আউট (কাস্টমারকে দেওয়া নগদ ক্যাশ):</span>
              <b>-{taka(drawer1.bkashCashOut || 0)}</b>
            </div>

            <div className="flex between" style={{ borderBottom: '1px dashed #e2e8f0', paddingBottom: 2, color: '#dc2626' }}>
              <span>📦 আজকের পাইকারি মাল কেনা (নগদ পরিশোধ):</span>
              <b>-{taka(drawer1.stockPurchases || 0)}</b>
            </div>

            {(drawer1.bundlePurchases || 0) > 0 && (
              <div className="flex between" style={{ borderBottom: '1px dashed #e2e8f0', paddingBottom: 2, color: '#dc2626' }}>
                <span>📦 আজকের ক্যাশ দিয়ে কেনা বিকাশ বান্ডেল:</span>
                <b>-{taka(drawer1.bundlePurchases || 0)}</b>
              </div>
            )}

            <div
              className="flex between mt8"
              style={{
                background: '#eff6ff',
                padding: '10px 14px',
                borderRadius: 8,
                fontWeight: 'bold',
                fontSize: 16,
                borderTop: '2px solid #3b82f6',
                marginTop: 12,
              }}
            >
              <span style={{ color: '#1e40af' }}>📱 বাক্স ১ বর্তমান ক্যাশ স্থিতি:</span>
              <span className={(drawer1.balance || 0) >= 0 ? 'blue' : 'red'} style={{ fontSize: 19 }}>
                {taka(drawer1.balance || 0)}
              </span>
            </div>
          </div>
        </div>

        {/* =========================================
            DRAWER 2: দোকান বিক্রি ও ভাংতি ক্যাশ
            ========================================= */}
        <div
          className="card"
          style={{
            border: '2px solid #86efac',
            borderRadius: 12,
            background: '#ffffff',
            boxShadow: '0 4px 6px -1px rgba(0,0,0,0.06)',
          }}
        >
          <div
            style={{
              background: 'linear-gradient(135deg, #15803d 0%, #22c55e 100%)',
              color: '#ffffff',
              padding: '12px 16px',
              borderRadius: '10px 10px 0 0',
              margin: '-16px -16px 14px -16px',
            }}
          >
            <div className="flex between align-center">
              <div>
                <h3 style={{ margin: 0, color: '#fff', fontSize: 16 }}>🛒 ক্যাশ বাক্স ২: দোকান বিক্রি ও ভাংতি ক্যাশ</h3>
                <div style={{ fontSize: 12, opacity: 0.9, marginTop: 2 }}>
                  পণ্য বিক্রি, রিচার্জ ও ক্যাশবাক্সে থাকা আগের ভাংতি টাকা
                </div>
              </div>
              <div className="flex gap">
                <button
                  className="btn sm"
                  style={{ background: '#ffffff', color: '#15803d', fontWeight: 'bold' }}
                  onClick={openSalesOpeningModal}
                >
                  🪙 ভাংতি এডিট
                </button>
                <button
                  className="btn sm red"
                  style={{ fontWeight: 'bold' }}
                  onClick={openWithdrawSalesModal}
                >
                  📤 বাড়ি নেওয়া
                </button>
              </div>
            </div>
          </div>

          <div
            style={{
              background: '#f0fdf4',
              padding: '8px 12px',
              borderRadius: 8,
              fontSize: 12.5,
              color: '#166534',
              marginBottom: 12,
              border: '1px solid #bbf7d0',
            }}
          >
            💡 <b>নিয়ম:</b> বিক্রির সব টাকা বাড়ি না নিলেও ক্যাশবাক্সে যে ভাংতি টাকা থেকে যায়, তা এই ড্রয়ারে যোগ হয়ে হিসাব নিখুঁত রাখে।
          </div>

          <div style={{ fontSize: 13.5, lineHeight: 2.2 }}>
            <div className="flex between" style={{ borderBottom: '1px dashed #e2e8f0', paddingBottom: 2 }}>
              <span>🪙 <b>আগের ভাংতি ক্যাশ (ড্রয়ারে থাকা টাকা):</b></span>
              <span className="flex align-center gap">
                <b className="green" style={{ fontSize: 15 }}>+{taka(drawer2.openingChange || 0)}</b>
                <button
                  className="btn sm text green"
                  style={{ padding: '0 4px', fontSize: 11 }}
                  onClick={openSalesOpeningModal}
                >
                  [এডিট]
                </button>
              </span>
            </div>

            <div className="flex between" style={{ borderBottom: '1px dashed #e2e8f0', paddingBottom: 2 }}>
              <span>🛒 আজকের পণ্যের নগদ বিক্রি থেকে পাওয়া:</span>
              <b className="green">+{taka(drawer2.todaySalesCash || 0)}</b>
            </div>

            <div className="flex between" style={{ borderBottom: '1px dashed #e2e8f0', paddingBottom: 2 }}>
              <span>⚡ আজকের মোবাইল রিচার্জ ক্যাশ গ্রহণ:</span>
              <b className="green">+{taka(drawer2.todayRechargeCash || 0)}</b>
            </div>

            <div className="flex between" style={{ borderBottom: '1px dashed #e2e8f0', paddingBottom: 2, color: '#dc2626' }}>
              <span>🔻 আজকের দোকানের সাধারণ নগদ খরচ:</span>
              <b>-{taka(drawer2.todayExpensesCash || 0)}</b>
            </div>

            <div className="flex between" style={{ borderBottom: '1px dashed #e2e8f0', paddingBottom: 2, color: '#dc2626' }}>
              <span>📤 আজকের বিক্রি থেকে বাড়ি নিয়ে যাওয়া ক্যাশ:</span>
              <span className="flex align-center gap">
                <b>-{taka(drawer2.todayWithdrawnHome || 0)}</b>
                <button
                  className="btn sm text red"
                  style={{ padding: '0 4px', fontSize: 11 }}
                  onClick={openWithdrawSalesModal}
                >
                  [বাড়ি নেওয়া]
                </button>
              </span>
            </div>

            <div
              className="flex between mt8"
              style={{
                background: '#f0fdf4',
                padding: '10px 14px',
                borderRadius: 8,
                fontWeight: 'bold',
                fontSize: 16,
                borderTop: '2px solid #22c55e',
                marginTop: 12,
              }}
            >
              <span style={{ color: '#166534' }}>🛒 বাক্স ২ বর্তমান ক্যাশ স্থিতি:</span>
              <span className={(drawer2.balance || 0) >= 0 ? 'green' : 'red'} style={{ fontSize: 19 }}>
                {taka(drawer2.balance || 0)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Total Drawer Summary Banner */}
      <div
        className="card mb"
        style={{
          background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
          color: '#ffffff',
          padding: '16px 20px',
          borderRadius: 12,
          marginBottom: 18,
        }}
      >
        <div className="flex between align-center" style={{ flexWrap: 'wrap', gap: 12 }}>
          <div>
            <div style={{ fontSize: 13, color: '#94a3b8' }}>দোকানের ক্যাশ ড্রয়ার দুটির সম্মিলিত যোগফল:</div>
            <div style={{ fontSize: 22, fontWeight: 'bold', color: '#38bdf8', marginTop: 2 }}>
              📱 বাক্স ১: {taka(drawer1.balance || 0)} &nbsp;+&nbsp; 🛒 বাক্স ২: {taka(drawer2.balance || 0)}
            </div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: 13, color: '#94a3b8' }}>ড্রয়ারে থাকা মোট আসল ক্যাশ:</div>
            <div style={{ fontSize: 26, fontWeight: 'bold', color: '#4ade80' }}>
              {taka(totalCashInHand)}
            </div>
          </div>
        </div>
      </div>

      {/* Cash Transaction History */}
      <div className="card">
        <div className="flex between align-center mb8">
          <div>
            <h3 style={{ margin: 0 }}>📋 ক্যাশ জমা ও উত্তোলনের লেজার খাতা</h3>
            <div className="sub" style={{ fontSize: 12, marginTop: 2 }}>
              বাড়ি থেকে আনা ক্যাশ, আগের ভাংতি টাকা ও ক্যাশ উত্তোলনের রেকর্ড
            </div>
          </div>
          <div className="flex gap">
            <button
              className="btn sm green"
              onClick={() => {
                setModalType('in');
                setFormSource('home_capital');
                setFormCategory('বাড়ি থেকে আনা (বিকাশ ও মাল কেনা)');
                setFormDesc('বিকাশের ক্যাশ আউট ও নতুন মাল কেনার জন্য বাড়ি থেকে আনা ক্যাশ');
                setFormAmount('');
              }}
            >
              ➕ নতুন ক্যাশ জমা
            </button>
            <button
              className="btn sm red"
              onClick={() => {
                setModalType('out');
                setFormSource('withdraw_home');
                setFormCategory('বাড়ি ফেরত / লাভ উত্তোলন');
                setFormDesc('দিনের লাভ বা ক্যাশ বাড়ি নিয়ে যাওয়া');
                setFormAmount('');
              }}
            >
              ➖ ক্যাশ উত্তোলন
            </button>
          </div>
        </div>

        <div className="table-wrap mt8">
          <table>
            <thead>
              <tr>
                <th>তারিখ ও সময়</th>
                <th>ক্যাশ বাক্স</th>
                <th>ধরন</th>
                <th>ক্যাটাগরি</th>
                <th>বিবরণ / উদ্দেশ্য</th>
                <th>টাকার পরিমাণ</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {transactions.map((t) => {
                const isIn = t.type === 'in';
                const isDrawer1 = t.source === 'home_capital' || (t.category && (t.category.includes('মাল') || t.category.includes('বিকাশ')));
                const isDrawer2 = t.source === 'sales_opening_cash' || t.source === 'withdraw_home' || t.source === 'withdraw_sales' || (t.category && (t.category.includes('ভাংতি') || t.category.includes('বিক্রি')));

                return (
                  <tr key={t._id}>
                    <td>
                      <div style={{ fontSize: 11, color: 'var(--muted)' }}>
                        {new Date(t.date).toLocaleDateString('bn-BD')} {new Date(t.date).toLocaleTimeString('bn-BD', { hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </td>
                    <td>
                      <span className={`badge ${isDrawer1 ? 'blue' : isDrawer2 ? 'green' : 'gray'}`} style={{ fontSize: 11 }}>
                        {isDrawer1 ? '📱 বাক্স ১ (বিকাশ/মাল)' : isDrawer2 ? '🛒 বাক্স ২ (বিক্রি/ভাংতি)' : 'সাধারণ'}
                      </span>
                    </td>
                    <td>
                      <span className={`badge ${isIn ? 'green' : 'red'}`}>
                        {isIn ? '➕ ক্যাশ ইন' : '➖ ক্যাশ আউট'}
                      </span>
                    </td>
                    <td><b>{t.category}</b></td>
                    <td className="muted">{t.description || '—'}</td>
                    <td>
                      <b style={{ fontSize: 15, color: isIn ? '#16a34a' : '#dc2626' }}>
                        {isIn ? '+' : '−'}{taka(t.amount)}
                      </b>
                    </td>
                    <td>
                      <div className="flex gap" style={{ justifyContent: 'flex-end' }}>
                        <button
                          className="btn sm gray"
                          style={{ padding: '2px 6px' }}
                          title="এডিট করুন"
                          onClick={() => openEditTxModal(t)}
                        >
                          ✏️
                        </button>
                        <button className="btn sm red" style={{ padding: '2px 6px' }} onClick={() => handleDelete(t._id)}>
                          🗑
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {transactions.length === 0 && (
                <tr>
                  <td colSpan={7} className="empty">
                    এখনো কোনো ক্যাশ লেনদেনের রেকর্ড নেই।
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Drawer 1: Daily Home Cash Modal */}
      {showDailyHomeCashModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.5)',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            zIndex: 9999,
          }}
        >
          <div className="card" style={{ width: '480px', maxWidth: '92%', background: '#fff' }}>
            <div className="flex between align-center mb8">
              <h3 style={{ margin: 0, color: '#1e40af' }}>
                📱 বাক্স ১: আজকে বাড়ি থেকে আনা ক্যাশ সেট/এডিট করুন
              </h3>
              <button className="btn sm text gray" onClick={() => setShowDailyHomeCashModal(false)}>✕</button>
            </div>

            <form className="form-grid mt8" onSubmit={handleSaveDailyHomeCash}>
              <div style={{ background: '#eff6ff', padding: '10px 14px', borderRadius: 8, fontSize: 13, color: '#1e40af' }}>
                বর্তমান আনা ক্যাশ: <b>{taka(drawer1.todayCapital || 0)}</b>
                <br />
                <span style={{ fontSize: 11.5, color: '#3b82f6' }}>
                  এই ক্যাশ বিকাশ ক্যাশআউট ও নতুন মাল কেনার কাজে ব্যবহার হবে। পূর্বের কোনো ডাটা জমিয়ে রাখা হবে না।
                </span>
              </div>

              <div>
                <label style={{ fontWeight: 'bold' }}>আজকে বাড়ি থেকে আনা টাকার পরিমাণ (৳) *</label>
                <input
                  type="number"
                  placeholder="যেমন: ৩০০০০"
                  value={dailyHomeCashAmount}
                  onChange={(e) => setDailyHomeCashAmount(e.target.value)}
                  style={{ fontSize: 18, fontWeight: 'bold' }}
                  required
                  autoFocus
                />
                <div className="flex gap mt4" style={{ flexWrap: 'wrap' }}>
                  {[10000, 20000, 30000, 50000, 100000].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      className="btn sm"
                      style={{ padding: '2px 8px', fontSize: 11, background: '#f1f5f9' }}
                      onClick={() => setDailyHomeCashAmount(String(amt))}
                    >
                      ৳{amt.toLocaleString('en-IN')}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label>বিবরণ / নোট</label>
                <input
                  value={dailyHomeCashDesc}
                  onChange={(e) => setDailyHomeCashDesc(e.target.value)}
                  placeholder="যেমন: আজকের ক্যাশ আনা"
                />
              </div>

              <div className="flex gap mt" style={{ marginTop: 8 }}>
                <button
                  type="submit"
                  className="btn blue"
                  style={{ flex: 1, fontWeight: 'bold' }}
                  disabled={loading}
                >
                  {loading ? 'সংরক্ষণ হচ্ছে...' : '💾 বাক্স ১ ক্যাশ সংরক্ষণ করুন'}
                </button>
                <button type="button" className="btn gray" onClick={() => setShowDailyHomeCashModal(false)}>
                  বাতিল
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Drawer 2: Sales Opening Change Modal */}
      {showSalesOpeningModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.5)',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            zIndex: 9999,
          }}
        >
          <div className="card" style={{ width: '480px', maxWidth: '92%', background: '#fff' }}>
            <div className="flex between align-center mb8">
              <h3 style={{ margin: 0, color: '#15803d' }}>
                🪙 বাক্স ২: আগের ভাংতি ক্যাশ সেট/এডিট করুন
              </h3>
              <button className="btn sm text gray" onClick={() => setShowSalesOpeningModal(false)}>✕</button>
            </div>

            <form className="form-grid mt8" onSubmit={handleSaveSalesOpening}>
              <div style={{ background: '#f0fdf4', padding: '10px 14px', borderRadius: 8, fontSize: 13, color: '#166534' }}>
                বর্তমান আগের ভাংতি ক্যাশ: <b>{taka(drawer2.openingChange || 0)}</b>
                <br />
                <span style={{ fontSize: 11.5, color: '#15803d' }}>
                  দোকান বন্ধ করার পর ক্যাশবাক্সে যে ভাংতি টাকা থেকে যায়, তা এখানে লিখে রাখুন। এটি আজকের বিক্রির সাথে যোগ হয়ে ক্যাশ ঠিক রাখবে।
                </span>
              </div>

              <div>
                <label style={{ fontWeight: 'bold' }}>আগের ভাংতি টাকার পরিমাণ (৳) *</label>
                <input
                  type="number"
                  placeholder="যেমন: ৫০০ বা ১২৫০"
                  value={salesOpeningAmount}
                  onChange={(e) => setSalesOpeningAmount(e.target.value)}
                  style={{ fontSize: 18, fontWeight: 'bold' }}
                  required
                  autoFocus
                />
                <div className="flex gap mt4" style={{ flexWrap: 'wrap' }}>
                  {[200, 500, 1000, 1500, 2000, 3000].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      className="btn sm"
                      style={{ padding: '2px 8px', fontSize: 11, background: '#f1f5f9' }}
                      onClick={() => setSalesOpeningAmount(String(amt))}
                    >
                      ৳{amt.toLocaleString('en-IN')}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label>বিবরণ / নোট</label>
                <input
                  value={salesOpeningDesc}
                  onChange={(e) => setSalesOpeningDesc(e.target.value)}
                  placeholder="যেমন: কাউন্টার ক্যাশবাক্সে আগের ভাংতি টাকা"
                />
              </div>

              <div className="flex gap mt" style={{ marginTop: 8 }}>
                <button
                  type="submit"
                  className="btn green"
                  style={{ flex: 1, fontWeight: 'bold' }}
                  disabled={loading}
                >
                  {loading ? 'সংরক্ষণ হচ্ছে...' : '💾 আগের ভাংতি ক্যাশ সেভ করুন'}
                </button>
                <button type="button" className="btn gray" onClick={() => setShowSalesOpeningModal(false)}>
                  বাতিল
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Drawer 2: Withdraw Sales Cash Modal */}
      {showWithdrawSalesModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.5)',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            zIndex: 9999,
          }}
        >
          <div className="card" style={{ width: '480px', maxWidth: '92%', background: '#fff' }}>
            <div className="flex between align-center mb8">
              <h3 style={{ margin: 0, color: '#dc2626' }}>
                📤 বাক্স ২: বিক্রির ক্যাশ বাড়ি নিয়ে যাওয়া / উত্তোলন
              </h3>
              <button className="btn sm text gray" onClick={() => setShowWithdrawSalesModal(false)}>✕</button>
            </div>

            <form className="form-grid mt8" onSubmit={handleSaveWithdrawSales}>
              <div style={{ background: '#fef2f2', padding: '10px 14px', borderRadius: 8, fontSize: 13, color: '#991b1b' }}>
                বাক্স ২ তে বর্তমান ক্যাশ আছে: <b>{taka(drawer2.balance || 0)}</b>
                <br />
                <span style={{ fontSize: 11.5, color: '#b91c1c' }}>
                  দোকানের বিক্রি থেকে যত টাকা বাড়ি নিয়ে যাচ্ছেন তা লিখুন। এটি বিক্রির ড্রয়ার থেকে কমে যাবে।
                </span>
              </div>

              <div>
                <label style={{ fontWeight: 'bold' }}>বাড়ি নিয়ে যাওয়া টাকার পরিমাণ (৳) *</label>
                <input
                  type="number"
                  placeholder="যেমন: ৫০০০"
                  value={withdrawSalesAmount}
                  onChange={(e) => setWithdrawSalesAmount(e.target.value)}
                  style={{ fontSize: 18, fontWeight: 'bold' }}
                  required
                  autoFocus
                />
              </div>

              <div>
                <label>বিবরণ / নোট</label>
                <input
                  value={withdrawSalesDesc}
                  onChange={(e) => setWithdrawSalesDesc(e.target.value)}
                  placeholder="যেমন: আজকের বিক্রির টাকা বাড়ি নিয়ে যাওয়া"
                />
              </div>

              <div className="flex gap mt" style={{ marginTop: 8 }}>
                <button
                  type="submit"
                  className="btn red"
                  style={{ flex: 1, fontWeight: 'bold' }}
                  disabled={loading}
                >
                  {loading ? 'সংরক্ষণ হচ্ছে...' : '📤 বাড়ি নেওয়া নিশ্চিত করুন'}
                </button>
                <button type="button" className="btn gray" onClick={() => setShowWithdrawSalesModal(false)}>
                  বাতিল
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Manual In/Out Modal */}
      {modalType && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.5)',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            zIndex: 9999,
          }}
        >
          <div className="card" style={{ width: '480px', maxWidth: '92%', background: '#fff' }}>
            <div className="flex between align-center mb8">
              <h3 style={{ margin: 0 }}>
                {modalType === 'in' ? '➕ ম্যানুয়াল ক্যাশ জমা' : '➖ ম্যানুয়াল ক্যাশ উত্তোলন'}
              </h3>
              <button className="btn sm text gray" onClick={() => setModalType(null)}>✕</button>
            </div>

            <form className="form-grid mt8" onSubmit={handleAddCashTx}>
              <div>
                <label>টাকার পরিমাণ (৳) *</label>
                <input
                  type="number"
                  placeholder="যেমন: ৫০০০০"
                  value={formAmount}
                  onChange={(e) => setFormAmount(e.target.value)}
                  style={{ fontSize: 17, fontWeight: 'bold' }}
                  required
                  autoFocus
                />
              </div>

              <div>
                <label>ক্যাটাগরি / উদ্দেশ্য</label>
                {modalType === 'in' ? (
                  <select
                    value={formCategory}
                    onChange={(e) => {
                      const val = e.target.value;
                      setFormCategory(val);
                      if (val.includes('ভাংতি')) {
                        setFormSource('sales_opening_cash');
                        setFormDesc('দোকানের আগের ভাংতি ক্যাশ');
                      } else if (val.includes('বাড়ি থেকে আনা')) {
                        setFormSource('home_capital');
                        setFormDesc('বিকাশের ক্যাশ আউট ও নতুন মাল কেনার জন্য আনা ক্যাশ');
                      } else {
                        setFormSource('manual_in');
                        setFormDesc('দোকানে সাধারণ ক্যাশ জমা');
                      }
                    }}
                  >
                    <option value="বাড়ি থেকে আনা (বিকাশ ও মাল কেনা)">🏠 বাড়ি থেকে আনা (বিকাশ ও মাল কেনা - বাক্স ১)</option>
                    <option value="দোকানের আগের ভাংতি ক্যাশ">🪙 দোকানের আগের ভাংতি ক্যাশ (বাক্স ২)</option>
                    <option value="দোকানে সাধারণ মূলধন বৃদ্ধি">💼 দোকানে সাধারণ মূলধন বৃদ্ধি</option>
                    <option value="অন্যান্য ক্যাশ জমা">➕ অন্যান্য ক্যাশ জমা</option>
                  </select>
                ) : (
                  <select
                    value={formCategory}
                    onChange={(e) => {
                      const val = e.target.value;
                      setFormCategory(val);
                      if (val.includes('বাড়ি')) {
                        setFormSource('withdraw_home');
                        setFormDesc('বিক্রির ক্যাশ বাড়ি নিয়ে যাওয়া');
                      } else {
                        setFormSource('other_out');
                        setFormDesc('দোকান থেকে ক্যাশ উত্তোলন');
                      }
                    }}
                  >
                    <option value="বাড়ি ফেরত / লাভ উত্তোলন">🏠 বিক্রির টাকা বাড়ি নিয়ে যাওয়া (বাক্স ২)</option>
                    <option value="মালিকের ব্যক্তিগত খরচ">👤 মালিকের ব্যক্তিগত খরচ</option>
                    <option value="অন্যান্য ক্যাশ উত্তোলন">➖ অন্যান্য ক্যাশ উত্তোলন</option>
                  </select>
                )}
              </div>

              <div>
                <label>বিবরণ (নোট)</label>
                <input
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  placeholder="বিবরণ লিখুন"
                />
              </div>

              <div className="flex gap mt" style={{ marginTop: 8 }}>
                <button
                  type="submit"
                  className={`btn ${modalType === 'in' ? 'green' : 'red'}`}
                  style={{ flex: 1 }}
                  disabled={loading}
                >
                  {loading ? 'সংরক্ষণ হচ্ছে...' : modalType === 'in' ? '➕ ক্যাশ জমা নিশ্চিত করুন' : '➖ ক্যাশ উত্তোলন নিশ্চিত করুন'}
                </button>
                <button type="button" className="btn gray" onClick={() => setModalType(null)}>
                  বাতিল
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Specific Transaction Edit Modal */}
      {editingTx && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.5)',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            zIndex: 9999,
          }}
        >
          <div className="card" style={{ width: '460px', maxWidth: '92%', background: '#fff' }}>
            <div className="flex between align-center mb8">
              <h3 style={{ margin: 0 }}>✏️ ক্যাশ এন্ট্রি এডিট করুন</h3>
              <button className="btn sm text gray" onClick={() => setEditingTx(null)}>✕</button>
            </div>

            <form className="form-grid mt8" onSubmit={handleUpdateTx}>
              <div>
                <label>টাকার পরিমাণ (৳) *</label>
                <input
                  type="number"
                  value={editTxAmount}
                  onChange={(e) => setEditTxAmount(e.target.value)}
                  style={{ fontSize: 17, fontWeight: 'bold' }}
                  required
                  autoFocus
                />
              </div>

              <div>
                <label>ক্যাটাগরি</label>
                <input
                  value={editTxCategory}
                  onChange={(e) => setEditTxCategory(e.target.value)}
                />
              </div>

              <div>
                <label>বিবরণ / নোট</label>
                <input
                  value={editTxDesc}
                  onChange={(e) => setEditTxDesc(e.target.value)}
                />
              </div>

              <div className="flex gap mt" style={{ marginTop: 8 }}>
                <button
                  type="submit"
                  className="btn green"
                  style={{ flex: 1, fontWeight: 'bold' }}
                  disabled={loading}
                >
                  {loading ? 'সংরক্ষণ হচ্ছে...' : '💾 লেনদেন সেভ করুন'}
                </button>
                <button type="button" className="btn gray" onClick={() => setEditingTx(null)}>
                  বাতিল
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
