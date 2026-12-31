import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { Bkash, BkashAccount, Baki, Customer } from '@/lib/models';
import { getSessionUserId } from '@/lib/auth';

export async function GET() {
  if (!getSessionUserId()) return NextResponse.json({ error: 'অনুমতি নেই' }, { status: 401 });
  await connectDB();
  const txns = await Bkash.find().sort({ date: -1 }).limit(200).lean();
  const accounts = await BkashAccount.find().sort({ createdAt: 1 }).lean();

  let totalBalance = 0;
  if (accounts.length > 0) {
    totalBalance = accounts.reduce((a, acc) => a + (acc.balance || 0), 0);
  } else {
    // calculate legacy total balance from txns
    for (const t of txns) {
      if (['income', 'sale', 'cust_cashout', 'agent_cashout', 'b2b_receive', 'cashout', 'balance_in', 'b2b_cash_out'].includes(t.type)) {
        totalBalance += t.amount;
      } else if (['expense', 'self_cashout', 'cust_cashin', 'agent_cashin', 'b2b_send', 'cashin', 'balance_out', 'b2b_cash_in'].includes(t.type)) {
        totalBalance -= t.amount;
      } else if (t.type === 'bundle_expense' && t.paymentSource !== 'cash') {
        totalBalance -= t.amount;
      }
    }
  }

  // Monthly stats
  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const monthlyTxns = txns.filter((t) => new Date(t.date) >= startOfMonth);

  const monthlyBundleExpenses = monthlyTxns
    .filter((t) => t.type === 'bundle_expense')
    .reduce((a, t) => a + t.amount, 0);

  const monthlyProfit = monthlyTxns.reduce((a, t) => a + (t.profit || 0), 0);
  const monthlyGrossProfit = monthlyProfit + monthlyBundleExpenses;

  const totalBundleExpenses = txns
    .filter((t) => t.type === 'bundle_expense')
    .reduce((a, t) => a + t.amount, 0);

  const totalProfit = txns.reduce((a, t) => a + (t.profit || 0), 0);
  const totalGrossProfit = totalProfit + totalBundleExpenses;

  return NextResponse.json({
    txns,
    accounts,
    balance: totalBalance,
    monthlyProfit,
    monthlyGrossProfit,
    monthlyBundleExpenses,
    totalProfit,
    totalGrossProfit,
    totalBundleExpenses,
  });
}

