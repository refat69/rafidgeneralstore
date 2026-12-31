import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { CashTransaction, Sale, Expense, Bkash, Recharge, StockLog } from '@/lib/models';
import { getSessionUserId } from '@/lib/auth';

export async function GET() {
  if (!getSessionUserId()) return NextResponse.json({ error: 'অনুমতি নেই' }, { status: 401 });
  await connectDB();

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  const [cashTx, sales, expenses, bkash, recharges, stockLogs] = await Promise.all([
    CashTransaction.find().sort({ date: -1 }).limit(300).lean(),
    Sale.find().lean(),
    Expense.find().lean(),
    Bkash.find().lean(),
    Recharge.find().lean(),
    StockLog.find().lean(),
  ]);

  // ==========================================
  // DRAWER 1: বিকাশ ও পাইকারি মাল কেনার ক্যাশ (bKash & Capital Drawer)
  // নিয়ম: এই ক্যাশ কোনো আগের ডাটা জমিয়ে রাখবে না। প্রতিদিন কত টাকা বাড়ি থেকে আনা হলো তা দিয়ে শুরু হবে।
  // ==========================================
  const isHomeCapital = (t) =>
    t.type === 'in' &&
    (t.source === 'home_capital' || (t.category && (t.category.includes('বাড়ি') || t.category.includes('মূলধন'))));

  const capitalFromHome = cashTx.filter(isHomeCapital).reduce((a, t) => a + t.amount, 0);
  const todayCapitalFromHome = cashTx
    .filter((t) => isHomeCapital(t) && new Date(t.date) >= startOfToday)
    .reduce((a, t) => a + t.amount, 0);

  // bKash Cash In Received (কাস্টমার থেকে নগদ ক্যাশ গ্রহণ)
  const bkashCashIn = bkash
    .filter((t) => ['cust_cashin', 'agent_cashin', 'self_cashout', 'balance_out', 'b2b_cash_in'].includes(t.type))
    .reduce((a, t) => a + (typeof t.cashAmount === 'number' ? t.cashAmount : (t.cashAmount || t.amount)), 0);

  const todayBkashCashIn = bkash
    .filter((t) => ['cust_cashin', 'agent_cashin', 'self_cashout', 'balance_out', 'b2b_cash_in'].includes(t.type) && new Date(t.date) >= startOfToday)
    .reduce((a, t) => a + (typeof t.cashAmount === 'number' ? t.cashAmount : (t.cashAmount || t.amount)), 0);

  // bKash Cash Out Given (কাস্টমারকে নগদ ক্যাশ প্রদান)
  const bkashCashOut = bkash
    .filter((t) => ['cust_cashout', 'agent_cashout', 'balance_in', 'b2b_cash_out'].includes(t.type))
    .reduce((a, t) => a + (typeof t.cashAmount === 'number' ? t.cashAmount : (t.cashAmount || (t.amount - (t.profit || 0)))), 0);

  const todayBkashCashOut = bkash
    .filter((t) => ['cust_cashout', 'agent_cashout', 'balance_in', 'b2b_cash_out'].includes(t.type) && new Date(t.date) >= startOfToday)
    .reduce((a, t) => a + (typeof t.cashAmount === 'number' ? t.cashAmount : (t.cashAmount || (t.amount - (t.profit || 0)))), 0);

  // bKash Bundle purchased with cash
  const bundleCashOut = bkash
    .filter((t) => t.type === 'bundle_expense' && t.paymentSource === 'cash')
    .reduce((a, t) => a + t.amount, 0);

  const todayBundleCashOut = bkash
    .filter((t) => t.type === 'bundle_expense' && t.paymentSource === 'cash' && new Date(t.date) >= startOfToday)
    .reduce((a, t) => a + t.amount, 0);

  // Stock Purchases Cash (নতুন পাইকারি মাল কেনার নগদ খরচ - আগের স্টকে কমবে না)
  const isCashStock = (l) => !l.isExistingStock && l.paidFromCash !== false && l.source !== 'existing_stock';
  const stockPurchaseCash = stockLogs.filter(isCashStock).reduce((a, l) => a + (l.qtyAdded * l.buyPrice), 0);
  const todayStockPurchaseCash = stockLogs
    .filter((l) => isCashStock(l) && new Date(l.date) >= startOfToday)
    .reduce((a, l) => a + (l.qtyAdded * l.buyPrice), 0);

  // Pure bKash Separate Cash Cycle (বাড়ি থেকে আনা ক্যাশ -> ব্যালেন্স -> আবার ক্যাশ)
  // নিয়ম: প্রতিদিন নতুন করে আজকের আনা ক্যাশ দিয়ে শুরু হবে, আগের কোনো ডাটা ধরে রাখবে না।
  const bkashCashBalance = todayCapitalFromHome + todayBkashCashIn - todayBkashCashOut - todayBundleCashOut;

  // Drawer 1 Balance (bKash + wholesale purchases for Cash page):
  const drawer1Balance = bkashCashBalance - todayStockPurchaseCash;


  // ==========================================
  // DRAWER 2: দোকান বিক্রি ও ভাংতি ক্যাশ (Sales & Counter Drawer)
  // নিয়ম: পণ্য বিক্রি ও রিচার্জের টাকা। আগের দিনের ভাংতি টাকা থেকে শুরু হয়।
  // ==========================================
  // আগের ভাংতি ক্যাশ (Opening Change in sales drawer)
  const todayOpeningTx = cashTx.find((t) => t.source === 'sales_opening_cash' && new Date(t.date) >= startOfToday);
  const latestOpeningTx = cashTx.find((t) => t.source === 'sales_opening_cash');
  const openingSalesChange = todayOpeningTx ? todayOpeningTx.amount : (latestOpeningTx ? latestOpeningTx.amount : 0);

  // Cash from Sales (পণ্য বিক্রি থেকে নগদ জমা)
  const salesCash = sales
    .filter((s) => s.paymentMethod === 'cash' || s.paymentMethod === 'both')
    .reduce((a, s) => a + (s.paidAmount || 0), 0);

  const todaySalesCash = sales
    .filter((s) => (s.paymentMethod === 'cash' || s.paymentMethod === 'both') && new Date(s.date) >= startOfToday)
    .reduce((a, s) => a + (s.paidAmount || 0), 0);

  // Recharge Cash In (শুধু নগদে পাওয়া রিচার্জ টাকা; বাকি রিচার্জ ক্যাশবাক্সে যোগ হবে না)
  const getRechargeCash = (r) =>
    r.isBaki || typeof r.paidAmount === 'number'
      ? Number(r.paidAmount) || 0
      : Number(r.amount) || 0;
  const rechargeCash = recharges.reduce((a, r) => a + getRechargeCash(r), 0);
  const todayRechargeCash = recharges
    .filter((r) => new Date(r.date) >= startOfToday)
    .reduce((a, r) => a + getRechargeCash(r), 0);

  // Daily shop expenses in cash (দোকানের সাধারণ নগদ খরচ)
  const expensesCash = expenses
    .filter((e) => e.paymentMethod === 'cash')
    .reduce((a, e) => a + e.amount, 0);

  const todayExpensesCash = expenses
    .filter((e) => e.paymentMethod === 'cash' && new Date(e.date) >= startOfToday)
    .reduce((a, e) => a + e.amount, 0);

  // Cash Withdrawn to Home from Sales (বিক্রির টাকা বাড়ি পাঠানো / উত্তোলন)
  const isWithdrawnHome = (t) =>
    t.type === 'out' &&
    (t.source === 'withdraw_home' || t.source === 'withdraw_sales' || (t.category && (t.category.includes('বাড়ি') || t.category.includes('উত্তোলন'))));

  const withdrawnToHome = cashTx.filter(isWithdrawnHome).reduce((a, t) => a + t.amount, 0);
  const todayWithdrawnToHome = cashTx
    .filter((t) => isWithdrawnHome(t) && new Date(t.date) >= startOfToday)
    .reduce((a, t) => a + t.amount, 0);

  // Other manual in/out
  const otherIn = cashTx
    .filter((t) => t.type === 'in' && !isHomeCapital(t) && t.source !== 'sales_opening_cash')
    .reduce((a, t) => a + t.amount, 0);
  const todayOtherIn = cashTx
    .filter((t) => t.type === 'in' && !isHomeCapital(t) && t.source !== 'sales_opening_cash' && new Date(t.date) >= startOfToday)
    .reduce((a, t) => a + t.amount, 0);

  const otherOut = cashTx
    .filter((t) => t.type === 'out' && !isWithdrawnHome(t))
    .reduce((a, t) => a + t.amount, 0);
  const todayOtherOut = cashTx
    .filter((t) => t.type === 'out' && !isWithdrawnHome(t) && new Date(t.date) >= startOfToday)
    .reduce((a, t) => a + t.amount, 0);

  // Drawer 2 Balance:
  const drawer2Balance = openingSalesChange + todaySalesCash + todayRechargeCash + todayOtherIn - todayExpensesCash - todayWithdrawnToHome - todayOtherOut;

  // Total cash in hand across both drawers:
  const totalCashInHand = drawer1Balance + drawer2Balance;

  // All-time historical stats for reference
  const totalCashIn = capitalFromHome + otherIn + salesCash + rechargeCash + bkashCashIn + openingSalesChange;
  const totalCashOut = withdrawnToHome + otherOut + bkashCashOut + bundleCashOut + stockPurchaseCash + expensesCash;

  // Today totals
  const todayCashIn = todayCapitalFromHome + todaySalesCash + todayRechargeCash + todayBkashCashIn + todayOtherIn;
  const todayCashOut = todayBkashCashOut + todayBundleCashOut + todayStockPurchaseCash + todayExpensesCash + todayWithdrawnToHome + todayOtherOut;
  const todayNetCashFlow = todayCashIn - todayCashOut;

  return NextResponse.json({
    bkashDrawer: {
      name: 'বিকাশের আলাদা ক্যাশ (আজকের হিসাব)',
      todayCapital: todayCapitalFromHome,
      bkashCashIn: todayBkashCashIn,
      bkashCashOut: todayBkashCashOut,
      bundlePurchases: todayBundleCashOut,
      balance: bkashCashBalance,
    },
    drawer1: {
      name: 'বিকাশ ও মাল কেনার ক্যাশ',
      todayCapital: todayCapitalFromHome,
      bkashCashIn: todayBkashCashIn,
      bkashCashOut: todayBkashCashOut,
      stockPurchases: todayStockPurchaseCash,
      bundlePurchases: todayBundleCashOut,
      balance: drawer1Balance,
    },
    drawer2: {
      name: 'দোকান বিক্রি ও ভাংতি ক্যাশ',
      openingChange: openingSalesChange,
      todaySalesCash: todaySalesCash,
      todayRechargeCash: todayRechargeCash,
      todayExpensesCash: todayExpensesCash,
      todayWithdrawnHome: todayWithdrawnToHome,
      todayOtherIn,
      todayOtherOut,
      balance: drawer2Balance,
    },
    cashInHand: totalCashInHand,
    transactions: cashTx,
    summary: {
      cashInHand: totalCashInHand,
      drawer1Balance,
      drawer2Balance,
      capitalFromHome,
      openingSalesChange,
      withdrawnToHome,
      salesCash,
      rechargeCash,
      bkashCashIn,
      bkashCashOut,
      bundleCashOut,
      stockPurchaseCash,
      expensesCash,
      totalCashIn,
      totalCashOut,
    },
    today: {
      todayCapitalFromHome,
      openingSalesChange,
      todayWithdrawnToHome,
      todaySalesCash,
      todayRechargeCash,
      todayBkashCashIn,
      todayBkashCashOut,
      todayBundleCashOut,
      todayStockPurchaseCash,
      todayExpensesCash,
      todayCashIn,
      todayCashOut,
      todayNetCashFlow,
      drawer1Balance,
      drawer2Balance,
    },
  });
}

