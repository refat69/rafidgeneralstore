'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import { taka } from '@/lib/money';
import {
  buildSaleReceiptMessage,
  formatBnDate,
  getSmsUrl,
} from '@/lib/messaging';
import {
  buildSaleReceiptHtml,
  downloadBlob,
  getSaleReceiptFileBase,
  getSaleReceiptNo,
  printHtmlAsPDF,
  renderSaleReceiptPng,
  shareOrDownloadImage,
} from '@/lib/receiptExport';

export default function SaleReceiptModal({ sale, shopName = 'রাফিদ জেনারেল স্টোর', onClose }) {
  const [busyAction, setBusyAction] = useState(null); // null | 'share' | 'download'

  if (!sale) return null;

  const receiptNo = getSaleReceiptNo(sale);
  const saleDateObj = new Date(sale.date || Date.now());
  const due = Number(sale.dueAmount) || 0;
  const discount = Number(sale.discount) || 0;
  const subtotal = (Number(sale.totalAmount) || 0) + discount;
  const messageText = buildSaleReceiptMessage(sale, shopName);

  function handlePrintPDF() {
    const html = buildSaleReceiptHtml(sale, shopName);
    const res = printHtmlAsPDF(html, getSaleReceiptFileBase(sale));
    if (res.method === 'failed') {
      toast.error('প্রিন্ট ডায়ালগ খোলা যায়নি। ব্রাউজারে popup অনুমতি দিন।');
    } else {
      toast.success('📄 প্রিন্ট ডায়ালগ খুলছে — Destination থেকে "Save as PDF" দিন');
    }
  }

  async function handleShareImage() {
    if (busyAction) return;
    setBusyAction('share');
    try {
      const img = await renderSaleReceiptPng(sale, shopName);
      const result = await shareOrDownloadImage(img, `${shopName} - রশিদ #${receiptNo}`);
      if (result === 'shared') {
        toast.success('🖼️ রশিদের ছবি শেয়ার করা হয়েছে!');
      } else if (result === 'downloaded') {
        toast.success('📥 ছবি (PNG) ডাউনলোড হয়েছে! WhatsApp/imo-তে ছবিটি অ্যাটাচ করে পাঠান।', { duration: 4500 });
      }
    } catch {
      toast.error('রশিদের ছবি তৈরি করা যায়নি');
    } finally {
      setBusyAction(null);
    }
  }

  async function handleDownloadImage() {
    if (busyAction) return;
    setBusyAction('download');
    try {
      const img = await renderSaleReceiptPng(sale, shopName);
      downloadBlob(img.blob, img.fileName);
      toast.success('📥 রশিদের ছবি (PNG) ডাউনলোড হয়েছে!');
    } catch {
      toast.error('ছবি ডাউনলোড করা যায়নি');
    } finally {
      setBusyAction(null);
    }
  }

  function handleSMS() {
    window.location.href = getSmsUrl(sale.customerPhone, messageText);
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(messageText);
      toast.success('📋 রশিদের টেক্সট কপি হয়েছে!');
    } catch {
      toast.error('কপি করা যায়নি');
    }
  }

  return (
    <div
      className="modal-overlay"
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(15, 23, 42, 0.65)',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        zIndex: 9999,
        padding: 12,
        overflowY: 'auto',
      }}
      onClick={onClose}
    >
      <div
        className="printable-area"
        style={{
          width: '100%',
          maxWidth: 520,
          background: '#fff',
          borderRadius: 14,
          padding: 20,
          maxHeight: '94dvh',
          overflowY: 'auto',
          boxShadow: '0 24px 48px rgba(0,0,0,0.28)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Controls (hidden on print/PDF) */}
        <div className="flex between no-print" style={{ alignItems: 'center', marginBottom: 12 }}>
          <h3 style={{ margin: 0, fontSize: 17 }}>🧾 বিক্রির রশিদ / PDF</h3>
          <button type="button" className="btn sm gray" onClick={onClose} style={{ borderRadius: '50%', padding: '4px 10px' }}>
            ✕
          </button>
        </div>

        {/* Printable Receipt Body */}
        <div
          id="sale-receipt-paper"
          style={{
            border: '1.5px solid #cbd5e1',
            borderRadius: 10,
            padding: '18px 16px',
            background: '#fff',
            color: '#0f172a',
          }}
        >
          {/* Shop Header */}
          <div style={{ textAlign: 'center', borderBottom: '2px solid #0f172a', paddingBottom: 10, marginBottom: 12 }}>
            <h2 style={{ margin: 0, fontSize: 22, fontWeight: 800 }}>🏪 {shopName}</h2>
            <div style={{ fontSize: 12.5, color: '#475569', marginTop: 2 }}>ক্যাশ মেমো / বিক্রয় রশিদ</div>
            <div style={{ fontSize: 11.5, color: '#64748b', marginTop: 4 }}>
              রশিদ নং: <b>#{receiptNo}</b> &nbsp;•&nbsp;{' '}
              {saleDateObj.toLocaleDateString('bn-BD')} {saleDateObj.toLocaleTimeString('bn-BD', { hour: '2-digit', minute: '2-digit' })}
            </div>
          </div>

          {/* Customer Info */}
          <div
            style={{
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: 8,
              padding: '10px 12px',
              marginBottom: 12,
              fontSize: 13,
              lineHeight: 1.7,
            }}
          >
            <div className="flex between" style={{ flexWrap: 'wrap', gap: 6 }}>
              <span><b>গ্রাহক:</b> {sale.customerName || 'ক্যাশ ক্রেতা'}</span>
              {sale.customerPhone && <span><b>ফোন:</b> {sale.customerPhone}</span>}
            </div>
            <div className="flex between" style={{ flexWrap: 'wrap', gap: 6 }}>
              <span>
                <b>পেমেন্ট:</b>{' '}
                {sale.paymentMethod === 'bkash'
                  ? 'bKash'
                  : sale.paymentMethod === 'both'
                  ? 'নগদ + bKash'
                  : 'নগদ (Cash)'}
              </span>
              {due > 0 && sale.dueDate && (
                <span style={{ color: '#b91c1c', fontWeight: 'bold' }}>
                  📅 পরিশোধের তারিখ: {formatBnDate(sale.dueDate)}
                </span>
              )}
            </div>
            {sale.note && <div><b>নোট:</b> {sale.note}</div>}
          </div>

          {/* Itemized Table */}
          <div className="table-wrap" style={{ marginBottom: 12 }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ background: '#f1f5f9' }}>
                  <th style={{ padding: '7px 8px', borderBottom: '1.5px solid #cbd5e1' }}>পণ্য</th>
                  <th style={{ padding: '7px 8px', borderBottom: '1.5px solid #cbd5e1', textAlign: 'center' }}>পরিমাণ</th>
                  <th style={{ padding: '7px 8px', borderBottom: '1.5px solid #cbd5e1', textAlign: 'right' }}>দর</th>
                  <th style={{ padding: '7px 8px', borderBottom: '1.5px solid #cbd5e1', textAlign: 'right' }}>মোট</th>
                </tr>
              </thead>
              <tbody>
                {(sale.items || []).map((it, idx) => (
                  <tr key={idx}>
                    <td style={{ padding: '7px 8px', borderBottom: '1px solid #e2e8f0', whiteSpace: 'normal' }}>{it.name}</td>
                    <td style={{ padding: '7px 8px', borderBottom: '1px solid #e2e8f0', textAlign: 'center' }}><b>{it.qty}</b></td>
                    <td style={{ padding: '7px 8px', borderBottom: '1px solid #e2e8f0', textAlign: 'right' }}>{taka(it.price)}</td>
                    <td style={{ padding: '7px 8px', borderBottom: '1px solid #e2e8f0', textAlign: 'right' }}><b>{taka(it.total)}</b></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Totals */}
          <div style={{ borderTop: '2px dashed #cbd5e1', paddingTop: 10, fontSize: 13.5, display: 'flex', flexDirection: 'column', gap: 5 }}>
            <div className="flex between">
              <span>সাবটোটাল:</span>
              <span>{taka(subtotal)}</span>
            </div>
            {discount > 0 && (
              <div className="flex between" style={{ color: '#059669' }}>
                <span>ডিসকাউন্ট:</span>
                <span>−{taka(discount)}</span>
              </div>
            )}
            <div className="flex between" style={{ fontSize: 16, fontWeight: 800, borderTop: '1px solid #0f172a', paddingTop: 6, marginTop: 2 }}>
              <span>সর্বমোট বিল:</span>
              <span>{taka(sale.totalAmount)}</span>
            </div>
            <div className="flex between" style={{ color: '#15803d', fontWeight: 700 }}>
              <span>জমা / পরিশোধিত:</span>
              <span>{taka(sale.paidAmount)}</span>
            </div>
            {due > 0 ? (
              <div className="flex between" style={{ color: '#dc2626', fontWeight: 800, fontSize: 15 }}>
                <span>বাকি (Due):</span>
                <span>{taka(due)}</span>
              </div>
            ) : (
              <div style={{ textAlign: 'center', marginTop: 6, fontSize: 12.5, fontWeight: 700, color: '#15803d', background: '#dcfce7', padding: '4px 10px', borderRadius: 6 }}>
                ✓ সম্পূর্ণ পরিশোধিত
              </div>
            )}
          </div>

          <div style={{ textAlign: 'center', marginTop: 14, paddingTop: 10, borderTop: '1px dashed #cbd5e1', fontSize: 11.5, color: '#64748b' }}>
            আমাদের সাথে কেনাকাটার জন্য ধন্যবাদ! আবার আসবেন।
          </div>
        </div>

        {/* Action Buttons (hidden on print/PDF) */}
        <div className="no-print" style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <button
            type="button"
            className="btn blue"
            style={{ width: '100%', fontWeight: 'bold' }}
            onClick={handlePrintPDF}
          >
            📄 PDF ডাউনলোড / প্রিন্ট করুন (Windows Print)
          </button>

          <button
            type="button"
            className="btn"
            style={{ width: '100%', background: '#25D366', color: '#fff', fontWeight: 'bold' }}
            onClick={handleShareImage}
            disabled={busyAction !== null}
          >
            {busyAction === 'share'
              ? '⏳ ছবি তৈরি হচ্ছে...'
              : '🖼️ ছবি (Image) শেয়ার করুন — WhatsApp / imo'}
          </button>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
            <button
              type="button"
              className="btn sm"
              style={{ background: '#0f172a', color: '#fff', fontWeight: 'bold' }}
              onClick={handleDownloadImage}
              disabled={busyAction !== null}
            >
              {busyAction === 'download' ? '⏳...' : '📥 ছবি (PNG)'}
            </button>
            <button
              type="button"
              className="btn sm"
              style={{ background: '#0ea5e9', color: '#fff', fontWeight: 'bold' }}
              onClick={handleSMS}
            >
              💬 SMS
            </button>
            <button type="button" className="btn sm gray" onClick={handleCopy}>
              📋 টেক্সট কপি
            </button>
          </div>

          <div style={{ fontSize: 11, color: '#64748b', textAlign: 'center', lineHeight: 1.5 }}>
            <b>PDF:</b> প্রিন্ট ডায়ালগে <b>Destination → Save as PDF</b> দিন।<br />
            <b>ছবি শেয়ার:</b> মোবাইলে সরাসরি WhatsApp/imo-তে <b>ছবি</b> যাবে; কম্পিউটারে PNG ডাউনলোড হবে, তারপর অ্যাটাচ করে পাঠান।
          </div>
        </div>
      </div>
    </div>
  );
}