export async function POST(req) {
  if (!getSessionUserId()) return NextResponse.json({ error: 'অনুমতি নেই' }, { status: 401 });
  await connectDB();
  const body = await req.json();
  const {
    bkashType = 'personal',
    accountId = '',
    accountNumber = '',
    type,
    description,
    amount,
    cashAmount = 0,
    ratePerThousand = 0,
    customerCharge = 0,
    ourCost = 0,
    profit = 0,
    paymentSource = 'sim_balance',
    ref = '',
    isBaki = false,
    bakiType = '', // 'receivable' (কাস্টমার পরে দেবে - পাওনা) | 'payable' (আমি বাকি রাখলাম - দেনা)
    bakiAmount = 0,
    customerName = '',
    customerPhone = '',
    dueDate = '',
  } = body;

  const amt = Number(amount) || 0;
  const dueFlag = Boolean(isBaki);
  const bakiAmt = dueFlag ? Math.max(0, Number(bakiAmount) || 0) : 0;
  const resolvedBakiType =
    dueFlag && (bakiType === 'payable' || bakiType === 'receivable')
      ? bakiType
      : dueFlag && ['balance_in', 'cust_cashout', 'agent_cashout'].includes(type)
      ? 'payable'
      : dueFlag
      ? 'receivable'
      : '';

  const cleanCustName = String(customerName || '').trim();
  const cleanCustPhone = String(customerPhone || ref || '').trim();
  const parsedDueDate = dueDate ? new Date(dueDate) : null;
  const validDueDate = parsedDueDate && !isNaN(parsedDueDate.getTime()) ? parsedDueDate : null;

  // Validate required fields BEFORE updating SIM balance when transaction involves baki
  if (dueFlag && bakiAmt > 0) {
    if (!cleanCustName || !cleanCustPhone) {
      return NextResponse.json(
        { error: 'বাকির হিসাব রাখতে গ্রাহকের নাম এবং মোবাইল নম্বর অবশ্যই দিন!' },
        { status: 400 }
      );
    }
  }

  let balanceAfter = 0;
  let targetAccount = null;

  if (accountId) {
    targetAccount = await BkashAccount.findById(accountId);
  } else if (accountNumber) {
    targetAccount = await BkashAccount.findOne({ number: accountNumber });
  }

  // Calculate balance change direction
  // + balance: cust_cashout (personal receives bKash), balance_in, agent_cashout (agent receives bKash), income, b2b_receive
  // - balance: self_cashout, cust_cashin, balance_out, agent_cashin, expense, b2b_send, cashin, bundle_expense (if from sim)
  const isPlus = ['cust_cashout', 'agent_cashout', 'income', 'sale', 'b2b_receive', 'cashout', 'balance_in', 'b2b_cash_out'].includes(type);
  const isMinus =
    ['self_cashout', 'cust_cashin', 'agent_cashin', 'expense', 'b2b_send', 'cashin', 'balance_out', 'b2b_cash_in'].includes(type) ||
    (type === 'bundle_expense' && paymentSource !== 'cash');

  if (targetAccount) {
    let current = targetAccount.balance || 0;
    if (isPlus) current += amt;
    else if (isMinus) current -= amt;

    targetAccount.balance = current;
    await targetAccount.save();
    balanceAfter = current;
  }

  // If bundle_expense, ensure profit is negative (deducted from bKash profit)
  let calculatedProfit = Number(profit) || 0;
  if (type === 'bundle_expense') {
    calculatedProfit = -Math.abs(amt);
  }

  // Create linked Baki record when dueFlag && bakiAmt > 0
  // - payable (আমি কাস্টমারের টাকা বাকি রাখলাম) -> negative amount in Baki (আমাদের দেনা)
  // - receivable (কাস্টমার পরে টাকা দেবে) -> positive amount in Baki (আমাদের পাওনা)
  let bakiId = '';
  if (dueFlag && bakiAmt > 0) {
    const signedBakiAmount = resolvedBakiType === 'payable' ? -bakiAmt : bakiAmt;
    const dueStr = validDueDate ? validDueDate.toLocaleDateString('bn-BD') : '';
    const noteParts = [
      resolvedBakiType === 'payable'
        ? `বিকাশ দেনা (আমি বাকি রেখেছি)`
        : `বিকাশ পাওনা (ব্যালেন্স দিয়েছি, পরে দিবে)`,
    ];
    if (targetAccount?.number || accountNumber) {
      noteParts.push(`সিম: ${targetAccount?.number || accountNumber}`);
    }
    if (dueStr) noteParts.push(`তারিখ: ${dueStr}`);

    const bakiDoc = await Baki.create({
      customerName: cleanCustName,
      customerPhone: cleanCustPhone,
      amount: signedBakiAmount,
      dueDate: validDueDate,
      note: noteParts.join(' • '),
      date: new Date(),
    });
    bakiId = String(bakiDoc._id);

    try {
      const existingCustomer = await Customer.findOne({
        name: new RegExp(`^${cleanCustName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
      });
      if (!existingCustomer) {
        await Customer.create({ name: cleanCustName, phone: cleanCustPhone });
      } else if (cleanCustPhone && !existingCustomer.phone) {
        existingCustomer.phone = cleanCustPhone;
        await existingCustomer.save();
      }
    } catch (_) {}
  }

  const t = await Bkash.create({
    bkashType: type === 'bundle_expense' ? 'personal' : bkashType,
    accountId: targetAccount ? targetAccount._id.toString() : '',
    accountNumber: targetAccount ? targetAccount.number : accountNumber,
    type,
    description,
    amount: amt,
    cashAmount: Number(cashAmount) || 0,
    ratePerThousand: Number(ratePerThousand) || 0,
    customerCharge: Number(customerCharge) || 0,
    ourCost: Number(ourCost) || 0,
    profit: calculatedProfit,
    balanceAfter,
    paymentSource,
    ref: ref || cleanCustPhone,
    isBaki: dueFlag && bakiAmt > 0,
    bakiType: dueFlag && bakiAmt > 0 ? resolvedBakiType : '',
    bakiAmount: dueFlag && bakiAmt > 0 ? bakiAmt : 0,
    customerName: dueFlag && bakiAmt > 0 ? cleanCustName : '',
    customerPhone: dueFlag && bakiAmt > 0 ? cleanCustPhone : '',
    dueDate: dueFlag && bakiAmt > 0 ? validDueDate : null,
    bakiId,
  });

  return NextResponse.json({ txn: t, account: targetAccount }, { status: 201 });
}

export async function DELETE(req) {
  if (!getSessionUserId()) return NextResponse.json({ error: 'অনুমতি নেই' }, { status: 401 });
  const { searchParams } = new URL(req.url);
  const id = searchParams.get('id');
  await connectDB();
  
  const txn = await Bkash.findById(id);
  if (txn && txn.accountId) {
    // Revert balance change on delete
    const account = await BkashAccount.findById(txn.accountId);
    if (account) {
      const isPlus = ['cust_cashout', 'agent_cashout', 'income', 'sale', 'b2b_receive', 'cashout', 'balance_in', 'b2b_cash_out'].includes(txn.type);
      const isMinus =
        ['self_cashout', 'cust_cashin', 'agent_cashin', 'expense', 'b2b_send', 'cashin', 'balance_out', 'b2b_cash_in'].includes(txn.type) ||
        (txn.type === 'bundle_expense' && txn.paymentSource !== 'cash');

      if (isPlus) account.balance = (account.balance || 0) - txn.amount;
      else if (isMinus) account.balance = (account.balance || 0) + txn.amount;
      await account.save();
    }
  }

  if (txn && txn.bakiId) {
    try {
      await Baki.findByIdAndDelete(txn.bakiId);
    } catch (_) {}
  }

  await Bkash.findByIdAndDelete(id);
  return NextResponse.json({ ok: true });
}