export async function POST(req) {
  if (!getSessionUserId()) return NextResponse.json({ error: 'অনুমতি নেই' }, { status: 401 });
  await connectDB();
  const body = await req.json();
  const { type = 'in', source = 'home_capital', category = 'মূলধন', amount, description = '', date } = body;

  const amt = Number(amount) || 0;
  if (!amt || amt <= 0) {
    return NextResponse.json({ error: 'সঠিক টাকার পরিমাণ দিন' }, { status: 400 });
  }

  const tx = await CashTransaction.create({
    type,
    source,
    category: category || (type === 'in' ? 'বাড়ি থেকে আনা ক্যাশ' : 'ক্যাশ উত্তোলন'),
    amount: amt,
    description: description.trim(),
    date: date ? new Date(date) : new Date(),
  });

  return NextResponse.json({ transaction: tx }, { status: 201 });
}

export async function PUT(req) {
  if (!getSessionUserId()) return NextResponse.json({ error: 'অনুমতি নেই' }, { status: 401 });
  await connectDB();
  const body = await req.json();
  const { id, amount, description, category, date, action } = body;

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  // Action: set_daily_home_capital (sets today's home cash directly — replaces any extra rows from today)
  if (action === 'set_daily_home_capital') {
    const amt = Number(amount);
    if (isNaN(amt) || amt < 0) {
      return NextResponse.json({ error: 'সঠিক টাকার পরিমাণ দিন' }, { status: 400 });
    }

    const todayHomeRows = await CashTransaction.find({
      type: 'in',
      source: 'home_capital',
      date: { $gte: startOfToday },
    }).sort({ date: -1 });

    if (todayHomeRows.length > 0) {
      const primary = todayHomeRows[0];
      primary.amount = amt;
      if (description !== undefined) primary.description = description.trim();
      await primary.save();

      // Remove any duplicate home_capital rows added earlier today so data never accumulates
      if (todayHomeRows.length > 1) {
        for (let i = 1; i < todayHomeRows.length; i++) {
          await CashTransaction.findByIdAndDelete(todayHomeRows[i]._id);
        }
      }

      return NextResponse.json({ transaction: primary, updated: true });
    } else {
      const newTx = await CashTransaction.create({
        type: 'in',
        source: 'home_capital',
        category: 'বাড়ি থেকে আনা (বিকাশ ক্যাশ)',
        amount: amt,
        description: description?.trim() || 'আজকে বাড়ি থেকে আনা ক্যাশ',
        date: new Date(),
      });
      return NextResponse.json({ transaction: newTx, created: true });
    }
  }

  // Action: set_sales_opening_cash (sets Drawer 2 opening change / previous remaining cash)
  if (action === 'set_sales_opening_cash') {
    const amt = Number(amount);
    if (isNaN(amt) || amt < 0) {
      return NextResponse.json({ error: 'সঠিক টাকার পরিমাণ দিন' }, { status: 400 });
    }

    const todayOpeningTx = await CashTransaction.findOne({
      source: 'sales_opening_cash',
      date: { $gte: startOfToday },
    });

    if (todayOpeningTx) {
      todayOpeningTx.amount = amt;
      if (description !== undefined) todayOpeningTx.description = description.trim();
      await todayOpeningTx.save();
      return NextResponse.json({ transaction: todayOpeningTx, updated: true });
    } else {
      const newTx = await CashTransaction.create({
        type: 'in',
        source: 'sales_opening_cash',
        category: 'দোকানের আগের ভাংতি ক্যাশ',
        amount: amt,
        description: description?.trim() || 'কাউন্টার ড্রয়ারে আগের ভাংতি ক্যাশ',
        date: new Date(),
      });
      return NextResponse.json({ transaction: newTx, created: true });
    }
  }

  // Action: withdraw_sales_cash (records sales cash taken home)
  if (action === 'withdraw_sales_cash') {
    const amt = Number(amount);
    if (isNaN(amt) || amt <= 0) {
      return NextResponse.json({ error: 'সঠিক টাকার পরিমাণ দিন' }, { status: 400 });
    }

    const newTx = await CashTransaction.create({
      type: 'out',
      source: 'withdraw_home',
      category: 'দোকানের বিক্রি থেকে বাড়ি নেওয়া',
      amount: amt,
      description: description?.trim() || 'আজকের বিক্রির ক্যাশ বাড়ি নেওয়া',
      date: new Date(),
    });
    return NextResponse.json({ transaction: newTx, created: true });
  }

  if (!id) {
    return NextResponse.json({ error: 'আইডি প্রয়োজন' }, { status: 400 });
  }

  const amt = Number(amount);
  if (isNaN(amt) || amt < 0) {
    return NextResponse.json({ error: 'সঠিক টাকার পরিমাণ দিন' }, { status: 400 });
  }

  const updateFields = { amount: amt };
  if (description !== undefined) updateFields.description = description.trim();
  if (category !== undefined) updateFields.category = category;
  if (date) updateFields.date = new Date(date);

  const updated = await CashTransaction.findByIdAndUpdate(id, updateFields, { new: true });
  if (!updated) {
    return NextResponse.json({ error: 'লেনদেন পাওয়া যায়নি' }, { status: 404 });
  }

  return NextResponse.json({ transaction: updated });
}

export async function DELETE(req) {
  if (!getSessionUserId()) return NextResponse.json({ error: 'অনুমতি নেই' }, { status: 401 });
  const { searchParams } = new URL(req.url);
  const id = searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'আইডি প্রয়োজন' }, { status: 400 });
  await connectDB();
  await CashTransaction.findByIdAndDelete(id);
  return NextResponse.json({ ok: true });
}
