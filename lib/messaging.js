const BN_DIGITS = '০১২৩৪৫৬৭৮৯';

export function toEnglishDigits(val) {
  return String(val || '').replace(/[০-৯]/g, (d) => String(BN_DIGITS.indexOf(d)));
}

export function normalizeBDPhone(rawPhone) {
  const digits = toEnglishDigits(rawPhone).replace(/\D/g, '');
  if (!digits) return { local: '', intl: '' };
  if (digits.startsWith('880') && digits.length >= 13) {
    return { local: '0' + digits.slice(3), intl: digits };
  }
  if (digits.startsWith('01') && digits.length === 11) {
    return { local: digits, intl: '88' + digits };
  }
  if (digits.length === 10 && digits.startsWith('1')) {
    return { local: '0' + digits, intl: '880' + digits };
  }
  return { local: digits, intl: digits };
}

export function formatBnDate(dateVal) {
  if (!dateVal) return '';
  const d = new Date(dateVal);
  if (isNaN(d.getTime())) return '';
  return d.toLocaleDateString('bn-BD', { day: 'numeric', month: 'long', year: 'numeric' });
}

function fmtMoney(n) {
  return `৳${Number(n || 0).toLocaleString('en-IN')}`;
}

export function buildSaleReceiptMessage(sale, shopName = 'রাফিদ জেনারেল স্টোর') {
  if (!sale) return '';
  const lines = [];
  lines.push(`🏪 ${shopName}`);
  lines.push(`🧾 বিক্রয় রশিদ / মেমো`);
  lines.push(`তারিখ: ${new Date(sale.date || Date.now()).toLocaleDateString('bn-BD')}`);
  if (sale.customerName) lines.push(`গ্রাহক: ${sale.customerName}`);
  if (sale.customerPhone) lines.push(`ফোন: ${sale.customerPhone}`);
  lines.push('------------------------');
  for (const it of sale.items || []) {
    lines.push(`• ${it.name} (${it.qty} × ${fmtMoney(it.price)}) = ${fmtMoney(it.total)}`);
  }
  lines.push('------------------------');
  if (Number(sale.discount) > 0) {
    lines.push(`ছাড়: -${fmtMoney(sale.discount)}`);
  }
  lines.push(`মোট বিল: ${fmtMoney(sale.totalAmount)}`);
  lines.push(`জমা: ${fmtMoney(sale.paidAmount)}`);
  if (Number(sale.dueAmount) > 0) {
    lines.push(`বাকি: ${fmtMoney(sale.dueAmount)}`);
    if (sale.dueDate) {
      lines.push(`📅 পরিশোধের তারিখ: ${formatBnDate(sale.dueDate)}`);
    }
    lines.push('');
    lines.push(`অনুগ্রহ করে নির্ধারিত তারিখে বকেয়া টাকা পরিশোধ করবেন। ধন্যবাদ!`);
  } else {
    lines.push(`অবস্থা: সম্পূর্ণ পরিশোধিত`);
    lines.push('');
    lines.push(`আমাদের থেকে কেনাকাটার জন্য ধন্যবাদ!`);
  }
  return lines.join('\n');
}

export function buildBakiReminderMessage(baki, shopName = 'রাফিদ জেনারেল স্টোর') {
  if (!baki) return '';
  const lines = [];
  lines.push(`আসসালামু আলাইকুম ${baki.customerName || ''},`);
  lines.push(`🏪 ${shopName} থেকে আপনার বকেয়া হিসাবের তথ্য:`);
  lines.push('------------------------');
  lines.push(`মোট বকেয়া: ${fmtMoney(baki.amount)}`);
  if (baki.dueDate) {
    lines.push(`📅 পরিশোধের তারিখ: ${formatBnDate(baki.dueDate)}`);
  }
  if (baki.note) {
    lines.push(`বিবরণ: ${baki.note}`);
  }
  lines.push('------------------------');
  lines.push(`সুবিধামতো বকেয়া টাকা পরিশোধ করার জন্য অনুরোধ রইল। ধন্যবাদ!`);
  return lines.join('\n');
}

export function getWhatsAppUrl(phone, text) {
  const { intl } = normalizeBDPhone(phone);
  const encoded = encodeURIComponent(text || '');
  return intl ? `https://wa.me/${intl}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

export function getSmsUrl(phone, text) {
  const { local } = normalizeBDPhone(phone);
  const encoded = encodeURIComponent(text || '');
  return local ? `sms:${local}?body=${encoded}` : `sms:?body=${encoded}`;
}
