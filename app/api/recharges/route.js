import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { Recharge, RechargeBalance, RechargeLoad, Baki, Customer } from '@/lib/models';
import { getSessionUserId } from '@/lib/auth';

const OPERATORS = ['GP', 'Robi', 'Banglalink', 'Airtel', 'Teletalk'];
const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

async function getOrCreateBalance(operator) {
  let doc = await RechargeBalance.findOne({ operator });
  if (!doc) {
    doc = await RechargeBalance.create({ operator, balance: 0 });
  }
  return doc;
}

export async function GET() {
  if (!getSessionUserId()) return NextResponse.json({ error: 'অনুমতি নেই' }, { status: 401 });
  await connectDB();

  const [recharges, rawBalances, loads] = await Promise.all([
    Recharge.find().sort({ date: -1 }).limit(150).lean(),
    RechargeBalance.find().lean(),
    RechargeLoad.find().sort({ date: -1 }).limit(100).lean(),
  ]);

  // Always return all standard operators with their current balance
  const balanceMap = {};
  for (const b of rawBalances) {
    balanceMap[b.operator] = round2(b.balance);
  }
  const balances = OPERATORS.map((op) => ({
    operator: op,
    balance: balanceMap[op] || 0,
  }));

  const totalBalance = round2(balances.reduce((a, b) => a + b.balance, 0));

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const todayRecharges = recharges.filter((r) => new Date(r.date) >= startOfToday);
  const todayRechargeAmount = round2(todayRecharges.reduce((a, r) => a + (Number(r.amount) || 0), 0));
  const todayCommission = round2(todayRecharges.reduce((a, r) => a + (Number(r.commission) || 0), 0));
  const todayDue = round2(todayRecharges.reduce((a, r) => a + (Number(r.dueAmount) || 0), 0));

  return NextResponse.json({
    recharges,
    balances,
    loads,
    totalBalance,
    today: {
      count: todayRecharges.length,
      amount: todayRechargeAmount,
      commission: todayCommission,
      due: todayDue,
    },
  });
}

