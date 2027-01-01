import { formatBnDate } from '@/lib/messaging';

const FONT_STACK = "'Noto Sans Bengali', 'Nirmala UI', 'Vrinda', 'Segoe UI', Arial, sans-serif";

function money(n) {
  const num = Number(n) || 0;
  return '৳ ' + num.toLocaleString('en-IN', {
    maximumFractionDigits: 2,
    minimumFractionDigits: num % 1 !== 0 ? 2 : 0,
  });
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function sanitizeFileName(name, fallback = 'receipt') {
  const cleaned = String(name || '')
    .trim()
    .replace(/[<>:"/\\|?*\x00-\x1f]+/g, '-')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return cleaned || fallback;
}

export function formatReceiptDateTime(dateVal) {
  const d = new Date(dateVal || Date.now());
  if (Number.isNaN(d.getTime())) return '';
  return `${d.toLocaleDateString('bn-BD')} ${d.toLocaleTimeString('bn-BD', {
    hour: '2-digit',
    minute: '2-digit',
  })}`;
}

export function getSaleReceiptNo(sale) {
  return sale?._id ? String(sale._id).slice(-6).toUpperCase() : String(Date.now()).slice(-6);
}

export function getSaleReceiptFileBase(sale) {
  const no = getSaleReceiptNo(sale);
  const cust = sanitizeFileName(sale?.customerName || 'customer', 'customer');
  return `Memo-${no}-${cust}`;
}

export function getB2BMemoFileBase(partner, periodLabel = 'today') {
  const pName = sanitizeFileName(partner?.name || 'partner', 'partner');
  const d = new Date();
  const datePart = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const periodPart = sanitizeFileName(periodLabel, 'today');
  return `B2B-Memo-${pName}-${periodPart}-${datePart}`;
}

function paymentLabel(method) {
  if (method === 'bkash') return 'bKash';
  if (method === 'both') return 'নগদ + bKash';
  return 'নগদ (Cash)';
}

/* ============================================================
   Standalone Print / Save-as-PDF HTML Builders
   ============================================================ */

function wrapPrintDocument(title, bodyHtml) {
  const safeTitle = escapeHtml(title || 'Receipt');
  return `<!DOCTYPE html>
<html lang="bn">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle}</title>
  <style>
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      background: #f1f5f9;
      color: #0f172a;
      font-family: ${FONT_STACK};
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .print-toolbar {
      position: sticky;
      top: 0;
      z-index: 10;
      background: #0f172a;
      color: #fff;
      padding: 10px 16px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
      font-size: 13px;
    }
    .print-toolbar .actions {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
    }
    .print-btn {
      border: none;
      border-radius: 7px;
      padding: 8px 14px;
      font-size: 13px;
      font-weight: 700;
      cursor: pointer;
      font-family: ${FONT_STACK};
    }
    .print-btn.primary { background: #2563eb; color: #fff; }
    .print-btn.close { background: #334155; color: #fff; }
    .sheet {
      width: 100%;
      max-width: 740px;
      margin: 20px auto;
      background: #ffffff;
      border: 1.5px solid #cbd5e1;
      border-radius: 10px;
      padding: 24px 26px;
      box-shadow: 0 10px 28px rgba(15, 23, 42, 0.08);
    }
    .header {
      text-align: center;
      border-bottom: 2.5px solid #0f172a;
      padding-bottom: 12px;
      margin-bottom: 16px;
    }
    .header h1 {
      margin: 0;
      font-size: 24px;
      font-weight: 800;
      color: #0f172a;
    }
    .header .subtitle {
      font-size: 13.5px;
      color: #475569;
      margin-top: 3px;
    }
    .header .meta {
      font-size: 12px;
      color: #64748b;
      margin-top: 5px;
    }
    .info-box {
      background: #f8fafc;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      padding: 11px 14px;
      margin-bottom: 16px;
      font-size: 13.5px;
      line-height: 1.75;
    }
    .row {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 12px;
      flex-wrap: wrap;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 16px;
      font-size: 13px;
    }
    th {
      background: #e2e8f0;
      color: #0f172a;
      font-weight: 700;
      text-align: left;
      padding: 8px 10px;
      border: 1px solid #cbd5e1;
    }
    td {
      padding: 8px 10px;
      border: 1px solid #cbd5e1;
      vertical-align: top;
      word-break: break-word;
    }
    .center { text-align: center; }
    .right { text-align: right; }
    .totals {
      border: 1.5px solid #0f172a;
      background: #f8fafc;
      border-radius: 8px;
      padding: 12px 16px;
      font-size: 14px;
      line-height: 2;
      margin-bottom: 16px;
    }
    .totals .line {
      display: flex;
      justify-content: space-between;
      gap: 10px;
      border-bottom: 1px dashed #cbd5e1;
    }
    .totals .line.solid {
      border-bottom: 1.5px solid #0f172a;
      font-weight: 800;
      font-size: 15.5px;
      padding-top: 2px;
    }
    .totals .line.grand {
      border-bottom: none;
      font-weight: 800;
      font-size: 17px;
      padding-top: 6px;
    }
    .status-paid {
      margin-top: 8px;
      text-align: center;
      background: #dcfce7;
      color: #15803d;
      border: 1px solid #86efac;
      border-radius: 6px;
      padding: 5px 10px;
      font-weight: 700;
      font-size: 13px;
    }
    .footer {
      margin-top: 28px;
      padding-top: 12px;
      border-top: 1px dashed #94a3b8;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 16px;
      font-size: 12px;
      color: #475569;
    }
    .sig-box {
      text-align: center;
      min-width: 150px;
    }
    .sig-line {
      border-top: 1px solid #0f172a;
      padding-top: 4px;
      font-weight: 700;
      color: #0f172a;
    }
    @page {
      size: A4;
      margin: 12mm;
    }
    @media print {
      html, body {
        background: #ffffff !important;
      }
      .print-toolbar {
        display: none !important;
      }
      .sheet {
        max-width: 100% !important;
        margin: 0 !important;
        border: 1px solid #94a3b8 !important;
        border-radius: 0 !important;
        box-shadow: none !important;
        padding: 16px 18px !important;
      }
      tr { page-break-inside: avoid; }
    }
  </style>
</head>
<body>
  <div class="print-toolbar">
    <span>📄 PDF সেভ করতে প্রিন্ট ডায়ালগে <b>Destination → Save as PDF</b> নির্বাচন করুন</span>
    <div class="actions">
      <button type="button" class="print-btn primary" onclick="window.print()">🖨️ প্রিন্ট / Save as PDF</button>
      <button type="button" class="print-btn close" onclick="window.close()">✕ বন্ধ</button>
    </div>
  </div>
  <div class="sheet">
    ${bodyHtml}
  </div>
</body>
</html>`;
}

export function buildSaleReceiptHtml(sale, shopName = 'রাফিদ জেনারেল স্টোর') {
  const receiptNo = getSaleReceiptNo(sale);
  const due = Number(sale?.dueAmount) || 0;
  const discount = Number(sale?.discount) || 0;
  const subtotal = (Number(sale?.totalAmount) || 0) + discount;
  const dateText = formatReceiptDateTime(sale?.date);

  const itemsRows = (sale?.items || [])
    .map(
      (it, idx) => `
      <tr>
        <td class="center">${idx + 1}</td>
        <td>${escapeHtml(it.name)}</td>
        <td class="center"><b>${escapeHtml(it.qty)}</b></td>
        <td class="right">${escapeHtml(money(it.price))}</td>
        <td class="right"><b>${escapeHtml(money(it.total))}</b></td>
      </tr>`
    )
    .join('');

  const dueDateHtml =
    due > 0 && sale?.dueDate
      ? `<span style="color:#b91c1c;font-weight:700;">📅 পরিশোধের তারিখ: ${escapeHtml(formatBnDate(sale.dueDate))}</span>`
      : '';

  const noteHtml = sale?.note
    ? `<div><b>নোট:</b> ${escapeHtml(sale.note)}</div>`
    : '';

  const body = `
    <div class="header">
      <h1>🏪 ${escapeHtml(shopName)}</h1>
      <div class="subtitle">ক্যাশ মেমো / বিক্রয় রশিদ</div>
      <div class="meta">রশিদ নং: <b>#${escapeHtml(receiptNo)}</b> &nbsp;•&nbsp; ${escapeHtml(dateText)}</div>
    </div>

    <div class="info-box">
      <div class="row">
        <span><b>গ্রাহক:</b> ${escapeHtml(sale?.customerName || 'ক্যাশ ক্রেতা')}</span>
        ${sale?.customerPhone ? `<span><b>ফোন:</b> ${escapeHtml(sale.customerPhone)}</span>` : ''}
      </div>
      <div class="row">
        <span><b>পেমেন্ট:</b> ${escapeHtml(paymentLabel(sale?.paymentMethod))}</span>
        ${dueDateHtml}
      </div>
      ${noteHtml}
    </div>

    <table>
      <thead>
        <tr>
          <th class="center" style="width:44px;">ক্র.</th>
          <th>পণ্যের বিবরণ</th>
          <th class="center" style="width:74px;">পরিমাণ</th>
          <th class="right" style="width:105px;">দর</th>
          <th class="right" style="width:115px;">মোট</th>
        </tr>
      </thead>
      <tbody>
        ${itemsRows || '<tr><td colspan="5" class="center">কোনো পণ্য নেই</td></tr>'}
      </tbody>
    </table>

    <div class="totals">
      <div class="line"><span>সাবটোটাল</span><span>${escapeHtml(money(subtotal))}</span></div>
      ${discount > 0 ? `<div class="line" style="color:#059669;"><span>ডিসকাউন্ট / ছাড়</span><span>−${escapeHtml(money(discount))}</span></div>` : ''}
      <div class="line solid"><span>সর্বমোট বিল</span><span>${escapeHtml(money(sale?.totalAmount))}</span></div>
      <div class="line" style="color:#15803d;font-weight:700;"><span>জমা / পরিশোধিত</span><span>${escapeHtml(money(sale?.paidAmount))}</span></div>
      ${
        due > 0
          ? `<div class="line grand" style="color:#dc2626;"><span>বাকি (Due)</span><span>${escapeHtml(money(due))}</span></div>`
          : `<div class="status-paid">✓ সম্পূর্ণ পরিশোধিত</div>`
      }
    </div>

    <div class="footer">
      <div>আমাদের সাথে কেনাকাটার জন্য ধন্যবাদ! আবার আসবেন।</div>
      <div class="sig-box">
        <div class="sig-line">বিক্রেতার স্বাক্ষর</div>
        <div style="font-size:11px;color:#64748b;">${escapeHtml(shopName)}</div>
      </div>
    </div>
  `;

  return wrapPrintDocument(getSaleReceiptFileBase(sale), body);
}

export function buildB2BMemoHtml({
  shopName = 'আমার দোকান',
  partner,
  periodLabel = 'আজকের দিন',
  memoPrevDue = 0,
  memoSent = 0,
  memoExpense = 0,
  memoReceived = 0,
  memoNetDue = 0,
  memoTxns = [],
}) {
  const memoNo = `B2B-${String(Date.now()).slice(-6)}`;
  const dateText = formatReceiptDateTime(new Date());
  const totalClaim = (Number(memoPrevDue) || 0) + (Number(memoSent) || 0) + (Number(memoExpense) || 0);

  const txRows = (memoTxns || [])
    .map((t, idx) => {
      const isSent = t.type === 'sent';
      const isExpense = t.type === 'expense';
      const typeText = isSent ? 'বিকাশ পাঠানো' : isExpense ? 'দৈনিক খরচ' : 'ব্যাংক জমা';
      const desc = isSent
        ? t.targetBkashNumber || 'বিকাশ'
        : isExpense
        ? t.note || 'খরচ'
        : t.bankName || 'ব্যাংক';
      const color = isSent ? '#be185d' : isExpense ? '#b45309' : '#15803d';
      const sign = isSent || isExpense ? '+' : '−';
      return `
      <tr>
        <td class="center">${idx + 1}</td>
        <td>${escapeHtml(typeText)}</td>
        <td>${escapeHtml(desc)}</td>
        <td class="right" style="font-weight:700;color:${color};">${sign}${escapeHtml(money(t.amount))}</td>
        <td class="right" style="font-weight:700;">${escapeHtml(money(t.balanceAfter || 0))}</td>
      </tr>`;
    })
    .join('');

  const netLabel = memoNetDue >= 0 ? 'অবশিষ্ট নিট পাওনা' : 'পার্টনারের অতিরিক্ত জমা';
  const netColor = memoNetDue >= 0 ? '#15803d' : '#dc2626';

  const body = `
    <div class="header">
      <h1>🏪 ${escapeHtml(shopName)}</h1>
      <div class="subtitle">বিকাশ পার্টনার দৈনিক হিসাব মেমো ও বিবরণী</div>
      <div class="meta">তারিখ: ${escapeHtml(dateText)} &nbsp;•&nbsp; মেমো নং: <b>#${escapeHtml(memoNo)}</b></div>
    </div>

    <div class="info-box">
      <div class="row">
        <span><b>পার্টনার:</b> ${escapeHtml(partner?.name || '—')}</span>
        <span><b>মোবাইল:</b> ${escapeHtml(partner?.phone || '—')}</span>
        <span><b>সময়কাল:</b> ${escapeHtml(periodLabel)}</span>
      </div>
    </div>

    <div class="totals">
      <div class="line"><span>🔹 আগের বকেয়া পাওনা</span><b style="color:#1d4ed8;">${escapeHtml(money(memoPrevDue))}</b></div>
      <div class="line"><span>➕ বিকাশ পাঠানো</span><b style="color:#be185d;">+${escapeHtml(money(memoSent))}</b></div>
      ${memoExpense > 0 ? `<div class="line"><span>➕ খরচ বাবদ পাওনা</span><b style="color:#b45309;">+${escapeHtml(money(memoExpense))}</b></div>` : ''}
      <div class="line solid"><span>📊 মোট পাওনা দাবি</span><span>${escapeHtml(money(totalClaim))}</span></div>
      <div class="line" style="color:#15803d;font-weight:700;border-bottom:1.5px solid #0f172a;"><span>➖ ব্যাংকে পেমেন্ট পেয়েছি</span><span>−${escapeHtml(money(memoReceived))}</span></div>
      <div class="line grand" style="color:${netColor};"><span>💰 ${escapeHtml(netLabel)}</span><span>${escapeHtml(money(Math.abs(memoNetDue)))}</span></div>
    </div>

    ${
      memoTxns.length > 0
        ? `<table>
      <thead>
        <tr>
          <th class="center" style="width:44px;">ক্র.</th>
          <th style="width:125px;">লেনদেনের ধরণ</th>
          <th>বিবরণ</th>
          <th class="right" style="width:120px;">টাকা (৳)</th>
          <th class="right" style="width:130px;">অবশিষ্ট ব্যালেন্স</th>
        </tr>
      </thead>
      <tbody>${txRows}</tbody>
    </table>`
        : ''
    }

    <div class="footer">
      <div>* অনুগ্রহ করে হিসাবটি মিলিয়ে নিবেন। কোনো সমস্যা থাকলে জানাবেন। ধন্যবাদ!</div>
      <div class="sig-box">
        <div class="sig-line">প্রোপাইটর স্বাক্ষর</div>
        <div style="font-size:11px;color:#64748b;">${escapeHtml(shopName)}</div>
      </div>
    </div>
  `;

  return wrapPrintDocument(getB2BMemoFileBase(partner, periodLabel), body);
}

/**
 * Reliable Windows / Mobile Print -> "Save as PDF" dialog.
 * Opens a clean standalone print window (just like pressing Ctrl+P on a receipt page).
 * Falls back to a properly sized offscreen iframe if popups are blocked.
 */
export function printHtmlAsPDF(html, title = 'receipt') {
  const safeTitle = sanitizeFileName(title, 'receipt');

  // 1) Try standalone popup window first (best PDF filename & Windows Print dialog UX)
  try {
    const popup = window.open('', '_blank', 'width=860,height=920,scrollbars=yes,resizable=yes');
    if (popup && popup.document) {
      popup.document.open();
      popup.document.write(html);
      popup.document.close();

      let printed = false;
      const triggerPrint = () => {
        if (printed) return;
        printed = true;
        try {
          popup.focus();
          popup.print();
        } catch {
          // User can still click the toolbar print button inside the popup
        }
      };

      const startWhenReady = () => {
        try {
          const fonts = popup.document.fonts;
          if (fonts && fonts.ready) {
            fonts.ready.then(() => setTimeout(triggerPrint, 180));
            return;
          }
        } catch {
          // ignore
        }
        setTimeout(triggerPrint, 280);
      };

      if (popup.document.readyState === 'complete') {
        startWhenReady();
      } else {
        popup.onload = startWhenReady;
        setTimeout(startWhenReady, 450);
      }
      return { method: 'window' };
    }
  } catch {
    // Fall through to iframe
  }

  // 2) Fallback: offscreen same-origin iframe
  const prevTitle = document.title;
  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.position = 'fixed';
  iframe.style.left = '-9999px';
  iframe.style.top = '0';
  iframe.style.width = '794px'; // ~A4 width at 96dpi
  iframe.style.height = '1123px';
  iframe.style.border = '0';
  iframe.style.opacity = '0';
  iframe.style.pointerEvents = 'none';
  document.body.appendChild(iframe);

  const cleanup = () => {
    document.title = prevTitle;
    setTimeout(() => {
      if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
    }, 300);
  };

  try {
    const doc = iframe.contentDocument || iframe.contentWindow?.document;
    if (!doc) throw new Error('iframe unavailable');
    doc.open();
    doc.write(html);
    doc.close();
    document.title = safeTitle;

    const runPrint = () => {
      try {
        iframe.contentWindow.focus();
        iframe.contentWindow.onafterprint = cleanup;
        iframe.contentWindow.print();
        setTimeout(cleanup, 2500);
      } catch {
        cleanup();
      }
    };

    const fonts = doc.fonts;
    if (fonts && fonts.ready) {
      fonts.ready.then(() => setTimeout(runPrint, 200));
    } else {
      setTimeout(runPrint, 320);
    }
    return { method: 'iframe' };
  } catch {
    cleanup();
    return { method: 'failed' };
  }
}

/* ============================================================
   High-DPI Canvas 2D PNG Image Renderer (Crisp Bengali Shaping)
   ============================================================ */

function wrapLines(ctx, text, maxWidth) {
  const raw = String(text ?? '').replace(/\r/g, '');
  if (!raw) return [''];
  const paragraphs = raw.split('\n');
  const out = [];

  for (const para of paragraphs) {
    if (!para) {
      out.push('');
      continue;
    }
    const words = para.split(/\s+/);
    let line = '';
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        line = candidate;
      } else {
        if (line) out.push(line);
        // Hard-break very long single words
        if (ctx.measureText(word).width > maxWidth) {
          let chunk = '';
          for (const ch of Array.from(word)) {
            if (ctx.measureText(chunk + ch).width > maxWidth && chunk) {
              out.push(chunk);
              chunk = ch;
            } else {
              chunk += ch;
            }
          }
          line = chunk;
        } else {
          line = word;
        }
      }
    }
    if (line) out.push(line);
  }
  return out.length ? out : [''];
}

function drawRoundedRect(ctx, x, y, w, h, r, fill, stroke, lineWidth = 1) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

async function ensureFontsReady() {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // ignore
    }
  }
}

