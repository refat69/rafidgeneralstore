import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { Product, Sale, Bkash, BkashAccount, Expense, Recharge, StockLog, BkashB2BTransaction } from '@/lib/models';
import { getSessionUserId } from '@/lib/auth';
import { buildAccountTypeMap, summarizeB2BTransactions } from '@/lib/b2b';

const BN_MONTHS = [
  'জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন',
  'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'
];

const BN_DAYS = [
  'রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার', 'শুক্রবার', 'শনিবার'
];

export async function GET(req) {
  if (!getSessionUserId()) return NextResponse.json({ error: 'অনুমতি নেই' }, { status: 401 });
  await connectDB();

  const { searchParams } = new URL(req.url);
  const now = new Date();

  // Get requested month or default to current month
  let monthParam = searchParams.get('month'); // Format: YYYY-MM
  let year = now.getFullYear();
  let monthNumber = now.getMonth() + 1; // 1-12

  if (monthParam && /^\d{4}-\d{2}$/.test(monthParam)) {
    const [y, m] = monthParam.split('-').map(Number);
    if (y >= 2020 && y <= 2035 && m >= 1 && m <= 12) {
      year = y;
      monthNumber = m;
    }
  }

  const selectedMonthStr = `${year}-${String(monthNumber).padStart(2, '0')}`;
  const selectedMonthName = `${BN_MONTHS[monthNumber - 1]} ${year}`;

  const startOfMonth = new Date(year, monthNumber - 1, 1, 0, 0, 0, 0);
  const daysInMonth = new Date(year, monthNumber, 0).getDate();
  const endOfMonth = new Date(year, monthNumber - 1, daysInMonth, 23, 59, 59, 999);

  // Fetch all transactions in that month in parallel
  const [products, sales, expenses, bkash, recharges, stockLogs, b2bTxns, bkashAccounts] = await Promise.all([
    Product.find().lean(),
    Sale.find({ date: { $gte: startOfMonth, $lte: endOfMonth } }).sort({ date: 1 }).lean(),
    Expense.find({ date: { $gte: startOfMonth, $lte: endOfMonth } }).sort({ date: 1 }).lean(),
    Bkash.find({ date: { $gte: startOfMonth, $lte: endOfMonth } }).sort({ date: 1 }).lean(),
    Recharge.find({ date: { $gte: startOfMonth, $lte: endOfMonth } }).sort({ date: 1 }).lean(),
    StockLog.find({ date: { $gte: startOfMonth, $lte: endOfMonth } }).sort({ date: 1 }).lean(),
    BkashB2BTransaction.find({ date: { $gte: startOfMonth, $lte: endOfMonth } }).sort({ date: 1 }).lean(),
    BkashAccount.find().lean(),
  ]);
  const b2bAccountTypeMap = buildAccountTypeMap(bkashAccounts);

  // Map products for fast buyPrice lookup
  const productMap = new Map();
  for (const p of products) {
    productMap.set(String(p._id), p);
  }

  // Pre-filter cash stock purchases
  const isCashStock = (l) => !l.isExistingStock && l.paidFromCash !== false && l.source !== 'existing_stock';

  // Build Day-by-Day Data
  const days = [];
  let monthlyProductSales = 0;
  let monthlyRechargeSales = 0;
  let monthlySalesProfit = 0;
  let monthlyRechargeProfit = 0;
  let monthlyBkashProfit = 0;
  let monthlyB2BProfit = 0;
  let monthlyB2BDailyCharge = 0;
  let monthlyB2BSendProfit = 0;
  let monthlyB2BWithdrawCost = 0;
  let monthlyExpenses = 0;
  let monthlyStockPurchases = 0;

  for (let d = 1; d <= daysInMonth; d++) {
    const dayDate = new Date(year, monthNumber - 1, d);
    const dayStart = new Date(year, monthNumber - 1, d, 0, 0, 0, 0);
    const dayEnd = new Date(year, monthNumber - 1, d, 23, 59, 59, 999);

    const isToday =
      now.getFullYear() === year &&
      now.getMonth() === monthNumber - 1 &&
      now.getDate() === d;

    const isFuture = dayDate > now;

    // Filter day's data
    const daySales = sales.filter((s) => {
      const dt = new Date(s.date);
      return dt >= dayStart && dt <= dayEnd;
    });

    const dayRecharges = recharges.filter((r) => {
      const dt = new Date(r.date);
      return dt >= dayStart && dt <= dayEnd;
    });

    const dayExpensesList = expenses.filter((e) => {
      const dt = new Date(e.date);
      return dt >= dayStart && dt <= dayEnd;
    });

    const dayBkashList = bkash.filter((t) => {
      const dt = new Date(t.date);
      return dt >= dayStart && dt <= dayEnd;
    });

    const dayStockList = stockLogs.filter((l) => {
      const dt = new Date(l.date);
      return dt >= dayStart && dt <= dayEnd && isCashStock(l);
    });

    const dayB2BList = b2bTxns.filter((t) => {
      const dt = new Date(t.date);
      return dt >= dayStart && dt <= dayEnd;
    });

    // 1. Sales & Gross Profit
    let dayProdSales = 0;
    let daySalesProfit = 0;

    for (const s of daySales) {
      dayProdSales += (s.totalAmount || 0);
      let saleProfit = 0;
      if (Array.isArray(s.items)) {
        for (const it of s.items) {
          const p = productMap.get(String(it.productId));
          const buyPrice = typeof it.buyPrice === 'number' && it.buyPrice > 0 ? it.buyPrice : (p?.buyPrice || 0);
          saleProfit += ((it.price - buyPrice) * (it.qty || 0));
        }
      }
      daySalesProfit += (saleProfit - (s.discount || 0));
    }

    // 2. Recharge
    const dayRechargeAmt = dayRecharges.reduce((a, r) => a + (r.amount || 0), 0);
    const dayRechargeCom = dayRecharges.reduce((a, r) => a + (r.commission || 0), 0);

    // 3. Bkash
    const dayBkashProf = dayBkashList.reduce((a, t) => a + (t.profit || 0), 0);

    // 4. B2B Partner Profit: (এজেন্ট সিমের লাভ + দৈনিক চার্জ) - ভাড়া/টাকা তোলার খরচ (পার্সোনাল সিমে লাভ ০)
    const dayB2BSum = summarizeB2BTransactions(dayB2BList, b2bAccountTypeMap);
    const dayB2BDailyCharge = dayB2BSum.dailyCharge;
    const dayB2BSendProfit = dayB2BSum.agentProfit;
    const dayB2BWithdrawCost = dayB2BSum.fareCost;
    const dayB2BProf = dayB2BSum.netProfit;

    // 5. Expense
    const dayExpAmt = dayExpensesList.reduce((a, e) => a + (e.amount || 0), 0);

    // 6. Stock Purchases
    const dayStockAmt = dayStockList.reduce((a, l) => a + ((l.qtyAdded || 0) * (l.buyPrice || 0)), 0);

    // Totals for day
    const dayTotSales = dayProdSales + dayRechargeAmt;
    const dayNetProfit = daySalesProfit + dayRechargeCom + dayBkashProf + dayB2BProf - dayExpAmt;

    // Accumulate to month
    monthlyProductSales += dayProdSales;
    monthlyRechargeSales += dayRechargeAmt;
    monthlySalesProfit += daySalesProfit;
    monthlyRechargeProfit += dayRechargeCom;
    monthlyBkashProfit += dayBkashProf;
    monthlyB2BProfit += dayB2BProf;
    monthlyB2BDailyCharge += dayB2BDailyCharge;
    monthlyB2BSendProfit += dayB2BSendProfit;
    monthlyB2BWithdrawCost += dayB2BWithdrawCost;
    monthlyExpenses += dayExpAmt;
    monthlyStockPurchases += dayStockAmt;

    days.push({
      day: d,
      dateStr: `${year}-${String(monthNumber).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
      dayName: BN_DAYS[dayDate.getDay()],
      isToday,
      isFuture,
      productSales: dayProdSales,
      rechargeSales: dayRechargeAmt,
      totalSales: dayTotSales,
      salesProfit: daySalesProfit,
      rechargeProfit: dayRechargeCom,
      bkashProfit: dayBkashProf,
      b2bProfit: dayB2BProf,
      b2bWithdrawCost: dayB2BWithdrawCost,
      b2bDailyCharge: dayB2BDailyCharge,
      expenses: dayExpAmt,
      stockPurchases: dayStockAmt,
      netProfit: dayNetProfit,
      salesCount: daySales.length,
      hasActivity: dayTotSales > 0 || dayExpAmt > 0 || dayStockAmt > 0 || dayBkashProf > 0 || dayB2BProf !== 0 || dayB2BWithdrawCost > 0,
    });
  }

  const monthlyTotalSales = monthlyProductSales + monthlyRechargeSales;
  const monthlyNetProfit = monthlySalesProfit + monthlyRechargeProfit + monthlyBkashProfit + monthlyB2BProfit - monthlyExpenses;

  // Generate list of months (past 12 months)
  const availableMonths = [];
  for (let i = 0; i < 12; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const y = d.getFullYear();
    const m = d.getMonth() + 1;
    availableMonths.push({
      value: `${y}-${String(m).padStart(2, '0')}`,
      label: `${BN_MONTHS[m - 1]} ${y}`,
    });
  }

  return NextResponse.json({
    month: selectedMonthStr,
    monthName: selectedMonthName,
    year,
    monthNumber,
    availableMonths,
    summary: {
      monthlyTotalSales,
      monthlyProductSales,
      monthlyRechargeSales,
      monthlySalesProfit,
      monthlyRechargeProfit,
      monthlyBkashProfit,
      monthlyB2BProfit,
      monthlyB2BDailyCharge,
      monthlyB2BSendProfit,
      monthlyB2BWithdrawCost,
      monthlyExpenses,
      monthlyStockPurchases,
      monthlyNetProfit,
      totalSalesCount: sales.length,
      totalRechargeCount: recharges.length,
      totalExpenseCount: expenses.length,
      totalB2BCount: b2bTxns.length,
    },
    days,
  });
}
