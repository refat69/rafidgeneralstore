'use client';

import { useEffect, useState } from 'react';
import { taka } from '@/lib/money';
import toast from 'react-hot-toast';

const OPERATORS = [
  { key: 'GP', label: 'Grameenphone (GP)', color: '#0284c7', bg: '#f0f9ff' },
  { key: 'Robi', label: 'Robi', color: '#dc2626', bg: '#fef2f2' },
  { key: 'Banglalink', label: 'Banglalink', color: '#ea580c', bg: '#fff7ed' },
  { key: 'Airtel', label: 'Airtel', color: '#e11d48', bg: '#fff1f2' },
  { key: 'Teletalk', label: 'Teletalk', color: '#16a34a', bg: '#f0fdf4' },
];

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

export default function RechargePage() {
  const [recharges, setRecharges] = useState([]);
  const [balances, setBalances] = useState([]);
  const [loads, setLoads] = useState([]);
  const [totalBalance, setTotalBalance] = useState(0);
  const [todayStats, setTodayStats] = useState({ count: 0, amount: 0, commission: 0, due: 0 });

  // Recharge Form
  const [operator, setOperator] = useState('GP');
  const [phone, setPhone] = useState('');
  const [rechargeType, setRechargeType] = useState('regular'); // regular | package
  const [amount, setAmount] = useState('');
  const [commission, setCommission] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('cash'); // 'cash' | 'baki'
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [bakiPaidNow, setBakiPaidNow] = useState('');
  const [bakiNote, setBakiNote] = useState('');
  const [msg, setMsg] = useState(null);
  const [loading, setLoading] = useState(false);

  // History Tab: 'recharges' | 'loads'
  const [historyTab, setHistoryTab] = useState('recharges');

  // Balance Modal: null | { mode: 'load' | 'edit', operator: string }
  const [balanceModal, setBalanceModal] = useState(null);
  const [modalOperator, setModalOperator] = useState('GP');
  const [modalAmount, setModalAmount] = useState('');
  const [modalNote, setModalNote] = useState('');
  const [modalSaving, setModalSaving] = useState(false);

  useEffect(() => {
    load();
  }, []);

  function load() {
    fetch('/api/recharges?t=' + Date.now())
      .then((r) => r.json())
      .then((d) => {
        setRecharges(d.recharges || []);
        setBalances(d.balances || []);
        setLoads(d.loads || []);
        setTotalBalance(d.totalBalance || 0);
        setTodayStats(d.today || { count: 0, amount: 0, commission: 0, due: 0 });
      })
      .catch(() => {});
  }

  // Auto calculate 2.8% commission for regular recharge
  useEffect(() => {
    if (rechargeType === 'regular') {
      if (amount && Number(amount) > 0) {
        const comm = round2(Number(amount) * 0.028);
        setCommission(String(comm));
      } else {
        setCommission('');
      }
    }
  }, [amount, rechargeType]);

  const getOperatorBalance = (opKey) => {
    const found = balances.find((b) => b.operator === opKey);
    return found ? Number(found.balance) || 0 : 0;
  };

  function openLoadModal(opKey = operator) {
    setModalOperator(opKey);
    setModalAmount('');
    setModalNote('');
    setBalanceModal({ mode: 'load', operator: opKey });
  }

  function openEditBalanceModal(opKey = operator) {
    const cur = getOperatorBalance(opKey);
    setModalOperator(opKey);
    setModalAmount(cur > 0 ? String(cur) : '');
    setModalNote('');
    setBalanceModal({ mode: 'edit', operator: opKey });
  }

  async function handleBalanceModalSubmit(e) {
    e.preventDefault();
    if (!balanceModal) return;
    const isLoad = balanceModal.mode === 'load';
    const numVal = Number(modalAmount);

    if (isLoad ? (!numVal || numVal <= 0) : (isNaN(numVal) || numVal < 0)) {
      toast.error('সঠিক টাকার পরিমাণ লিখুন');
      return;
    }

    setModalSaving(true);
    try {
      const res = await fetch('/api/recharges', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          isLoad
            ? {
                action: 'load_balance',
                operator: modalOperator,
                amount: numVal,
                note: modalNote.trim(),
              }
            : {
                action: 'set_balance',
                operator: modalOperator,
                balance: numVal,
                note: modalNote.trim(),
              }
        ),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'ব্যালেন্স আপডেট করতে সমস্যা হয়েছে');
        return;
      }
      toast.success(
        isLoad
          ? `✅ ${modalOperator}-এ ${taka(numVal)} ব্যালেন্স যোগ হয়েছে!`
          : `✅ ${modalOperator}-এর ব্যালেন্স আপডেট হয়েছে!`
      );
      setBalanceModal(null);
      load();
    } catch {
      toast.error('সার্ভার সমস্যা হয়েছে');
    } finally {
      setModalSaving(false);
    }
  }

  async function submit(e) {
    e.preventDefault();
    setMsg(null);
    const amt = Number(amount);
    if (!amt || amt <= 0) {
      setMsg({ type: 'err', text: 'সঠিক রিচার্জের পরিমাণ দিন' });
      return;
    }

    const isBaki = paymentMethod === 'baki';
    const cleanName = customerName.trim();
    const cleanCustPhone = (customerPhone || phone).trim();
    const cleanAddress = customerAddress.trim();

    if (isBaki) {
      if (!cleanName || !cleanCustPhone || !cleanAddress) {
        const errText = 'বাকি দিতে হলে গ্রাহকের নাম, ফোন নম্বর এবং ঠিকানা (Address) অবশ্যই দিতে হবে!';
        setMsg({ type: 'err', text: errText });
        toast.error(errText);
        return;
      }
      const paidNowNum = bakiPaidNow !== '' ? Number(bakiPaidNow) : 0;
      if (isNaN(paidNowNum) || paidNowNum < 0 || paidNowNum >= amt) {
        const errText = 'বাকি দিতে হলে জমার টাকা রিচার্জের চেয়ে কম হতে হবে';
        setMsg({ type: 'err', text: errText });
        toast.error(errText);
        return;
      }
    }

    setLoading(true);
    try {
      const res = await fetch('/api/recharges', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'recharge',
          operator,
          phone: phone.trim() || (isBaki ? cleanCustPhone : ''),
          rechargeType,
          amount: amt,
          commission: commission !== '' ? Number(commission) : round2(amt * 0.028),
          paymentMethod,
          paidAmount: isBaki ? (bakiPaidNow !== '' ? Number(bakiPaidNow) : 0) : amt,
          customerName: isBaki ? cleanName : '',
          customerPhone: isBaki ? cleanCustPhone : '',
          customerAddress: isBaki ? cleanAddress : '',
          note: isBaki ? bakiNote.trim() : '',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg({ type: 'err', text: data.error || 'সমস্যা হয়েছে' });
        toast.error(data.error || 'সমস্যা হয়েছে');
        return;
      }

      const commAmt = Number(data.recharge?.commission) || 0;
      const newBal = data.balance?.balance ?? 0;
      const dueAmt = Number(data.recharge?.dueAmount) || 0;
      const okMsg = isBaki
        ? `🧾 বাকি রিচার্জ সম্পন্ন (${cleanName}, বাকি: ${taka(dueAmt)})! লাভ +${taka(commAmt)} ব্যালেন্সে যোগ হয়েছে। নতুন ${operator} ব্যালেন্স: ${taka(newBal)}`
        : `⚡ রিচার্জ সম্পন্ন! লাভ +${taka(commAmt)} ব্যালেন্সে যোগ হয়েছে। নতুন ${operator} ব্যালেন্স: ${taka(newBal)}`;
      setMsg({ type: 'ok', text: okMsg });
      toast.success(isBaki ? `🧾 বাকি রিচার্জ সেভ হয়েছে! বাকি: ${taka(dueAmt)}` : `⚡ রিচার্জ সফল! নতুন ব্যালেন্স: ${taka(newBal)}`);
      setPhone('');
      setAmount('');
      setCommission('');
      setPaymentMethod('cash');
      setCustomerName('');
      setCustomerPhone('');
      setCustomerAddress('');
      setBakiPaidNow('');
      setBakiNote('');
      load();
    } catch {
      setMsg({ type: 'err', text: 'সার্ভার সমস্যা হয়েছে' });
    } finally {
      setLoading(false);
    }
  }

  async function handleDeleteRecharge(id) {
    if (!confirm('এই রিচার্জটি মুছবেন? (রিচার্জের টাকা ব্যালেন্সে ফেরত যাবে এবং কমিশন বাদ যাবে)')) return;
    const res = await fetch(`/api/recharges?id=${id}`, { method: 'DELETE' });
    if (res.ok) {
      toast.success('রিচার্জ মুছে ফেলা হয়েছে ও ব্যালেন্স সমন্বয় হয়েছে');
      load();
    } else {
      toast.error('মুছতে সমস্যা হয়েছে');
    }
  }

  async function handleDeleteLoad(loadId) {
    if (!confirm('এই ব্যালেন্স লোড এন্ট্রিটি মুছবেন? (লোডকৃত টাকা ব্যালেন্স থেকে কমে যাবে)')) return;
    const res = await fetch(`/api/recharges?loadId=${loadId}`, { method: 'DELETE' });
    if (res.ok) {
      toast.success('লোড এন্ট্রি মুছে ফেলা হয়েছে ও ব্যালেন্স সমন্বয় হয়েছে');
      load();
    } else {
      toast.error('মুছতে সমস্যা হয়েছে');
    }
  }

  const totalRechargeAmt = recharges.reduce((a, r) => a + (Number(r.amount) || 0), 0);
  const totalCommAmt = recharges.reduce((a, r) => a + (Number(r.commission) || 0), 0);
  const totalDueAmt = recharges.reduce((a, r) => a + (Number(r.dueAmount) || 0), 0);

  const curOpBal = getOperatorBalance(operator);
  const amtNum = Number(amount) || 0;
  const commNum = commission !== '' ? (Number(commission) || 0) : 0;
  const previewNewBal = round2(curOpBal - amtNum + commNum);
  const paidNowNum = paymentMethod === 'baki' && bakiPaidNow !== '' ? Math.max(0, Number(bakiPaidNow) || 0) : 0;
  const previewDue = paymentMethod === 'baki' ? round2(Math.max(0, amtNum - paidNowNum)) : 0;

  return (
    <div>
      {/* Top Bar */}
      <div className="topbar">
        <div>
          <h2>⚡ মোবাইল রিচার্জ ও ব্যালেন্স (Mobile Recharge)</h2>
          <div className="sub">
            ব্যালেন্স লোড করুন • রিচার্জ দিলে ব্যালেন্স থেকে কাটবে ও লাভ/কমিশন সরাসরি ব্যালেন্সে যোগ হবে
          </div>
        </div>
        <div className="flex" style={{ gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn blue" onClick={() => openLoadModal(operator)}>
            ➕ ব্যালেন্স লোড করুন
          </button>
          <button type="button" className="btn gray" onClick={() => openEditBalanceModal(operator)}>
            ✏️ ব্যালেন্স এডিট
          </button>
        </div>
      </div>

      {/* Top 3 KPI Summary Cards */}
      <div className="grid cols-3 mb" style={{ marginBottom: 16 }}>
        <div className="card" style={{ borderLeft: '5px solid #2563eb', background: '#eff6ff' }}>
          <div className="flex between" style={{ alignItems: 'center', gap: 6 }}>
            <span className="label" style={{ fontWeight: 'bold', color: '#1e3a8a' }}>
              💰 মোট রিচার্জ ব্যালেন্স (All SIMs)
            </span>
            <button
              type="button"
              className="btn sm blue"
              style={{ padding: '2px 8px', fontSize: 11 }}
              onClick={() => openLoadModal(operator)}
            >
              + লোড
            </button>
          </div>
          <div className={`value ${totalBalance >= 0 ? 'blue' : 'red'}`} style={{ fontSize: 28 }}>
            {taka(totalBalance)}
          </div>
          <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>
            সব অপারেটর মিলিয়ে বর্তমান ফ্লেক্সিলোড ব্যালেন্স
          </div>
        </div>

        <div className="card" style={{ borderLeft: '4px solid #16a34a', background: '#f0fdf4' }}>
          <div className="label" style={{ fontWeight: 'bold', color: '#166534' }}>
            ⚡ আজকের রিচার্জ ({todayStats.count} টি)
          </div>
          <div className="value green" style={{ fontSize: 28 }}>
            {taka(todayStats.amount)}
          </div>
          <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>
            লাভ: <b className="green">+{taka(todayStats.commission)}</b>
            {(todayStats.due || 0) > 0 ? <> • বাকি: <b className="red">{taka(todayStats.due)}</b></> : ' (ব্যালেন্সে যুক্ত)'}
          </div>
        </div>

        <div className="card" style={{ borderLeft: '4px solid #7c3aed' }}>
          <div className="label">📈 মোট রিচার্জ কমিশন / লাভ</div>
          <div className="value" style={{ fontSize: 28, color: '#7c3aed' }}>
            {taka(totalCommAmt)}
          </div>
          <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>
            সর্বমোট রিচার্জ: <b>{taka(totalRechargeAmt)}</b>
          </div>
        </div>
      </div>

      {/* Per-Operator Balance Cards */}
      <div
        className="card mb"
        style={{
          marginBottom: 16,
          padding: '14px 16px',
          background: '#f8fafc',
          border: '1px solid #cbd5e1',
        }}
      >
        <div className="flex between" style={{ marginBottom: 10, flexWrap: 'wrap', gap: 6 }}>
          <b style={{ fontSize: 14, color: '#0f172a' }}>📶 অপারেটর অনুযায়ী বর্তমান ব্যালেন্স</b>
          <span className="muted" style={{ fontSize: 12 }}>যেকোনো কার্ডে ক্লিক করে লোড বা এডিট করুন</span>
        </div>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))',
            gap: 10,
          }}
        >
          {OPERATORS.map((op) => {
            const bal = getOperatorBalance(op.key);
            const isSelected = operator === op.key;
            return (
              <div
                key={op.key}
                onClick={() => setOperator(op.key)}
                style={{
                  background: isSelected ? op.bg : '#fff',
                  border: isSelected ? `2px solid ${op.color}` : '1px solid #e2e8f0',
                  borderRadius: 12,
                  padding: '10px 12px',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                }}
              >
                <div className="flex between" style={{ alignItems: 'center' }}>
                  <b style={{ fontSize: 13.5, color: op.color }}>{op.key}</b>
                  {isSelected && (
                    <span className="badge blue" style={{ fontSize: 9.5, padding: '1px 6px' }}>
                      সিলেক্টেড
                    </span>
                  )}
                </div>
                <div style={{ fontSize: 19, fontWeight: 800, color: bal >= 0 ? '#0f172a' : '#dc2626', marginTop: 4 }}>
                  {taka(bal)}
                </div>
                <div className="flex" style={{ gap: 6, marginTop: 8 }}>
                  <button
                    type="button"
                    className="btn sm blue"
                    style={{ flex: 1, padding: '4px 6px', fontSize: 11 }}
                    onClick={(e) => {
                      e.stopPropagation();
                      openLoadModal(op.key);
                    }}
                  >
                    + লোড
                  </button>
                  <button
                    type="button"
                    className="btn sm gray"
                    style={{ padding: '4px 8px', fontSize: 11 }}
                    onClick={(e) => {
                      e.stopPropagation();
                      openEditBalanceModal(op.key);
                    }}
                    title="ব্যালেন্স এডিট করুন"
                  >
                    ✏️
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Main 2-Column Area */}
      <div className="grid cols-2">
        {/* Left: Add Recharge */}
        <div className="card">
          <h3>➕ কাস্টমারকে রিচার্জ দিন</h3>
          <form className="form-grid mt8" onSubmit={submit}>
            <div>
              <label>অপারেটর</label>
              <select value={operator} onChange={(e) => setOperator(e.target.value)}>
                {OPERATORS.map((op) => (
                  <option key={op.key} value={op.key}>
                    {op.label} — ব্যালেন্স: {taka(getOperatorBalance(op.key))}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label>কাস্টমারের মোবাইল নম্বর (ঐচ্ছিক)</label>
              <input
                type="tel"
                placeholder="01XXXXXXXXX"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>
            <div>
              <label>রিচার্জের ধরণ</label>
              <select
                value={rechargeType}
                onChange={(e) => {
                  setRechargeType(e.target.value);
                  if (e.target.value === 'package') {
                    setCommission('');
                  }
                }}
              >
                <option value="regular">সাধারণ রিচার্জ (২.৮% কমিশন)</option>
                <option value="package">প্যাকেজ / এমবি অফার (কাস্টম কমিশন)</option>
              </select>
            </div>
            <div>
              <label>পরিমাণ (৳) *</label>
              <input
                type="number"
                required
                min="1"
                step="any"
                placeholder="যেমন: ১০০ বা ৫০০"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                style={{ fontSize: 17, fontWeight: 'bold' }}
              />
            </div>
            <div>
              <label>লাভ / কমিশন (৳) — ব্যালেন্সে যোগ হবে</label>
              <input
                type="number"
                step="0.01"
                placeholder="অটো হিসাবকৃত / কাস্টম"
                value={commission}
                onChange={(e) => setCommission(e.target.value)}
                style={{ fontSize: 16, fontWeight: 'bold', color: '#15803d' }}
              />
            </div>

            {/* Payment Method Toggle: Cash vs Baki */}
            <div>
              <label>পেমেন্টের ধরন</label>
              <div className="flex" style={{ gap: 8 }}>
                <button
                  type="button"
                  className={`btn sm ${paymentMethod === 'cash' ? 'green' : 'gray'}`}
                  style={{ flex: 1, padding: '10px 12px', fontSize: 13.5 }}
                  onClick={() => setPaymentMethod('cash')}
                >
                  💵 নগদ (Cash)
                </button>
                <button
                  type="button"
                  className={`btn sm ${paymentMethod === 'baki' ? 'red' : 'gray'}`}
                  style={{ flex: 1, padding: '10px 12px', fontSize: 13.5 }}
                  onClick={() => {
                    setPaymentMethod('baki');
                    if (!customerPhone && phone) setCustomerPhone(phone);
                  }}
                >
                  🧾 বাকি (Due)
                </button>
              </div>
            </div>

            {/* Strict Baki Customer Info (Name, Phone, Address ALL Required) */}
            {paymentMethod === 'baki' && (
              <div
                style={{
                  background: '#fef2f2',
                  border: '1.5px solid #fca5a5',
                  borderRadius: 10,
                  padding: '12px 14px',
                  display: 'grid',
                  gap: 10,
                }}
              >
                <div style={{ fontSize: 12.5, fontWeight: 'bold', color: '#991b1b' }}>
                  ⚠️ বাকি দিতে নিচের ৩টি তথ্য অবশ্যই পূরণ করতে হবে:
                </div>

                <div>
                  <label style={{ color: '#7f1d1d' }}>গ্রাহকের নাম *</label>
                  <input
                    type="text"
                    required
                    placeholder="পূর্ণ নাম লিখুন"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    style={{ background: '#fff' }}
                  />
                </div>

                <div>
                  <label style={{ color: '#7f1d1d' }}>ফোন নম্বর *</label>
                  <input
                    type="tel"
                    required
                    placeholder="01XXXXXXXXX"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    style={{ background: '#fff' }}
                  />
                </div>

                <div>
                  <label style={{ color: '#7f1d1d' }}>ঠিকানা / অ্যাড্রেস *</label>
                  <textarea
                    required
                    rows={2}
                    placeholder="গ্রাম / পাড়া / বাড়ি / হল বা রোড নম্বর লিখুন"
                    value={customerAddress}
                    onChange={(e) => setCustomerAddress(e.target.value)}
                    style={{ background: '#fff', resize: 'vertical' }}
                  />
                </div>

                <div className="form-grid two" style={{ gap: 10 }}>
                  <div>
                    <label style={{ color: '#7f1d1d' }}>এখন নগদ জমা (ঐচ্ছিক)</label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      placeholder="০ (পুরোটাই বাকি)"
                      value={bakiPaidNow}
                      onChange={(e) => setBakiPaidNow(e.target.value)}
                      style={{ background: '#fff' }}
                    />
                  </div>
                  <div>
                    <label style={{ color: '#7f1d1d' }}>নোট (ঐচ্ছিক)</label>
                    <input
                      type="text"
                      placeholder="যেমন: কালকে দেবে"
                      value={bakiNote}
                      onChange={(e) => setBakiNote(e.target.value)}
                      style={{ background: '#fff' }}
                    />
                  </div>
                </div>

                {amtNum > 0 && (
                  <div
                    style={{
                      background: '#fff',
                      border: '1px solid #fecaca',
                      borderRadius: 8,
                      padding: '8px 10px',
                      fontSize: 13,
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <span style={{ color: '#7f1d1d' }}>
                      নগদ জমা: <b>{taka(Math.min(amtNum, paidNowNum))}</b>
                    </span>
                    <span style={{ color: '#dc2626', fontWeight: 'bold' }}>
                      বাকি খাতায় উঠবে: {taka(previewDue)}
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Live Balance Effect Preview */}
            <div
              style={{
                background: previewNewBal >= 0 ? '#f0fdf4' : '#fef2f2',
                border: `1px solid ${previewNewBal >= 0 ? '#bbf7d0' : '#fecaca'}`,
                borderRadius: 10,
                padding: '10px 14px',
                fontSize: 13,
                lineHeight: 1.8,
              }}
            >
              <div className="flex between">
                <span className="muted">বর্তমান {operator} ব্যালেন্স:</span>
                <b>{taka(curOpBal)}</b>
              </div>
              {amtNum > 0 && (
                <>
                  <div className="flex between" style={{ color: '#dc2626' }}>
                    <span>− রিচার্জ কাটবে:</span>
                    <b>−{taka(amtNum)}</b>
                  </div>
                  <div className="flex between" style={{ color: '#16a34a' }}>
                    <span>+ লাভ / কমিশন যোগ হবে:</span>
                    <b>+{taka(commNum)}</b>
                  </div>
                  <div
                    className="flex between"
                    style={{
                      borderTop: '1px dashed #cbd5e1',
                      marginTop: 4,
                      paddingTop: 4,
                      fontSize: 14.5,
                      fontWeight: 'bold',
                    }}
                  >
                    <span>নতুন {operator} ব্যালেন্স হবে:</span>
                    <span style={{ color: previewNewBal >= 0 ? '#15803d' : '#dc2626' }}>
                      {taka(previewNewBal)}
                    </span>
                  </div>
                </>
              )}
            </div>

            <button
              className={`btn ${paymentMethod === 'baki' ? 'red' : 'green'}`}
              style={{ marginTop: 4 }}
              disabled={loading}
            >
              {loading
                ? 'সংরক্ষণ হচ্ছে...'
                : paymentMethod === 'baki'
                ? '🧾 বাকি রিচার্জ নিশ্চিত করুন'
                : '⚡ রিচার্জ নিশ্চিত করুন'}
            </button>
          </form>
          {msg && <div className={`msg mt ${msg.type}`}>{msg.text}</div>}
        </div>

        {/* Right: History Tabs (Recharges & Balance Loads) */}
        <div className="card">
          <div className="flex between" style={{ flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
            <div className="flex" style={{ gap: 6, flexWrap: 'wrap' }}>
              <button
                type="button"
                className={`btn sm ${historyTab === 'recharges' ? '' : 'gray'}`}
                onClick={() => setHistoryTab('recharges')}
              >
                ⚡ রিচার্জ ইতিহাস ({recharges.length})
              </button>
              <button
                type="button"
                className={`btn sm ${historyTab === 'loads' ? 'blue' : 'gray'}`}
                onClick={() => setHistoryTab('loads')}
              >
                💰 ব্যালেন্স লোড ({loads.length})
              </button>
            </div>
            <div className="muted" style={{ fontSize: 12.5 }}>
              মোট: <b>{taka(totalRechargeAmt)}</b> • লাভ: <b className="green">{taka(totalCommAmt)}</b>
              {totalDueAmt > 0 && <> • বাকি: <b className="red">{taka(totalDueAmt)}</b></>}
            </div>
          </div>

          {historyTab === 'recharges' ? (
            <div className="table-wrap mt8" style={{ maxHeight: 420, overflowY: 'auto' }}>
              <table>
                <thead>
                  <tr>
                    <th>তারিখ</th>
                    <th>অপারেটর / নম্বর</th>
                    <th>পরিমাণ</th>
                    <th>লাভ (+)</th>
                    <th>ব্যালেন্স</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {recharges.map((r) => (
                    <tr key={r._id}>
                      <td style={{ fontSize: 11.5, color: 'var(--muted)' }}>
                        {new Date(r.date).toLocaleDateString('bn-BD')}
                      </td>
                      <td>
                        <span className="badge blue" style={{ fontSize: 11 }}>{r.operator}</span>
                        {r.isBaki && (
                          <span className="badge red" style={{ fontSize: 10, marginLeft: 4 }}>
                            বাকি {taka(r.dueAmount || 0)}
                          </span>
                        )}
                        {(r.customerName || r.phone) && (
                          <div className="muted" style={{ fontSize: 11, marginTop: 2 }}>
                            {r.customerName ? <b>{r.customerName}</b> : null}
                            {r.customerName && r.phone ? ' • ' : ''}
                            {r.phone || ''}
                          </div>
                        )}
                        {r.customerAddress && (
                          <div className="muted" style={{ fontSize: 10.5 }}>
                            📍 {r.customerAddress}
                          </div>
                        )}
                      </td>
                      <td><b style={{ color: '#dc2626' }}>−{taka(r.amount)}</b></td>
                      <td><b className="green">+{taka(r.commission)}</b></td>
                      <td>
                        <span style={{ fontSize: 12.5, fontWeight: 600 }}>
                          {typeof r.balanceAfter === 'number' && r.balanceAfter !== 0 ? taka(r.balanceAfter) : '—'}
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn sm red"
                          style={{ padding: '2px 7px', fontSize: 11 }}
                          onClick={() => handleDeleteRecharge(r._id)}
                          title="মুছে ফেলুন"
                        >
                          🗑
                        </button>
                      </td>
                    </tr>
                  ))}
                  {recharges.length === 0 && (
                    <tr>
                      <td colSpan={6} className="empty">
                        কোনো রিচার্জের রেকর্ড পাওয়া যায়নি
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="table-wrap mt8" style={{ maxHeight: 420, overflowY: 'auto' }}>
              <table>
                <thead>
                  <tr>
                    <th>তারিখ</th>
                    <th>অপারেটর</th>
                    <th>ধরন</th>
                    <th>টাকা</th>
                    <th>নতুন ব্যালেন্স</th>
                    <th>নোট</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {loads.map((l) => {
                    const isLoad = l.type === 'load';
                    return (
                      <tr key={l._id}>
                        <td style={{ fontSize: 11.5, color: 'var(--muted)' }}>
                          {new Date(l.date).toLocaleDateString('bn-BD')}
                        </td>
                        <td><span className="badge blue" style={{ fontSize: 11 }}>{l.operator}</span></td>
                        <td>
                          <span className={`badge ${isLoad ? 'green' : 'amber'}`} style={{ fontSize: 10.5 }}>
                            {isLoad ? 'লোড' : 'এডিট'}
                          </span>
                        </td>
                        <td>
                          <b className={l.amount >= 0 ? 'green' : 'red'}>
                            {l.amount >= 0 ? '+' : ''}{taka(l.amount)}
                          </b>
                        </td>
                        <td><b>{taka(l.balanceAfter)}</b></td>
                        <td className="muted" style={{ fontSize: 12 }}>{l.note || '—'}</td>
                        <td>
                          <button
                            type="button"
                            className="btn sm red"
                            style={{ padding: '2px 7px', fontSize: 11 }}
                            onClick={() => handleDeleteLoad(l._id)}
                            title="মুছে ফেলুন"
                          >
                            🗑
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                  {loads.length === 0 && (
                    <tr>
                      <td colSpan={7} className="empty">
                        এখনো কোনো ব্যালেন্স লোড করা হয়নি। উপরের "➕ ব্যালেন্স লোড করুন" বাটনে ক্লিক করুন।
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Balance Load / Edit Modal */}
      {balanceModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.55)',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            zIndex: 9999,
            padding: 16,
          }}
          onClick={() => setBalanceModal(null)}
        >
          <div
            className="card"
            style={{ width: 440, maxWidth: '100%', background: '#fff' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex between" style={{ alignItems: 'center', marginBottom: 10 }}>
              <h3 style={{ margin: 0, color: balanceModal.mode === 'load' ? '#1d4ed8' : '#0f172a' }}>
                {balanceModal.mode === 'load' ? '➕ রিচার্জ ব্যালেন্স লোড করুন' : '✏️ রিচার্জ ব্যালেন্স এডিট করুন'}
              </h3>
              <button type="button" className="btn sm gray" onClick={() => setBalanceModal(null)}>✕</button>
            </div>

            <form className="form-grid" onSubmit={handleBalanceModalSubmit}>
              <div>
                <label>অপারেটর</label>
                <select
                  value={modalOperator}
                  onChange={(e) => {
                    const op = e.target.value;
                    setModalOperator(op);
                    if (balanceModal.mode === 'edit') {
                      const cur = getOperatorBalance(op);
                      setModalAmount(cur > 0 ? String(cur) : '');
                    }
                  }}
                >
                  {OPERATORS.map((op) => (
                    <option key={op.key} value={op.key}>
                      {op.label} (বর্তমান: {taka(getOperatorBalance(op.key))})
                    </option>
                  ))}
                </select>
              </div>

              <div
                style={{
                  background: '#eff6ff',
                  border: '1px solid #bfdbfe',
                  borderRadius: 8,
                  padding: '8px 12px',
                  fontSize: 13,
                  color: '#1e40af',
                }}
              >
                বর্তমান {modalOperator} ব্যালেন্স: <b>{taka(getOperatorBalance(modalOperator))}</b>
                {balanceModal.mode === 'load' && Number(modalAmount) > 0 && (
                  <div style={{ marginTop: 2, color: '#15803d', fontWeight: 'bold' }}>
                    লোডের পর নতুন ব্যালেন্স: {taka(round2(getOperatorBalance(modalOperator) + Number(modalAmount)))}
                  </div>
                )}
              </div>

              <div>
                <label style={{ fontWeight: 'bold' }}>
                  {balanceModal.mode === 'load' ? 'কত টাকা ব্যালেন্স নিলেন? (৳) *' : 'সিমে বর্তমানে কত টাকা আছে? (৳) *'}
                </label>
                <input
                  type="number"
                  step="any"
                  required
                  autoFocus
                  placeholder={balanceModal.mode === 'load' ? 'যেমন: ৫০০০' : 'যেমন: ৪৫২০.৫০'}
                  value={modalAmount}
                  onChange={(e) => setModalAmount(e.target.value)}
                  style={{ fontSize: 18, fontWeight: 'bold' }}
                />
                {balanceModal.mode === 'load' && (
                  <div className="flex" style={{ gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
                    {[500, 1000, 2000, 5000, 10000].map((val) => (
                      <button
                        key={val}
                        type="button"
                        className="btn sm gray"
                        style={{ padding: '2px 8px', fontSize: 11 }}
                        onClick={() => setModalAmount(String(val))}
                      >
                        ৳{val.toLocaleString('en-IN')}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label>নোট (ঐচ্ছিক)</label>
                <input
                  placeholder={balanceModal.mode === 'load' ? 'যেমন: এজেন্ট থেকে লোড নেওয়া' : 'যেমন: সিম ব্যালেন্স মিলানো'}
                  value={modalNote}
                  onChange={(e) => setModalNote(e.target.value)}
                />
              </div>

              <div className="flex" style={{ gap: 8, marginTop: 6 }}>
                <button
                  type="submit"
                  className={`btn ${balanceModal.mode === 'load' ? 'blue' : 'green'}`}
                  style={{ flex: 1 }}
                  disabled={modalSaving}
                >
                  {modalSaving
                    ? 'সংরক্ষণ হচ্ছে...'
                    : balanceModal.mode === 'load'
                    ? '➕ ব্যালেন্স যোগ করুন'
                    : '💾 ব্যালেন্স সেভ করুন'}
                </button>
                <button type="button" className="btn gray" onClick={() => setBalanceModal(null)}>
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