function canvasToPngFile(canvas, fileName) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('PNG তৈরি করা যায়নি'));
          return;
        }
        const safeName = fileName.endsWith('.png') ? fileName : `${fileName}.png`;
        let file = null;
        try {
          file = new File([blob], safeName, { type: 'image/png' });
        } catch {
          // Older WebViews without File constructor
        }
        resolve({ blob, file, fileName: safeName });
      },
      'image/png',
      1
    );
  });
}

function createCanvas(logicalW, logicalH, scale = 2) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(logicalW * scale);
  canvas.height = Math.round(logicalH * scale);
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);
  ctx.textBaseline = 'top';
  return { canvas, ctx };
}

export async function renderSaleReceiptPng(sale, shopName = 'রাফিদ জেনারেল স্টোর') {
  await ensureFontsReady();

  const W = 760;
  const PAD = 30;
  const CARD_X = PAD;
  const CARD_W = W - PAD * 2;
  const INNER_PAD = 20;
  const IX = CARD_X + INNER_PAD;
  const IW = CARD_W - INNER_PAD * 2;

  const receiptNo = getSaleReceiptNo(sale);
  const dateText = formatReceiptDateTime(sale?.date);
  const due = Number(sale?.dueAmount) || 0;
  const discount = Number(sale?.discount) || 0;
  const subtotal = (Number(sale?.totalAmount) || 0) + discount;
  const items = sale?.items || [];

  // Measure pass
  const measureCtx = document.createElement('canvas').getContext('2d');
  const colWidths = { idx: 44, qty: 68, price: 105, total: 118 };
  const nameColW = IW - colWidths.idx - colWidths.qty - colWidths.price - colWidths.total - 20;

  measureCtx.font = `600 15px ${FONT_STACK}`;
  const measuredItems = items.map((it) => {
    const lines = wrapLines(measureCtx, it.name || '', nameColW);
    return { it, lines, rowH: Math.max(36, lines.length * 22 + 14) };
  });

  measureCtx.font = `500 14.5px ${FONT_STACK}`;
  const noteLines = sale?.note ? wrapLines(measureCtx, `নোট: ${sale.note}`, IW - 28) : [];

  const headerH = 128;
  const infoH =
    66 +
    (due > 0 && sale?.dueDate ? 26 : 0) +
    (noteLines.length ? noteLines.length * 22 + 6 : 0);
  const tableHeaderH = 38;
  const tableBodyH = measuredItems.length
    ? measuredItems.reduce((sum, m) => sum + m.rowH, 0)
    : 44;
  const totalsLines = 3 + (discount > 0 ? 1 : 0) + (due > 0 ? 1 : 0);
  const totalsH = 26 + totalsLines * 31 + (due <= 0 ? 38 : 6);
  const footerH = 74;

  const cardH =
    headerH +
    18 +
    infoH +
    18 +
    tableHeaderH +
    tableBodyH +
    18 +
    totalsH +
    footerH +
    12;
  const H = cardH + PAD * 2;

  const { canvas, ctx } = createCanvas(W, H, 2);

  // Outer clean background
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, 0, W, H);

  // Main paper card
  drawRoundedRect(ctx, CARD_X, PAD, CARD_W, cardH, 14, '#ffffff', '#cbd5e1', 1.5);

  // Header band
  let y = PAD;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(CARD_X + 14, y);
  ctx.lineTo(CARD_X + CARD_W - 14, y);
  ctx.quadraticCurveTo(CARD_X + CARD_W, y, CARD_X + CARD_W, y + 14);
  ctx.lineTo(CARD_X + CARD_W, y + headerH);
  ctx.lineTo(CARD_X, y + headerH);
  ctx.lineTo(CARD_X, y + 14);
  ctx.quadraticCurveTo(CARD_X, y, CARD_X + 14, y);
  ctx.closePath();
  ctx.fillStyle = '#0f172a';
  ctx.fill();
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 28px ${FONT_STACK}`;
  ctx.fillText(shopName, W / 2, y + 26);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = `600 15px ${FONT_STACK}`;
  ctx.fillText('ক্যাশ মেমো / বিক্রয় রশিদ', W / 2, y + 66);

  ctx.fillStyle = '#93c5fd';
  ctx.font = `600 13.5px ${FONT_STACK}`;
  ctx.fillText(`রশিদ নং: #${receiptNo}   •   ${dateText}`, W / 2, y + 94);

  y += headerH + 18;

  // Customer info box
  drawRoundedRect(ctx, IX, y, IW, infoH, 10, '#f8fafc', '#cbd5e1', 1.2);
  let iy = y + 13;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#0f172a';
  ctx.font = `700 15px ${FONT_STACK}`;
  ctx.fillText(`গ্রাহক: ${sale?.customerName || 'ক্যাশ ক্রেতা'}`, IX + 14, iy);
  if (sale?.customerPhone) {
    ctx.textAlign = 'right';
    ctx.font = `600 14.5px ${FONT_STACK}`;
    ctx.fillStyle = '#334155';
    ctx.fillText(`ফোন: ${sale.customerPhone}`, IX + IW - 14, iy);
  }
  iy += 26;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#334155';
  ctx.font = `600 14px ${FONT_STACK}`;
  ctx.fillText(`পেমেন্ট: ${paymentLabel(sale?.paymentMethod)}`, IX + 14, iy);
  if (due > 0 && sale?.dueDate) {
    ctx.textAlign = 'right';
    ctx.fillStyle = '#b91c1c';
    ctx.font = `700 14px ${FONT_STACK}`;
    ctx.fillText(`পরিশোধের তারিখ: ${formatBnDate(sale.dueDate)}`, IX + IW - 14, iy);
  }
  iy += 24;
  if (noteLines.length) {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#475569';
    ctx.font = `500 14.5px ${FONT_STACK}`;
    for (const ln of noteLines) {
      ctx.fillText(ln, IX + 14, iy);
      iy += 22;
    }
  }

  y += infoH + 18;

  // Table header
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(IX, y, IW, tableHeaderH);
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(IX, y, IW, tableHeaderH);

  const cIdx = IX + colWidths.idx / 2;
  const cName = IX + colWidths.idx + 10;
  const cQty = IX + colWidths.idx + 10 + nameColW + 10 + colWidths.qty / 2;
  const cPriceRight = IX + IW - colWidths.total - 10;
  const cTotalRight = IX + IW - 10;

  ctx.fillStyle = '#0f172a';
  ctx.font = `700 14px ${FONT_STACK}`;
  ctx.textAlign = 'center';
  ctx.fillText('ক্র.', cIdx, y + 10);
  ctx.textAlign = 'left';
  ctx.fillText('পণ্য', cName, y + 10);
  ctx.textAlign = 'center';
  ctx.fillText('পরিমাণ', cQty, y + 10);
  ctx.textAlign = 'right';
  ctx.fillText('দর', cPriceRight, y + 10);
  ctx.fillText('মোট', cTotalRight, y + 10);

  y += tableHeaderH;

  // Table rows
  if (measuredItems.length === 0) {
    ctx.strokeStyle = '#cbd5e1';
    ctx.strokeRect(IX, y, IW, 44);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#64748b';
    ctx.font = `500 14.5px ${FONT_STACK}`;
    ctx.fillText('কোনো পণ্য নেই', IX + IW / 2, y + 13);
    y += 44;
  } else {
    measuredItems.forEach((m, idx) => {
      if (idx % 2 === 1) {
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(IX, y, IW, m.rowH);
      }
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1;
      ctx.strokeRect(IX, y, IW, m.rowH);

      ctx.fillStyle = '#334155';
      ctx.font = `600 14px ${FONT_STACK}`;
      ctx.textAlign = 'center';
      ctx.fillText(String(idx + 1), cIdx, y + 10);

      ctx.fillStyle = '#0f172a';
      ctx.font = `600 15px ${FONT_STACK}`;
      ctx.textAlign = 'left';
      m.lines.forEach((ln, li) => {
        ctx.fillText(ln, cName, y + 8 + li * 22);
      });

      ctx.textAlign = 'center';
      ctx.font = `700 14.5px ${FONT_STACK}`;
      ctx.fillText(String(m.it.qty ?? ''), cQty, y + 10);

      ctx.textAlign = 'right';
      ctx.font = `500 14px ${FONT_STACK}`;
      ctx.fillStyle = '#334155';
      ctx.fillText(money(m.it.price), cPriceRight, y + 10);

      ctx.fillStyle = '#0f172a';
      ctx.font = `700 14.5px ${FONT_STACK}`;
      ctx.fillText(money(m.it.total), cTotalRight, y + 10);

      y += m.rowH;
    });
  }

  y += 18;

  // Totals box
  drawRoundedRect(ctx, IX, y, IW, totalsH, 10, '#f8fafc', '#0f172a', 1.6);
  let ty = y + 14;

  const drawTotalRow = (label, value, color = '#0f172a', size = 15, weight = '600', divider = 'dashed') => {
    ctx.textAlign = 'left';
    ctx.fillStyle = color;
    ctx.font = `${weight} ${size}px ${FONT_STACK}`;
    ctx.fillText(label, IX + 16, ty);
    ctx.textAlign = 'right';
    ctx.fillText(value, IX + IW - 16, ty);
    ty += 26;
    if (divider) {
      ctx.save();
      ctx.beginPath();
      if (divider === 'dashed') ctx.setLineDash([5, 4]);
      ctx.strokeStyle = divider === 'solid' ? '#0f172a' : '#cbd5e1';
      ctx.lineWidth = divider === 'solid' ? 1.5 : 1;
      ctx.moveTo(IX + 14, ty - 2);
      ctx.lineTo(IX + IW - 14, ty - 2);
      ctx.stroke();
      ctx.restore();
    }
    ty += 5;
  };

  drawTotalRow('সাবটোটাল:', money(subtotal), '#334155', 15, '600', 'dashed');
  if (discount > 0) {
    drawTotalRow('ডিসকাউন্ট / ছাড়:', `−${money(discount)}`, '#059669', 15, '600', 'dashed');
  }
  drawTotalRow('সর্বমোট বিল:', money(sale?.totalAmount), '#0f172a', 18, '800', 'solid');
  drawTotalRow('জমা / পরিশোধিত:', money(sale?.paidAmount), '#15803d', 15.5, '700', due > 0 ? 'dashed' : null);

  if (due > 0) {
    drawTotalRow('বাকি (Due):', money(due), '#dc2626', 18, '800', null);
  } else {
    drawRoundedRect(ctx, IX + 16, ty, IW - 32, 30, 7, '#dcfce7', '#86efac', 1);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#15803d';
    ctx.font = `700 14.5px ${FONT_STACK}`;
    ctx.fillText('✓ সম্পূর্ণ পরিশোধিত', IX + IW / 2, ty + 6);
  }

  y += totalsH + 18;

  // Footer line
  ctx.save();
  ctx.beginPath();
  ctx.setLineDash([4, 4]);
  ctx.strokeStyle = '#94a3b8';
  ctx.moveTo(IX, y);
  ctx.lineTo(IX + IW, y);
  ctx.stroke();
  ctx.restore();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#64748b';
  ctx.font = `500 13px ${FONT_STACK}`;
  ctx.fillText('আমাদের সাথে কেনাকাটার জন্য ধন্যবাদ! আবার আসবেন।', IX, y + 18);

  ctx.textAlign = 'center';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(IX + IW - 160, y + 26);
  ctx.lineTo(IX + IW, y + 26);
  ctx.stroke();
  ctx.fillStyle = '#0f172a';
  ctx.font = `700 13px ${FONT_STACK}`;
  ctx.fillText('বিক্রেতার স্বাক্ষর', IX + IW - 80, y + 32);

  return canvasToPngFile(canvas, `${getSaleReceiptFileBase(sale)}.png`);
}