export async function POST(req) {
  if (!getSessionUserId()) return NextResponse.json({ error: 'অনুমতি নেই' }, { status: 401 });
  await connectDB();
  const body = await req.json();
  const { action = 'recharge' } = body;

  // 1. Add / Load Recharge Balance (ব্যালেন্স লোড করুন)
  if (action === 'load_balance') {
    const { operator, amount, note = '' } = body;
    const amt = round2(amount);
    if (!operator || !OPERATORS.includes(operator)) {
      return NextResponse.json({ error: 'সঠিক অপারেটর নির্বাচন করুন' }, { status: 400 });
    }
    if (!amt || amt <= 0) {
      return NextResponse.json({ error: 'সঠিক ব্যালেন্সের পরিমাণ দিন' }, { status: 400 });
    }

    const balDoc = await getOrCreateBalance(operator);
    const newBal = round2((Number(balDoc.balance) || 0) + amt);
    balDoc.balance = newBal;
    await balDoc.save();

    const loadRec = await RechargeLoad.create({
      operator,
      type: 'load',
      amount: amt,
      balanceAfter: newBal,
      note: note.trim() || `${operator} ব্যালেন্স লোড`,
      date: new Date(),
    });

    return NextResponse.json({ balance: balDoc, load: loadRec }, { status: 201 });
  }

  // 2. Edit / Set Exact Operator Balance (সরাসরি ব্যালেন্স এডিট করুন)
  if (action === 'set_balance') {
    const { operator, balance, note = '' } = body;
    const nextBal = Number(balance);
    if (!operator || !OPERATORS.includes(operator)) {
      return NextResponse.json({ error: 'সঠিক অপারেটর নির্বাচন করুন' }, { status: 400 });
    }
    if (isNaN(nextBal) || nextBal < 0) {
      return NextResponse.json({ error: 'সঠিক ব্যালেন্স লিখুন' }, { status: 400 });
    }

    const balDoc = await getOrCreateBalance(operator);
    const oldBal = round2(balDoc.balance);
    const cleanNext = round2(nextBal);
    const diff = round2(cleanNext - oldBal);
    balDoc.balance = cleanNext;
    await balDoc.save();

    await RechargeLoad.create({
      operator,
      type: 'adjust',
      amount: diff,
      balanceAfter: cleanNext,
      note: note.trim() || `ব্যালেন্স এডিট (${oldBal} ➜ ${cleanNext})`,
      date: new Date(),
    });

    return NextResponse.json({ balance: balDoc });
  }

  // 3. Customer Recharge: deduct recharge amount, add profit/commission RIGHT BACK into balance!
  //    newBalance = oldBalance - amount + commission
  //    If paymentMethod === 'baki', customerName + customerPhone + customerAddress are STRICTLY required!
  const {
    phone = '',
    operator,
    rechargeType = 'regular',
    amount,
    commission,
    paymentMethod = 'cash',
    paidAmount,
    customerName = '',
    customerPhone = '',
    customerAddress = '',
    note = '',
  } = body;

  if (!operator || !amount) {
    return NextResponse.json({ error: 'সকল তথ্য প্রদান করুন' }, { status: 400 });
  }

  const amt = round2(amount);
  if (amt <= 0) {
    return NextResponse.json({ error: 'সঠিক রিচার্জ পরিমাণ দিন' }, { status: 400 });
  }

  const isBaki = paymentMethod === 'baki';
  const cleanName = String(customerName || '').trim();
  const cleanCustPhone = String(customerPhone || phone || '').trim();
  const cleanAddress = String(customerAddress || '').trim();
  const cleanNote = String(note || '').trim();

  if (isBaki) {
    if (!cleanName || !cleanCustPhone || !cleanAddress) {
      return NextResponse.json(
        { error: 'বাকি দিতে হলে গ্রাহকের নাম, ফোন নম্বর এবং ঠিকানা (Address) অবশ্যই দিতে হবে!' },
        { status: 400 }
      );
    }
  }

  let finalPaid = amt;
  let finalDue = 0;
  if (isBaki) {
    const rawPaid = paidAmount !== undefined && paidAmount !== '' ? Number(paidAmount) : 0;
    if (isNaN(rawPaid) || rawPaid < 0) {
      return NextResponse.json({ error: 'সঠিক জমা টাকার পরিমাণ দিন' }, { status: 400 });
    }
    finalPaid = round2(Math.min(amt, rawPaid));
    finalDue = round2(Math.max(0, amt - finalPaid));
    if (finalDue <= 0) {
      return NextResponse.json({ error: 'বাকি দিতে হলে জমার টাকা রিচার্জের চেয়ে কম হতে হবে' }, { status: 400 });
    }
  }

  const comm =
    commission !== undefined && commission !== '' && !isNaN(Number(commission))
      ? round2(Math.max(0, Number(commission)))
      : round2(amt * 0.028); // Default 2.8%

  const balDoc = await getOrCreateBalance(operator);
  const newBalance = round2((Number(balDoc.balance) || 0) - amt + comm);
  balDoc.balance = newBalance;
  await balDoc.save();

  // Create linked Baki entry & ensure Customer exists when recharge is on baki
  let bakiId = '';
  if (isBaki && finalDue > 0) {
    const bakiNoteParts = [
      `রিচার্জ বাকি (${operator}${phone ? ' - ' + String(phone).trim() : ''})`,
      `ঠিকানা: ${cleanAddress}`,
    ];
    if (finalPaid > 0) bakiNoteParts.push(`জমা: ৳${finalPaid}`);
    if (cleanNote) bakiNoteParts.push(cleanNote);

    const bakiDoc = await Baki.create({
      customerName: cleanName,
      customerPhone: cleanCustPhone,
      customerAddress: cleanAddress,
      amount: finalDue,
      note: bakiNoteParts.join(' • '),
      date: new Date(),
    });
    bakiId = String(bakiDoc._id);

    // Ensure customer exists in Customers directory for profile view
    try {
      const existingCustomer = await Customer.findOne({
        name: new RegExp(`^${cleanName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
      });
      if (!existingCustomer) {
        await Customer.create({ name: cleanName, phone: cleanCustPhone });
      } else if (cleanCustPhone && !existingCustomer.phone) {
        existingCustomer.phone = cleanCustPhone;
        await existingCustomer.save();
      }
    } catch (_) {
      // Non-fatal if customer lookup fails
    }
  }

  const rec = await Recharge.create({
    phone: phone ? String(phone).trim() : (isBaki ? cleanCustPhone : ''),
    operator,
    rechargeType,
    amount: amt,
    commission: comm,
    balanceAfter: newBalance,
    paymentMethod: isBaki ? 'baki' : 'cash',
    isBaki,
    paidAmount: finalPaid,
    dueAmount: finalDue,
    customerName: isBaki ? cleanName : '',
    customerPhone: isBaki ? cleanCustPhone : '',
    customerAddress: isBaki ? cleanAddress : '',
    bakiId,
    note: cleanNote,
  });

  return NextResponse.json({ recharge: rec, balance: balDoc }, { status: 201 });
}

export async function DELETE(req) {
  if (!getSessionUserId()) return NextResponse.json({ error: 'অনুমতি নেই' }, { status: 401 });
  await connectDB();

  const { searchParams } = new URL(req.url);
  const id = searchParams.get('id');
  const loadId = searchParams.get('loadId');

  // Delete a recharge entry and revert its balance impact (+amount - commission)
  if (id) {
    const rec = await Recharge.findById(id);
    if (!rec) return NextResponse.json({ error: 'রিচার্জ রেকর্ড পাওয়া যায়নি' }, { status: 404 });

    const balDoc = await getOrCreateBalance(rec.operator);
    balDoc.balance = round2((Number(balDoc.balance) || 0) + (Number(rec.amount) || 0) - (Number(rec.commission) || 0));
    await balDoc.save();

    if (rec.bakiId) {
      try {
        await Baki.findByIdAndDelete(rec.bakiId);
      } catch (_) {}
    }

    await Recharge.findByIdAndDelete(id);
    return NextResponse.json({ ok: true, balance: balDoc });
  }

  // Delete a balance load entry and revert its balance impact (-amount)
  if (loadId) {
    const loadRec = await RechargeLoad.findById(loadId);
    if (!loadRec) return NextResponse.json({ error: 'লোড রেকর্ড পাওয়া যায়নি' }, { status: 404 });

    const balDoc = await getOrCreateBalance(loadRec.operator);
    balDoc.balance = round2((Number(balDoc.balance) || 0) - (Number(loadRec.amount) || 0));
    await balDoc.save();

    await RechargeLoad.findByIdAndDelete(loadId);
    return NextResponse.json({ ok: true, balance: balDoc });
  }

  return NextResponse.json({ error: 'আইডি প্রয়োজন' }, { status: 400 });
}
