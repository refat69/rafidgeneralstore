'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { taka, num } from '@/lib/money';
import toast from 'react-hot-toast';
import {
  buildBakiReminderMessage,
  formatBnDate,
  getSmsUrl,
  getWhatsAppUrl,
} from '@/lib/messaging';

export default function BakiPage() {
  const [baki, setBaki] = useState([]);
  const [form, setForm] = useState({ customerName: '', customerPhone: '', amount: '', note: '' });
  const [msg, setMsg] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState('all'); // 'all' | 'owe' | 'given'

  // Modal & Details States for Baki Page
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [salesHistory, setSalesHistory] = useState([]);
  const [rechargeHistory, setRechargeHistory] = useState([]);
  const [bkashHistory, setBkashHistory] = useState([]);
  const [customerBakiRecords, setCustomerBakiRecords] = useState([]);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [activeTab, setActiveTab] = useState('all'); // all | purchases | baki | edit
  
  // Edit Profile Form State
  const [editForm, setEditForm] = useState({ name: '', phone: '' });
  const [editMsg, setEditMsg] = useState(null);
  const [savingProfile, setSavingProfile] = useState(false);

  // Custom Digital Payment Modal State (direction: 'collect' | 'pay')
  const [collectModal, setCollectModal] = useState({ open: false, customerName: '', amount: '', id: null, isModalContext: false, direction: 'collect' });

  // Reminder Message Modal (WhatsApp / imo / SMS)
  const [msgModalBaki, setMsgModalBaki] = useState(null);
  const [shopName, setShopName] = useState('রাফিদ জেনারেল স্টোর');

  // New Baki Form State inside Profile Modal
  const [newBakiForm, setNewBakiForm] = useState({ amount: '', note: '' });
  const [bakiMsg, setBakiMsg] = useState(null);
  const [savingBaki, setSavingBaki] = useState(false);

  useEffect(() => {
    load();
    fetch('/api/auth/me')
      .then((r) => r.json())
      .then((d) => {
        if (d?.user?.shopName) setShopName(d.user.shopName);
      })
      .catch(() => {});
  }, []);
  
  function load() { 
    fetch('/api/baki')
      .then((r) => r.json())
      .then((d) => setBaki(d.baki || []))
      .catch(() => {}); 
  }

  async function openCustomerProfile(customerName) {
    setActiveTab('all');
    setLoadingDetails(true);
    setEditMsg(null);
    setBakiMsg(null);
    setNewBakiForm({ amount: '', note: '' });
    setSalesHistory([]);
    setRechargeHistory([]);
    setBkashHistory([]);
    setCustomerBakiRecords([]);

    // Since we only have the name from Baki record initially, fetch customer info by name
    const encodedName = encodeURIComponent(customerName);
    // Setting a temporary object until fetched
    setSelectedCustomer({ name: customerName, phone: '' });

    try {
      const res = await fetch(`/api/customers/${encodedName}?t=${Date.now()}`);
      const data = await res.json();
      if (res.ok && data.customer) {
        setSelectedCustomer(data.customer);
        setEditForm({ name: data.customer.name, phone: data.customer.phone || '' });
        setSalesHistory(data.sales || []);
        setRechargeHistory(data.recharges || []);
        setBkashHistory(data.bkashTxns || []);
        setCustomerBakiRecords(data.bakiRecords || []);
      } else {
        // Fallback if API couldn't find/create
        setSelectedCustomer({ name: customerName, phone: '' });
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingDetails(false);
    }
  }

  async function handleUpdateProfile(e) {
    e.preventDefault();
    if (!editForm.name.trim()) return;
    setSavingProfile(true);
    setEditMsg(null);

    const identifier = selectedCustomer._id || encodeURIComponent(selectedCustomer.name);

    try {
      const res = await fetch(`/api/customers/${identifier}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editForm),
      });
      const data = await res.json();
      if (res.ok) {
        setEditMsg({ type: 'ok', text: '✅ প্রোফাইল সফলভাবে আপডেট হয়েছে!' });
        setSelectedCustomer({ ...selectedCustomer, name: editForm.name, phone: editForm.phone });
        load(); // Refresh main baki list
      } else {
        setEditMsg({ type: 'err', text: data.error || 'আপডেট করতে সমস্যা হয়েছে' });
      }
    } catch (e) {
      setEditMsg({ type: 'err', text: 'সার্ভার সমস্যা হয়েছে' });
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleAddBakiInModal(e) {
    e.preventDefault();
    if (!newBakiForm.amount) return;
    setSavingBaki(true);
    setBakiMsg(null);

    try {
      const res = await fetch('/api/baki', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: selectedCustomer.name,
          customerPhone: selectedCustomer.phone || '',
          amount: newBakiForm.amount,
          note: newBakiForm.note,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setBakiMsg({ type: 'ok', text: '✅ নতুন বাকি রেকর্ড যোগ হয়েছে' });
        setNewBakiForm({ amount: '', note: '' });
        load(); // Refresh main baki list
        openCustomerProfile(selectedCustomer.name); // Refresh modal data
      } else {
        setBakiMsg({ type: 'err', text: data.error || 'সমস্যা হয়েছে' });
      }
    } catch (e) {
      setBakiMsg({ type: 'err', text: 'সার্ভার সমস্যা হয়েছে' });
    } finally {
      setSavingBaki(false);
    }
  }

  function openCollectModal(customerName, id = null, isModalContext = false, direction = 'collect') {
    setCollectModal({ open: true, customerName, amount: '', id, isModalContext, direction });
  }

  async function submitCollectModal(e) {
    e.preventDefault();
    const amt = Number(collectModal.amount);
    if (!amt || isNaN(amt) || amt <= 0) {
      toast.error('সঠিক টাকার পরিমাণ দিন');
      return;
    }

    const isPay = collectModal.direction === 'pay';
    try {
      const res = await fetch('/api/baki', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: collectModal.customerName,
          id: collectModal.id,
          paid: amt,
          direction: collectModal.direction || 'collect',
        }),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success(isPay ? `✅ ${taka(amt)} দেনা পরিশোধ করা হয়েছে!` : `✅ ${taka(amt)} জমা গ্রহণ করা হয়েছে!`);
        const cName = collectModal.customerName;
        const wasInModal = collectModal.isModalContext;
        setCollectModal({ open: false, customerName: '', amount: '', id: null, isModalContext: false, direction: 'collect' });
        load(); // Refresh main list
        if (wasInModal && cName) {
          openCustomerProfile(cName); // Refresh modal data
        }
      } else {
        toast.error(data.error || 'হিসাব আপডেট করতে সমস্যা হয়েছে');
      }
    } catch (e) {
      toast.error('সার্ভার সমস্যা হয়েছে');
    }
  }

  async function add(e) {
    e.preventDefault();
    setMsg(null);
    const res = await fetch('/api/baki', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    if (!res.ok) { setMsg({ type: 'err', text: 'সমস্যা হয়েছে' }); toast.error('বাকি যোগ করতে সমস্যা হয়েছে'); return; }
    setMsg({ type: 'ok', text: '✅ বাকি যোগ হয়েছে' });
    toast.success('✅ বাকি যোগ হয়েছে');
    setForm({ customerName: '', customerPhone: '', amount: '', note: '' });
    load();
  }

  async function remove(id) {
    if (!confirm('মুছে ফেলবেন?')) return;
    await fetch(`/api/baki?id=${id}`, { method: 'DELETE' });
    load();
  }

  const owe = baki.filter((b) => b.amount > 0).reduce((a, b) => a + b.amount, 0); // পাওনা
  const given = baki.filter((b) => b.amount < 0).reduce((a, b) => a - b.amount, 0); // দেনা
  const oweCount = baki.filter((b) => b.amount > 0).length;
  const givenCount = baki.filter((b) => b.amount < 0).length;

  // Normalize Bengali digits (০-৯) to English digits (0-9) for reliable phone/note search
  const normalizeText = (val) =>
    String(val || '')
      .toLowerCase()
      .replace(/[০-৯]/g, (d) => '০১২৩৪৫৬৭৮৯'.indexOf(d))
      .trim();

  const query = normalizeText(searchTerm);
  const filteredBaki = baki.filter((b) => {
    if (filterType === 'owe' && !(b.amount > 0)) return false;
    if (filterType === 'given' && !(b.amount < 0)) return false;
    if (!query) return true;
    const nameMatch = normalizeText(b.customerName).includes(query);
    const phoneMatch = normalizeText(b.customerPhone).includes(query);
    const addressMatch = normalizeText(b.customerAddress).includes(query);
    const noteMatch = normalizeText(b.note).includes(query);
    return nameMatch || phoneMatch || addressMatch || noteMatch;
  });

  return (
    <div>
      <div className="topbar">
        <div>
          <h2>🧾 বাকি / পাওনা</h2>
          <div className="sub">
            আমাদের পাওনা: <b className="green">{taka(owe)}</b> &nbsp;•&nbsp; আমাদের দেনা: <b className="red">{taka(given)}</b>
          </div>
        </div>
        <div className="flex" style={{ gap: 8 }}>
          <Link href="/admin/bkash-b2b" className="btn blue">
            🤝 বিকাশ পার্টনার হিসাব (B2B)
          </Link>
        </div>
      </div>

      <div className="grid cols-2">
        <div className="card">
          <h3>➕ নতুন বাকি/লেনদেন</h3>
          <form className="form-grid two mt8" onSubmit={add}>
            <div style={{ gridColumn: '1 / -1' }}>
              <label>নাম</label>
              <input value={form.customerName} onChange={(e) => setForm({ ...form, customerName: e.target.value })} required />
            </div>
            <div>
              <label>মোবাইল</label>
              <input value={form.customerPhone} onChange={(e) => setForm({ ...form, customerPhone: e.target.value })} />
            </div>
            <div>
              <label>টাকা (+ পাওনা, − দেনা)</label>
              <input type="number" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} required />
            </div>
            <div style={{ gridColumn: '1 / -1' }}>
              <label>নোট</label>
              <input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
            </div>
            <button className="btn" style={{ gridColumn: '1 / -1' }}>যোগ করুন</button>
          </form>
          <p className="muted" style={{ fontSize: 12.5, marginTop: 8 }}>
            ধনাত্মক (+) = গ্রাহক আমাদের কাছে বাকি • ঋণাত্মক (−) = আমরা সাপ্লায়ারকে দেনা
          </p>
          {msg && <div className={`msg ${msg.type}`}>{msg.text}</div>}
        </div>

        <div className="card">
          <div className="flex between" style={{ flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
            <h3 style={{ margin: 0 }}>📋 তালিকা ({filteredBaki.length} জন)</h3>
            <div className="flex" style={{ gap: 6, flexWrap: 'wrap' }}>
              <button
                type="button"
                className={`btn sm ${filterType === 'all' ? '' : 'gray'}`}
                style={{ padding: '4px 10px', fontSize: 12 }}
                onClick={() => setFilterType('all')}
              >
                সব ({baki.length})
              </button>
              <button
                type="button"
                className={`btn sm ${filterType === 'owe' ? 'green' : 'gray'}`}
                style={{ padding: '4px 10px', fontSize: 12 }}
                onClick={() => setFilterType('owe')}
              >
                পাওনা ({oweCount})
              </button>
              <button
                type="button"
                className={`btn sm ${filterType === 'given' ? 'red' : 'gray'}`}
                style={{ padding: '4px 10px', fontSize: 12 }}
                onClick={() => setFilterType('given')}
              >
                দেনা ({givenCount})
              </button>
            </div>
          </div>

          {/* Search Box */}
          <div style={{ position: 'relative', marginBottom: 10 }}>
            <input
              type="search"
              placeholder="🔍 নাম, মোবাইল নম্বর বা নোট লিখে লোক খুঁজুন..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              aria-label="বাকির তালিকায় লোক খুঁজুন"
              style={{
                width: '100%',
                padding: '10px 38px 10px 13px',
                borderRadius: 10,
                border: '1.5px solid #cbd5e1',
                fontSize: 14,
              }}
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                title="সার্চ মুছুন"
                aria-label="সার্চ মুছুন"
                style={{
                  position: 'absolute',
                  right: 8,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  border: 'none',
                  background: '#e2e8f0',
                  color: '#334155',
                  width: 24,
                  height: 24,
                  borderRadius: '50%',
                  cursor: 'pointer',
                  fontSize: 12,
                  fontWeight: 'bold',
                }}
              >
                ✕
              </button>
            )}
          </div>

          <div className="table-wrap mt8">
            <table style={{ tableLayout: 'fixed', width: '100%', minWidth: 520 }}>
              <thead>
                <tr>
                  <th style={{ width: '32%' }}>নাম</th>
                  <th style={{ width: '18%' }}>টাকা</th>
                  <th style={{ width: '24%' }}>নোট</th>
                  <th style={{ width: '26%' }}>অ্যাকশন</th>
                </tr>
              </thead>
              <tbody>
                {filteredBaki.map((b) => {
                  const recCount = Array.isArray(b.records) ? b.records.length : 1;
                  const shortNote = (Array.isArray(b.notes) && b.notes.filter(Boolean)[0]) || b.note || '—';
                  return (
                  <tr key={b._id}>
                    <td style={{ overflow: 'hidden', verticalAlign: 'middle' }}>
                      <b 
                        style={{ cursor: 'pointer', color: 'var(--primary)', textDecoration: 'underline', wordBreak: 'break-word' }} 
                        onClick={() => openCustomerProfile(b.customerName)}
                        title="কাস্টমার প্রোফাইল ও সম্পূর্ণ ইতিহাস দেখতে ক্লিক করুন"
                      >
                        {b.customerName}
                      </b>
                      {b.customerPhone && (
                        <div className="muted" style={{ fontSize: 11.5 }}>{b.customerPhone}</div>
                      )}
                      {b.customerAddress && (
                        <div
                          className="muted"
                          title={b.customerAddress}
                          style={{ fontSize: 11, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}
                        >
                          📍 {b.customerAddress}
                        </div>
                      )}
                      {b.dueDate && b.amount > 0 && (
                        <div
                          style={{
                            fontSize: 11,
                            fontWeight: 600,
                            marginTop: 2,
                            color: new Date(b.dueDate) < new Date() ? '#b91c1c' : '#92400e',
                          }}
                        >
                          📅 {formatBnDate(b.dueDate)}
                        </div>
                      )}
                    </td>
                    <td className={b.amount > 0 ? 'amber' : 'red'} style={{ verticalAlign: 'middle', whiteSpace: 'nowrap' }}>
                      <b>{b.amount > 0 ? taka(b.amount) : '−' + taka(-b.amount)}</b>
                    </td>
                    <td
                      className="muted"
                      style={{ verticalAlign: 'middle', cursor: 'pointer', overflow: 'hidden' }}
                      onClick={() => openCustomerProfile(b.customerName)}
                      title={b.note || 'বিস্তারিত দেখতে ক্লিক করুন'}
                    >
                      <div
                        style={{
                          fontSize: 12.5,
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {shortNote}
                      </div>
                      <div style={{ fontSize: 11, marginTop: 2, color: 'var(--primary)', fontWeight: 600 }}>
                        {recCount > 1 ? `${recCount}টি হিসাব • ` : ''}বিস্তারিত দেখুন →
                      </div>
                    </td>
                    <td style={{ verticalAlign: 'middle' }}>
                      <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                        <button 
                          className="btn sm" 
                          onClick={() => openCustomerProfile(b.customerName)}
                          title="কবে কী কী কত টাকার নিলো সব দেখুন"
                        >
                          👁️ বিস্তারিত
                        </button>
                        {b.amount > 0 && (
                          <button
                            className="btn sm"
                            style={{ background: '#25D366', color: '#fff' }}
                            onClick={() => setMsgModalBaki(b)}
                            title="WhatsApp / imo / SMS তাগাদা মেসেজ পাঠান"
                          >
                            💬
                          </button>
                        )}
                        {b.amount > 0 && <button className="btn sm green" onClick={() => openCollectModal(b.customerName, b._id, false, 'collect')}>জমা</button>}
                        {b.amount < 0 && <button className="btn sm blue" onClick={() => openCollectModal(b.customerName, b._id, false, 'pay')}>পরিশোধ</button>}
                        <button className="btn sm red" onClick={() => remove(b._id)}>🗑</button>
                      </div>
                    </td>
                  </tr>
                  );
                })}
                {filteredBaki.length === 0 && (
                  <tr>
                    <td colSpan={4} className="empty">
                      {baki.length === 0 ? (
                        'কোনো বাকি নেই'
                      ) : (
                        <div>
                          <div>
                            {searchTerm ? `"${searchTerm}" দিয়ে কোনো লোক পাওয়া যায়নি` : 'এই ফিল্টারে কোনো বাকি রেকর্ড নেই'}
                          </div>
                          <button
                            type="button"
                            className="btn sm gray mt8"
                            onClick={() => {
                              setSearchTerm('');
                              setFilterType('all');
                            }}
                          >
                            সার্চ ও ফিল্টার মুছুন
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Reminder Message Modal (WhatsApp / imo / SMS / Copy) */}
      {msgModalBaki && (() => {
        const reminderText = buildBakiReminderMessage(msgModalBaki, shopName);
        return (
          <div className="modal-backdrop" style={{ zIndex: 1200 }} onClick={() => setMsgModalBaki(null)}>
            <div className="modal-container" style={{ maxWidth: 440 }} onClick={(e) => e.stopPropagation()}>
              <div className="modal-header" style={{ background: '#f8fafc', padding: '16px 20px' }}>
                <h3 style={{ margin: 0, fontSize: 17 }}>💬 বাকি তাগাদা মেসেজ পাঠান</h3>
                <button
                  type="button"
                  className="btn sm red"
                  onClick={() => setMsgModalBaki(null)}
                  style={{ padding: '4px 8px', borderRadius: '50%' }}
                >
                  ✕
                </button>
              </div>
              <div style={{ padding: 18, display: 'grid', gap: 12 }}>
                <div style={{ background: '#f1f5f9', borderRadius: 8, padding: '10px 12px', fontSize: 13 }}>
                  <div><b>গ্রাহক:</b> {msgModalBaki.customerName}</div>
                  {msgModalBaki.customerPhone && <div><b>ফোন:</b> {msgModalBaki.customerPhone}</div>}
                  <div><b>বাকি:</b> <b className="red">{taka(msgModalBaki.amount)}</b></div>
                  {msgModalBaki.dueDate && <div><b>কবে দিবে:</b> 📅 {formatBnDate(msgModalBaki.dueDate)}</div>}
                </div>

                <textarea
                  readOnly
                  rows={6}
                  value={reminderText}
                  style={{ width: '100%', fontSize: 12.5, background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: 8, padding: 10 }}
                />

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8 }}>
                  <button
                    type="button"
                    className="btn sm"
                    style={{ background: '#25D366', color: '#fff', fontWeight: 'bold' }}
                    onClick={() => window.open(getWhatsAppUrl(msgModalBaki.customerPhone, reminderText), '_blank', 'noopener,noreferrer')}
                  >
                    📲 WhatsApp
                  </button>
                  <button
                    type="button"
                    className="btn sm"
                    style={{ background: '#0ea5e9', color: '#fff', fontWeight: 'bold' }}
                    onClick={() => {
                      window.location.href = getSmsUrl(msgModalBaki.customerPhone, reminderText);
                    }}
                  >
                    💬 SMS (নম্বরে)
                  </button>
                  <button
                    type="button"
                    className="btn sm"
                    style={{ background: '#7c3aed', color: '#fff', fontWeight: 'bold' }}
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(reminderText);
                        toast.success('📋 মেসেজ কপি হয়েছে! imo-তে পেস্ট করুন');
                      } catch {
                        toast.error('কপি করা যায়নি');
                      }
                      window.location.href = 'imo://';
                    }}
                  >
                    💜 imo (কপি+খুলুন)
                  </button>
                  <button
                    type="button"
                    className="btn sm gray"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(reminderText);
                        toast.success('📋 মেসেজ কপি হয়েছে!');
                      } catch {
                        toast.error('কপি করা যায়নি');
                      }
                    }}
                  >
                    📋 কপি করুন
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Custom Digital Payment Collection Popup Modal */}
      {collectModal.open && (
        <div className="modal-backdrop" style={{ zIndex: 1100 }} onClick={() => setCollectModal({ ...collectModal, open: false })}>
          <div className="modal-container" style={{ maxWidth: 420 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header" style={{ background: '#f8fafc', padding: '16px 20px' }}>
              <h3 style={{ margin: 0, fontSize: 17, display: 'flex', alignItems: 'center', gap: 8 }}>
                {collectModal.direction === 'pay' ? '💸 দেনা পরিশোধ' : '💰 বকেয়া জমা গ্রহণ'}
              </h3>
              <button 
                className="btn sm red" 
                onClick={() => setCollectModal({ ...collectModal, open: false })}
                style={{ padding: '4px 8px', borderRadius: '50%' }}
              >
                ✕
              </button>
            </div>
            <form onSubmit={submitCollectModal} style={{ padding: 20 }}>
              <div style={{ background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: 8, padding: 12, marginBottom: 16 }}>
                <div style={{ fontSize: 13, color: '#1e40af' }}>গ্রাহকের নাম:</div>
                <div style={{ fontSize: 16, fontWeight: 'bold', color: '#1e3a8a' }}>👤 {collectModal.customerName}</div>
              </div>
              <div style={{ marginBottom: 16 }}>
                <label style={{ fontSize: 14, fontWeight: '600', color: '#334155', display: 'block', marginBottom: 6 }}>
                  {collectModal.direction === 'pay' ? 'পরিশোধকৃত টাকার পরিমাণ (৳)' : 'জমা প্রাপ্ত টাকার পরিমাণ (৳)'}
                </label>
                <input 
                  type="number"
                  autoFocus
                  required
                  placeholder="যেমন: ৫০০"
                  value={collectModal.amount}
                  onChange={(e) => setCollectModal({ ...collectModal, amount: e.target.value })}
                  style={{
                    width: '100%',
                    padding: '12px 14px',
                    fontSize: 18,
                    fontWeight: 'bold',
                    borderRadius: 8,
                    border: '2px solid #3b82f6',
                    outline: 'none'
                  }}
                />
              </div>
              <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 20 }}>
                <button 
                  type="button" 
                  className="btn gray" 
                  onClick={() => setCollectModal({ ...collectModal, open: false })}
                  style={{ padding: '10px 18px', fontSize: 14 }}
                >
                  বাতিল
                </button>
                <button 
                  type="submit" 
                  className={`btn ${collectModal.direction === 'pay' ? 'blue' : 'green'}`}
                  style={{ padding: '10px 22px', fontSize: 14, fontWeight: 'bold' }}
                >
                  {collectModal.direction === 'pay' ? '✅ পরিশোধ নিশ্চিত করুন' : '✅ জমা নিশ্চিত করুন'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {selectedCustomer && (() => {
        const totalCustomerBaki = customerBakiRecords.reduce((sum, r) => sum + (Number(r.amount) || 0), 0);
        const bakiById = new Map(customerBakiRecords.map((r) => [String(r._id), r]));
        const linkedBakiIds = new Set();

        const timeline = [];
        for (const s of salesHistory) {
          if (s.bakiId) linkedBakiIds.add(String(s.bakiId));
          const liveBaki = s.bakiId ? bakiById.get(String(s.bakiId)) : null;
          timeline.push({
            key: `sale-${s._id}`,
            kind: 'sale',
            date: s.date || s.createdAt,
            title: 'পণ্য বিক্রি',
            items: s.items || [],
            total: Number(s.totalAmount) || 0,
            paid: Number(s.paidAmount) || 0,
            due: liveBaki ? Math.abs(Number(liveBaki.amount) || 0) : (Number(s.dueAmount) || 0),
            note: s.note || '',
            dueDate: s.dueDate || liveBaki?.dueDate || null,
            paymentMethod: s.paymentMethod || 'cash',
          });
        }
        for (const r of rechargeHistory) {
          if (r.bakiId) linkedBakiIds.add(String(r.bakiId));
          const liveBaki = r.bakiId ? bakiById.get(String(r.bakiId)) : null;
          const paidVal = typeof r.paidAmount === 'number' ? r.paidAmount : (r.isBaki ? 0 : Number(r.amount) || 0);
          timeline.push({
            key: `rech-${r._id}`,
            kind: 'recharge',
            date: r.date || r.createdAt,
            title: `রিচার্জ (${r.operator || ''})`,
            desc: `${r.phone || ''} • ${r.rechargeType === 'package' ? 'প্যাকেজ' : 'রেগুলার'}`,
            total: Number(r.amount) || 0,
            paid: paidVal,
            due: liveBaki ? Math.abs(Number(liveBaki.amount) || 0) : (Number(r.dueAmount) || 0),
            note: r.note || '',
            dueDate: liveBaki?.dueDate || null,
          });
        }
        for (const bk of bkashHistory) {
          if (bk.bakiId) linkedBakiIds.add(String(bk.bakiId));
          const liveBaki = bk.bakiId ? bakiById.get(String(bk.bakiId)) : null;
          const isPayable = bk.bakiType === 'payable';
          timeline.push({
            key: `bkash-${bk._id}`,
            kind: 'bkash',
            date: bk.date || bk.createdAt,
            title: isPayable ? 'বিকাশ (আমি দেনা)' : 'বিকাশ (পাওনা)',
            desc: bk.description || bk.accountNumber || '',
            total: Number(bk.amount) || 0,
            paid: Number(bk.cashAmount) || 0,
            due: liveBaki ? Math.abs(Number(liveBaki.amount) || 0) : (Number(bk.bakiAmount) || 0),
            isPayable,
            note: bk.accountNumber ? `সিম: ${bk.accountNumber}` : '',
            dueDate: bk.dueDate || liveBaki?.dueDate || null,
          });
        }
        for (const b of customerBakiRecords) {
          if (linkedBakiIds.has(String(b._id))) continue;
          const amt = Number(b.amount) || 0;
          timeline.push({
            key: `baki-${b._id}`,
            kind: 'manual',
            date: b.date || b.createdAt,
            title: amt < 0 ? 'ম্যানুয়াল দেনা' : 'ম্যানুয়াল বাকি',
            desc: b.note || 'বাকি এন্ট্রি',
            total: Math.abs(amt),
            due: Math.abs(amt),
            isPayable: amt < 0,
            dueDate: b.dueDate || null,
            bakiId: b._id,
          });
        }
        timeline.sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));

        return (
        <div className="modal-backdrop" onClick={() => setSelectedCustomer(null)}>
          <div className="modal-container" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header" style={{ flexWrap: 'wrap', gap: 10 }}>
              <div>
                <h3 style={{ margin: 0 }}>👤 {selectedCustomer.name} — সম্পূর্ণ বিবরণ</h3>
                <span className="muted" style={{ fontSize: 13 }}>
                  মোবাইল: {selectedCustomer.phone || 'নাই'}
                  {totalCustomerBaki !== 0 && (
                    <>
                      {' • '}
                      <b className={totalCustomerBaki > 0 ? 'amber' : 'red'}>
                        {totalCustomerBaki > 0
                          ? `মোট পাওনা: ${taka(totalCustomerBaki)}`
                          : `মোট দেনা: −${taka(-totalCustomerBaki)}`}
                      </b>
                    </>
                  )}
                </span>
              </div>
              <button 
                className="btn sm red" 
                onClick={() => setSelectedCustomer(null)}
                style={{ padding: '4px 8px', borderRadius: '50%' }}
              >
                ✕
              </button>
            </div>

            <div style={{ background: '#f8fafc', borderBottom: '1px solid var(--border)', display: 'flex', gap: 8, padding: '0 16px', overflowX: 'auto' }}>
              <button 
                className={`tab-btn ${activeTab === 'all' ? 'active' : ''}`}
                style={{ whiteSpace: 'nowrap' }}
                onClick={() => setActiveTab('all')}
              >
                📋 সব বিবরণ ({timeline.length})
              </button>
              <button 
                className={`tab-btn ${activeTab === 'purchases' ? 'active' : ''}`}
                style={{ whiteSpace: 'nowrap' }}
                onClick={() => setActiveTab('purchases')}
              >
                🛒 পণ্য ক্রয় ({salesHistory.length})
              </button>
              <button 
                className={`tab-btn ${activeTab === 'baki' ? 'active' : ''}`}
                style={{ whiteSpace: 'nowrap' }}
                onClick={() => setActiveTab('baki')}
              >
                🧾 বাকি খতিয়ান ({customerBakiRecords.length})
              </button>
              <button 
                className={`tab-btn ${activeTab === 'edit' ? 'active' : ''}`}
                style={{ whiteSpace: 'nowrap' }}
                onClick={() => setActiveTab('edit')}
              >
                ✏️ এডিট
              </button>
            </div>

            <div className="modal-body">
              {loadingDetails ? (
                <div style={{ textAlign: 'center', padding: 24 }} className="muted">তথ্য লোড হচ্ছে...</div>
              ) : (
                <>
                  {/* TAB 0: UNIFIED CHRONOLOGICAL DETAILS (কবে, কী কী, কত টাকার নিলো) */}
                  {activeTab === 'all' && (
                    <div style={{ display: 'grid', gap: 10 }}>
                      <div className="flex between align-center" style={{ flexWrap: 'wrap', gap: 8 }}>
                        <h4 style={{ margin: 0 }}>কবে, কী কী এবং কত টাকার নিলো</h4>
                        <span className="muted" style={{ fontSize: 12 }}>
                          মোট {timeline.length} টি লেনদেন (নতুন থেকে পুরাতন)
                        </span>
                      </div>

                      {timeline.length === 0 ? (
                        <div className="empty">কোনো লেনদেনের বিবরণ পাওয়া যায়নি</div>
                      ) : (
                        timeline.map((row) => {
                          const dObj = new Date(row.date || Date.now());
                          const badgeMap = {
                            sale: { text: '🛒 পণ্য বিক্রি', cls: 'blue', bg: '#eff6ff', border: '#bfdbfe' },
                            recharge: { text: '📱 রিচার্জ', cls: 'green', bg: '#f0fdf4', border: '#bbf7d0' },
                            bkash: { text: '💸 বিকাশ', cls: 'pink', bg: '#fdf2f8', border: '#fbcfe8' },
                            manual: {
                              text: row.isPayable ? '📤 ম্যানুয়াল দেনা' : '🧾 ম্যানুয়াল বাকি',
                              cls: row.isPayable ? 'red' : 'amber',
                              bg: row.isPayable ? '#fef2f2' : '#fffbeb',
                              border: row.isPayable ? '#fecaca' : '#fde68a',
                            },
                          };
                          const style = badgeMap[row.kind] || badgeMap.manual;

                          return (
                            <div
                              key={row.key}
                              style={{
                                border: `1px solid ${style.border}`,
                                background: style.bg,
                                borderRadius: 10,
                                padding: '12px 14px',
                              }}
                            >
                              <div className="flex between" style={{ flexWrap: 'wrap', gap: 8, marginBottom: 6 }}>
                                <div className="flex align-center" style={{ gap: 8, flexWrap: 'wrap' }}>
                                  <span className={`badge ${style.cls}`} style={{ fontSize: 11 }}>
                                    {style.text}
                                  </span>
                                  <b style={{ fontSize: 13.5, color: '#0f172a' }}>
                                    {dObj.toLocaleDateString('bn-BD')}
                                  </b>
                                  <span className="muted" style={{ fontSize: 11.5 }}>
                                    {dObj.toLocaleTimeString('bn-BD', { hour: '2-digit', minute: '2-digit', hour12: true })}
                                  </span>
                                </div>
                                <div style={{ fontSize: 15, fontWeight: 800, color: '#0f172a' }}>
                                  {row.isPayable ? '−' : ''}{taka(row.total)}
                                </div>
                              </div>

                              {/* Itemized details */}
                              {row.kind === 'sale' && (
                                <div style={{ fontSize: 13, lineHeight: 1.65 }}>
                                  <ul style={{ margin: '4px 0 6px', paddingLeft: 18 }}>
                                    {row.items.map((it, idx) => (
                                      <li key={idx}>
                                        <b>{it.name}</b> — {it.qty} × {taka(it.price)} = <b>{taka(it.total || (it.qty * it.price))}</b>
                                      </li>
                                    ))}
                                  </ul>
                                  <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', fontSize: 12.5 }}>
                                    <span>মোট বিল: <b>{taka(row.total)}</b></span>
                                    <span style={{ color: '#15803d' }}>জমা: <b>{taka(row.paid)}</b></span>
                                    <span style={{ color: row.due > 0 ? '#dc2626' : '#15803d' }}>
                                      {row.due > 0 ? `বাকি: ${taka(row.due)}` : '✓ পরিশোধিত'}
                                    </span>
                                  </div>
                                </div>
                              )}

                              {row.kind === 'recharge' && (
                                <div style={{ fontSize: 13, lineHeight: 1.6 }}>
                                  <div><b>{row.title}</b> — {row.desc}</div>
                                  <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', fontSize: 12.5, marginTop: 3 }}>
                                    <span>মোট: <b>{taka(row.total)}</b></span>
                                    <span style={{ color: '#15803d' }}>জমা: <b>{taka(row.paid)}</b></span>
                                    <span style={{ color: row.due > 0 ? '#dc2626' : '#15803d' }}>
                                      {row.due > 0 ? `বাকি: ${taka(row.due)}` : '✓ পরিশোধিত'}
                                    </span>
                                  </div>
                                </div>
                              )}

                              {row.kind === 'bkash' && (
                                <div style={{ fontSize: 13, lineHeight: 1.6 }}>
                                  <div><b>{row.title}:</b> {row.desc}</div>
                                  <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', fontSize: 12.5, marginTop: 3 }}>
                                    <span>মোট: <b>{taka(row.total)}</b></span>
                                    <span>নগদ: <b>{taka(row.paid)}</b></span>
                                    {row.due > 0 && (
                                      <span style={{ color: row.isPayable ? '#c2410c' : '#dc2626' }}>
                                        {row.isPayable ? `আমার দেনা: ${taka(row.due)}` : `বাকি পাওনা: ${taka(row.due)}`}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              )}

                              {row.kind === 'manual' && (
                                <div style={{ fontSize: 13, lineHeight: 1.6 }}>
                                  <div>{row.desc}</div>
                                </div>
                              )}

                              {(row.note || row.dueDate) && (
                                <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', fontSize: 11.5, color: '#64748b', marginTop: 5 }}>
                                  {row.note && <span>নোট: {row.note}</span>}
                                  {row.dueDate && (
                                    <span style={{ color: '#b91c1c', fontWeight: 600 }}>
                                      📅 পরিশোধের তারিখ: {formatBnDate(row.dueDate)}
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>
                  )}

                  {/* TAB 1: PURCHASES */}
                  {activeTab === 'purchases' && (
                    <div>
                      <h4 style={{ marginBottom: 12 }}>পণ্য ক্রয়ের তালিকা (নগদ ও বাকি)</h4>
                      <div className="table-wrap">
                        <table style={{ fontSize: 13.5 }}>
                          <thead>
                            <tr>
                              <th>তারিখ ও সময়</th>
                              <th>পণ্যসমূহ</th>
                              <th>পেমেন্ট মেথড</th>
                              <th style={{ textAlign: 'right' }}>মোট টাকা</th>
                              <th style={{ textAlign: 'right' }}>পরিশোধ</th>
                              <th style={{ textAlign: 'right' }}>বাকি</th>
                            </tr>
                          </thead>
                          <tbody>
                            {salesHistory.map((s) => (
                              <tr key={s._id}>
                                <td>
                                  <div><b>{new Date(s.date || s.createdAt).toLocaleDateString('bn-BD')}</b></div>
                                  <div className="muted" style={{ fontSize: 11 }}>
                                    {new Date(s.date || s.createdAt).toLocaleTimeString('bn-BD', { hour: '2-digit', minute: '2-digit', hour12: true })}
                                  </div>
                                </td>
                                <td>
                                  <ul style={{ margin: 0, paddingLeft: 16 }}>
                                    {(s.items || []).map((it, idx) => (
                                      <li key={idx}>
                                        {it.name} ({it.qty} {it.unit || 'পিস'} × {taka(it.price)})
                                      </li>
                                    ))}
                                  </ul>
                                </td>
                                <td>
                                  <span className={`badge ${s.paymentMethod === 'bkash' ? 'blue' : s.paymentMethod === 'both' ? 'amber' : 'gray'}`}>
                                    {s.paymentMethod === 'bkash' ? 'bKash' : s.paymentMethod === 'both' ? 'নগদ+bKash' : 'নগদ'}
                                  </span>
                                </td>
                                <td style={{ textAlign: 'right' }}><b>{taka(s.totalAmount)}</b></td>
                                <td style={{ textAlign: 'right' }}>{taka(s.paidAmount)}</td>
                                <td style={{ textAlign: 'right', color: s.dueAmount > 0 ? 'var(--red)' : 'var(--green)' }}>
                                  {s.dueAmount > 0 ? taka(s.dueAmount) : 'পরিশোধিত'}
                                </td>
                              </tr>
                            ))}
                            {salesHistory.length === 0 && (
                              <tr>
                                <td colSpan={6} className="empty">কোনো কেনাকাটার রেকর্ড নেই</td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {/* TAB 2: BAKI/CREDIT (clean individual rows instead of one giant cell) */}
                  {activeTab === 'baki' && (
                    <div className="grid cols-2" style={{ gap: 20 }}>
                      <div>
                        <div className="flex between align-center" style={{ flexWrap: 'wrap', gap: 6 }}>
                          <h4 style={{ margin: 0 }}>🧾 বাকি খতিয়ান ({customerBakiRecords.length}টি)</h4>
                          <b className={totalCustomerBaki > 0 ? 'amber' : 'red'}>
                            মোট: {totalCustomerBaki >= 0 ? taka(totalCustomerBaki) : '−' + taka(-totalCustomerBaki)}
                          </b>
                        </div>
                        <div className="table-wrap mt8">
                          <table style={{ fontSize: 13 }}>
                            <thead>
                              <tr>
                                <th>তারিখ ও সময়</th>
                                <th>টাকা</th>
                                <th>বিবরণ / নোট</th>
                                <th>অ্যাকশন</th>
                              </tr>
                            </thead>
                            <tbody>
                              {customerBakiRecords.map((rec, idx) => {
                                const dObj = new Date(rec.date || rec.createdAt || Date.now());
                                const recAmt = Number(rec.amount) || 0;
                                return (
                                  <tr key={rec._id || idx}>
                                    <td style={{ whiteSpace: 'nowrap' }}>
                                      <div><b>{dObj.toLocaleDateString('bn-BD')}</b></div>
                                      <div className="muted" style={{ fontSize: 11 }}>
                                        {dObj.toLocaleTimeString('bn-BD', { hour: '2-digit', minute: '2-digit', hour12: true })}
                                      </div>
                                    </td>
                                    <td className={recAmt > 0 ? 'amber' : 'red'} style={{ whiteSpace: 'nowrap' }}>
                                      <b>{recAmt > 0 ? taka(recAmt) : '−' + taka(-recAmt)}</b>
                                    </td>
                                    <td className="muted" style={{ wordBreak: 'break-word' }}>
                                      <div>{rec.note || 'বাকি'}</div>
                                      {rec.dueDate && (
                                        <div style={{ fontSize: 11, color: '#b91c1c', fontWeight: 600 }}>
                                          📅 {formatBnDate(rec.dueDate)}
                                        </div>
                                      )}
                                    </td>
                                    <td style={{ whiteSpace: 'nowrap' }}>
                                      {recAmt > 0 && (
                                        <button
                                          className="btn sm green"
                                          onClick={() => openCollectModal(selectedCustomer.name, rec._id, true, 'collect')}
                                        >
                                          জমা
                                        </button>
                                      )}
                                      {recAmt < 0 && (
                                        <button
                                          className="btn sm blue"
                                          onClick={() => openCollectModal(selectedCustomer.name, rec._id, true, 'pay')}
                                        >
                                          পরিশোধ
                                        </button>
                                      )}
                                    </td>
                                  </tr>
                                );
                              })}
                              {customerBakiRecords.length === 0 && (
                                <tr>
                                  <td colSpan={4} className="empty">কোনো বাকি পাওয়া যায়নি</td>
                                </tr>
                              )}
                            </tbody>
                          </table>
                        </div>
                      </div>

                      <div style={{ background: '#f8fafc', padding: 16, borderRadius: 10, border: '1px solid var(--border)' }}>
                        <h4>➕ এখান থেকে নতুন বাকি দিন</h4>
                        <form className="form-grid mt8" onSubmit={handleAddBakiInModal}>
                          <div>
                            <label style={{ fontSize: 12 }}>টাকার পরিমাণ (+ পাওনা, − দেনা)</label>
                            <input 
                              type="number" 
                              value={newBakiForm.amount} 
                              onChange={(e) => setNewBakiForm({ ...newBakiForm, amount: e.target.value })} 
                              required 
                            />
                          </div>
                          <div>
                            <label style={{ fontSize: 12 }}>নোট</label>
                            <input 
                              value={newBakiForm.note} 
                              onChange={(e) => setNewBakiForm({ ...newBakiForm, note: e.target.value })} 
                              placeholder="বাকি লেনদেনের বিবরণ"
                            />
                          </div>
                          <button className="btn green" style={{ width: '100%', marginTop: 8 }} disabled={savingBaki}>
                            {savingBaki ? 'যোগ হচ্ছে...' : 'বাকি যোগ করুন'}
                          </button>
                        </form>
                        {bakiMsg && <div className={`msg ${bakiMsg.type}`} style={{ marginTop: 10 }}>{bakiMsg.text}</div>}
                      </div>
                    </div>
                  )}

                  {/* TAB 3: EDIT PROFILE */}
                  {activeTab === 'edit' && (
                    <div style={{ maxWidth: 500, margin: '0 auto' }}>
                      <h4>✏️ গ্রাহকের তথ্য পরিবর্তন করুন</h4>
                      <form className="form-grid mt8" onSubmit={handleUpdateProfile}>
                        <div>
                          <label>গ্রাহকের নাম</label>
                          <input 
                            value={editForm.name} 
                            onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} 
                            required 
                          />
                        </div>
                        <div>
                          <label>মোবাইল নম্বর</label>
                          <input 
                            value={editForm.phone} 
                            onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })} 
                          />
                        </div>
                        <button className="btn" style={{ width: '100%', marginTop: 12 }} disabled={savingProfile}>
                          {savingProfile ? 'সংরক্ষণ হচ্ছে...' : 'আপডেট করুন'}
                        </button>
                      </form>
                      {editMsg && <div className={`msg ${editMsg.type}`} style={{ marginTop: 12 }}>{editMsg.text}</div>}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
        );
      })()}

      {/* Embedded CSS for Modern Backdrop & Tabs */}
      <style jsx global>{`
        .modal-backdrop {
          position: fixed;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background: rgba(15, 23, 42, 0.6);
          backdrop-filter: blur(4px);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 1000;
          padding: 16px;
        }
        .modal-container {
          background: #ffffff;
          border-radius: 16px;
          width: 100%;
          max-width: 800px;
          max-height: 90vh;
          overflow-y: auto;
          box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04);
          border: 1px solid var(--border);
        }
        .modal-header {
          padding: 20px 24px;
          border-bottom: 1px solid var(--border);
          display: flex;
          justify-content: space-between;
          align-items: center;
        }
        .modal-body {
          padding: 24px;
        }
        .tab-btn {
          padding: 14px 16px;
          border-bottom: 2px solid transparent;
          background: transparent;
          border-top: none;
          border-left: none;
          border-right: none;
          font-size: 14px;
          font-weight: 600;
          cursor: pointer;
          color: var(--muted);
          transition: all 0.2s;
        }
        .tab-btn:hover {
          color: var(--primary);
        }
        .tab-btn.active {
          border-bottom-color: var(--primary);
          color: var(--primary);
        }
      `}</style>
    </div>
  );
}