export async function renderB2BMemoPng({
  shopName = 'আমার দোকান',
  partner,
  periodLabel = 'আজকের দিন',
  memoPrevDue = 0,
  memoSent = 0,
  memoExpense = 0,
  memoReceived = 0,
  memoNetDue = 0,
  memoTxns = [],
}) {
  await ensureFontsReady();

  const W = 800;
  const PAD = 30;
  const CARD_X = PAD;
  const CARD_W = W - PAD * 2;
  const INNER_PAD = 22;
  const IX = CARD_X + INNER_PAD;
  const IW = CARD_W - INNER_PAD * 2;

  const memoNo = `B2B-${String(Date.now()).slice(-6)}`;
  const dateText = formatReceiptDateTime(new Date());
  const totalClaim = (Number(memoPrevDue) || 0) + (Number(memoSent) || 0) + (Number(memoExpense) || 0);

  // Measure table rows
  const measureCtx = document.createElement('canvas').getContext('2d');
  const colW = { idx: 42, type: 122, amt: 124, bal: 132 };
  const descW = IW - colW.idx - colW.type - colW.amt - colW.bal - 20;

  measureCtx.font = `500 14px ${FONT_STACK}`;
  const measuredTx = (memoTxns || []).map((t) => {
    const isSent = t.type === 'sent';
    const isExpense = t.type === 'expense';
    const desc = isSent
      ? t.targetBkashNumber || 'বিকাশ'
      : isExpense
      ? t.note || 'খরচ'
      : t.bankName || 'ব্যাংক';
    const lines = wrapLines(measureCtx, desc, descW);
    return { t, lines, rowH: Math.max(34, lines.length * 20 + 14) };
  });

  const headerH = 128;
  const infoH = 74;
  const summaryLines = 5 + (memoExpense > 0 ? 1 : 0);
  const summaryH = 26 + summaryLines * 32 + 8;
  const tableH = measuredTx.length
    ? 36 + measuredTx.reduce((s, m) => s + m.rowH, 0) + 18
    : 0;
  const footerH = 82;

  const cardH = headerH + 18 + infoH + 16 + summaryH + 18 + tableH + footerH;
  const H = cardH + PAD * 2;

  const { canvas, ctx } = createCanvas(W, H, 2);

  // Outer backdrop
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, 0, W, H);

  // Paper card
  drawRoundedRect(ctx, CARD_X, PAD, CARD_W, cardH, 14, '#ffffff', '#cbd5e1', 1.5);

  // Header band (bKash pink accent bar on dark navy)
  let y = PAD;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(CARD_X + 14, y);
  ctx.lineTo(CARD_X + CARD_W - 14, y);
  ctx.quadraticCurveTo(CARD_X + CARD_W, y, CARD_X + CARD_W, y + 14);
  ctx.lineTo(CARD_X + CARD_W, y + headerH);
  ctx.lineTo(CARD_X, y + headerH);
  ctx.lineTo(CARD_X, y + 14);
  ctx.quadraticCurveTo(CARD_X, y, CARD_X + 14, y);
  ctx.closePath();
  ctx.fillStyle = '#0f172a';
  ctx.fill();
  ctx.fillStyle = '#be185d';
  ctx.fillRect(CARD_X, y + headerH - 6, CARD_W, 6);
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 28px ${FONT_STACK}`;
  ctx.fillText(shopName, W / 2, y + 24);

  ctx.fillStyle = '#f9a8d4';
  ctx.font = `700 15.5px ${FONT_STACK}`;
  ctx.fillText('বিকাশ পার্টনার দৈনিক হিসাব মেমো (B2B)', W / 2, y + 64);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = `600 13px ${FONT_STACK}`;
  ctx.fillText(`তারিখ: ${dateText}   •   মেমো নং: #${memoNo}`, W / 2, y + 92);

  y += headerH + 18;

  // Partner info box (two crisp rows so long Bengali names never overlap)
  drawRoundedRect(ctx, IX, y, IW, infoH, 10, '#f8fafc', '#cbd5e1', 1.2);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#0f172a';
  ctx.font = `700 15.5px ${FONT_STACK}`;
  ctx.fillText(`পার্টনার: ${partner?.name || '—'}`, IX + 14, y + 14);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#334155';
  ctx.font = `600 14.5px ${FONT_STACK}`;
  ctx.fillText(`মোবাইল: ${partner?.phone || '—'}`, IX + IW - 14, y + 15);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#1e40af';
  ctx.font = `700 14px ${FONT_STACK}`;
  ctx.fillText(`সময়কাল: ${periodLabel}`, IX + 14, y + 43);

  y += infoH + 16;

  // Summary box
  drawRoundedRect(ctx, IX, y, IW, summaryH, 10, '#f8fafc', '#0f172a', 1.8);
  let sy = y + 16;

  const drawSummaryRow = (label, value, color = '#0f172a', size = 15.5, weight = '700', divider = 'dashed') => {
    ctx.textAlign = 'left';
    ctx.fillStyle = color;
    ctx.font = `${weight} ${size}px ${FONT_STACK}`;
    ctx.fillText(label, IX + 16, sy);
    ctx.textAlign = 'right';
    ctx.fillText(value, IX + IW - 16, sy);
    sy += 27;
    if (divider) {
      ctx.save();
      ctx.beginPath();
      if (divider === 'dashed') ctx.setLineDash([5, 4]);
      ctx.strokeStyle = divider === 'solid' ? '#0f172a' : '#cbd5e1';
      ctx.lineWidth = divider === 'solid' ? 1.6 : 1;
      ctx.moveTo(IX + 14, sy - 2);
      ctx.lineTo(IX + IW - 14, sy - 2);
      ctx.stroke();
      ctx.restore();
    }
    sy += 5;
  };

  drawSummaryRow('আগের বকেয়া পাওনা:', money(memoPrevDue), '#1d4ed8', 15.5, '700', 'dashed');
  drawSummaryRow('+ বিকাশ পাঠানো:', `+${money(memoSent)}`, '#be185d', 15.5, '700', 'dashed');
  if (memoExpense > 0) {
    drawSummaryRow('+ খরচ বাবদ পাওনা:', `+${money(memoExpense)}`, '#b45309', 15.5, '700', 'dashed');
  }
  drawSummaryRow('মোট পাওনা দাবি:', money(totalClaim), '#0f172a', 16.5, '800', 'solid');
  drawSummaryRow('− ব্যাংকে পেমেন্ট পেয়েছি:', `−${money(memoReceived)}`, '#15803d', 16, '700', 'solid');
  const netLabel = memoNetDue >= 0 ? 'অবশিষ্ট নিট পাওনা:' : 'পার্টনারের অতিরিক্ত জমা:';
  drawSummaryRow(netLabel, money(Math.abs(memoNetDue)), memoNetDue >= 0 ? '#15803d' : '#dc2626', 20, '800', null);

  y += summaryH + 18;

  // Transactions table
  if (measuredTx.length > 0) {
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(IX, y, IW, 36);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(IX, y, IW, 36);

    const cIdx = IX + colW.idx / 2;
    const cType = IX + colW.idx + 8;
    const cDesc = IX + colW.idx + colW.type + 8;
    const cAmtR = IX + IW - colW.bal - 10;
    const cBalR = IX + IW - 10;

    ctx.fillStyle = '#0f172a';
    ctx.font = `700 13.5px ${FONT_STACK}`;
    ctx.textAlign = 'center';
    ctx.fillText('ক্র.', cIdx, y + 10);
    ctx.textAlign = 'left';
    ctx.fillText('লেনদেনের ধরণ', cType, y + 10);
    ctx.fillText('বিবরণ', cDesc, y + 10);
    ctx.textAlign = 'right';
    ctx.fillText('টাকা (৳)', cAmtR, y + 10);
    ctx.fillText('অবশিষ্ট ব্যালেন্স', cBalR, y + 10);

    y += 36;

    measuredTx.forEach((m, idx) => {
      const t = m.t;
      const isSent = t.type === 'sent';
      const isExpense = t.type === 'expense';
      if (idx % 2 === 1) {
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(IX, y, IW, m.rowH);
      }
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1;
      ctx.strokeRect(IX, y, IW, m.rowH);

      ctx.textAlign = 'center';
      ctx.fillStyle = '#334155';
      ctx.font = `600 13.5px ${FONT_STACK}`;
      ctx.fillText(String(idx + 1), cIdx, y + 10);

      ctx.textAlign = 'left';
      ctx.fillStyle = isSent ? '#be185d' : isExpense ? '#b45309' : '#15803d';
      ctx.font = `700 13.5px ${FONT_STACK}`;
      ctx.fillText(isSent ? 'বিকাশ পাঠানো' : isExpense ? 'দৈনিক খরচ' : 'ব্যাংক জমা', cType, y + 10);

      ctx.fillStyle = '#0f172a';
      ctx.font = `500 14px ${FONT_STACK}`;
      m.lines.forEach((ln, li) => {
        ctx.fillText(ln, cDesc, y + 9 + li * 20);
      });

      ctx.textAlign = 'right';
      ctx.fillStyle = isSent ? '#be185d' : isExpense ? '#b45309' : '#15803d';
      ctx.font = `700 14px ${FONT_STACK}`;
      ctx.fillText(`${isSent || isExpense ? '+' : '−'}${money(t.amount)}`, cAmtR, y + 10);

      ctx.fillStyle = '#0f172a';
      ctx.font = `700 14px ${FONT_STACK}`;
      ctx.fillText(money(t.balanceAfter || 0), cBalR, y + 10);

      y += m.rowH;
    });

    y += 18;
  }

  // Footer & signature
  ctx.save();
  ctx.beginPath();
  ctx.setLineDash([4, 4]);
  ctx.strokeStyle = '#94a3b8';
  ctx.moveTo(IX, y);
  ctx.lineTo(IX + IW, y);
  ctx.stroke();
  ctx.restore();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#64748b';
  ctx.font = `500 13px ${FONT_STACK}`;
  ctx.fillText('* অনুগ্রহ করে হিসাবটি মিলিয়ে নিবেন। ধন্যবাদ!', IX, y + 20);

  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(IX + IW - 165, y + 26);
  ctx.lineTo(IX + IW, y + 26);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#0f172a';
  ctx.font = `700 13px ${FONT_STACK}`;
  ctx.fillText('প্রোপাইটর স্বাক্ষর', IX + IW - 82, y + 32);
  ctx.fillStyle = '#64748b';
  ctx.font = `500 12px ${FONT_STACK}`;
  ctx.fillText(shopName, IX + IW - 82, y + 51);

  return canvasToPngFile(canvas, `${getB2BMemoFileBase(partner, periodLabel)}.png`);
}

/* ============================================================
   Download & Native Image Share Helpers
   ============================================================ */

export function downloadBlob(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    if (a.parentNode) a.parentNode.removeChild(a);
    URL.revokeObjectURL(url);
  }, 1500);
}

/**
 * Shares an actual PNG image file via Web Share API (sends image directly to WhatsApp/imo on mobile).
 * If the browser does not support sharing image files (e.g. desktop Chrome/Edge), downloads the PNG
 * so the user can attach the image directly — never silently falls back to sending plain text.
 */
export async function shareOrDownloadImage({ blob, file, fileName }, title = 'Memo Image') {
  const shareFile =
    file ||
    (typeof File !== 'undefined' ? new File([blob], fileName, { type: 'image/png' }) : null);

  if (
    shareFile &&
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function'
  ) {
    let canShareFiles = false;
    try {
      canShareFiles = navigator.canShare({ files: [shareFile] });
    } catch {
      canShareFiles = false;
    }

    if (canShareFiles) {
      try {
        await navigator.share({
          files: [shareFile],
          title,
        });
        return 'shared';
      } catch (err) {
        if (err && err.name === 'AbortError') {
          return 'cancelled';
        }
        // Fall through to direct download on unexpected share error
      }
    }
  }

  downloadBlob(blob, fileName);
  return 'downloaded';
}
