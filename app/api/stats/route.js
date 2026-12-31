import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { Product, Sale, Baki, Bkash, BkashAccount, Expense, StockLog, Recharge, CashTransaction, BkashB2BTransaction, BkashPartner } from '@/lib/models';
import { getSessionUserId } from '@/lib/auth';
import { buildAccountTypeMap, summarizeB2BTransactions } from '@/lib/b2b';

export async function GET() {
  if (!getSessionUserId()) return NextResponse.json({ error: 'না' }, { status: 401 });
  await connectDB();

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  // Sales totals (দোকানের পণ্য বিক্রি)
  const salesAll = await Sale.find().lean();
  const todaySales = salesAll.filter((s) => new Date(s.date) >= startOfToday);
  const totalProductSales = salesAll.reduce((a, s) => a + s.totalAmount, 0);
  const todayProductSales = todaySales.reduce((a, s) => a + s.totalAmount, 0);
  const totalDue = salesAll.reduce((a, s) => a + s.dueAmount, 0);
  const todayDue = todaySales.reduce((a, s) => a + s.dueAmount, 0);

  // Recharge totals & profits (মোবাইল রিচার্জ মূল বিক্রির সাথেও যুক্ত হবে)
  const rechargesAll = await Recharge.find().lean();
  const todayRecharges = rechargesAll.filter((r) => new Date(r.date) >= startOfToday);
  const totalRechargeSales = rechargesAll.reduce((a, r) => a + (r.amount || 0), 0);
  const todayRechargeSales = todayRecharges.reduce((a, r) => a + (r.amount || 0), 0);
  const todayRechargeProfit = todayRecharges.reduce((a, r) => a + r.commission, 0);
  const rechargeProfitAll = rechargesAll.reduce((a, r) => a + r.commission, 0);

  // মূল মোট বিক্রি = পণ্য বিক্রি + মোবাইল রিচার্জ
  const totalSales = totalProductSales + totalRechargeSales;
  const todaySalesAmt = todayProductSales + todayRechargeSales;

  // bKash profits & accounts
  const bkashAll = await Bkash.find().lean();
  const bkashAccounts = await BkashAccount.find().lean();
  const todayBkash = bkashAll.filter((t) => new Date(t.date) >= startOfToday);
  const todayBkashProfit = todayBkash.reduce((a, t) => a + (t.profit || 0), 0);
  const bkashProfitAll = bkashAll.reduce((a, t) => a + (t.profit || 0), 0);

  let bkashBalance = 0;
  if (bkashAccounts.length > 0) {
    bkashBalance = bkashAccounts.reduce((a, acc) => a + (acc.balance || 0), 0);
  } else {
    const bkashIn = bkashAll.filter((t) => ['income', 'sale', 'cust_cashout', 'agent_cashout', 'b2b_receive', 'cashout'].includes(t.type)).reduce((a, t) => a + t.amount, 0);
    const bkashOut = bkashAll.filter((t) => ['expense', 'self_cashout', 'cust_cashin', 'agent_cashin', 'b2b_send', 'cashin'].includes(t.type) || (t.type === 'bundle_expense' && t.paymentSource !== 'cash')).reduce((a, t) => a + t.amount, 0);
    bkashBalance = bkashIn - bkashOut;
  }

  // Today's bkash in / out
  const todayBkashIn = bkashAll
    .filter((t) => ['income', 'sale', 'cust_cashout', 'agent_cashout', 'b2b_receive', 'cashout'].includes(t.type) && new Date(t.date) >= startOfToday)
    .reduce((a, t) => a + t.amount, 0);

  const todayBkashOut = bkashAll
    .filter((t) => (['expense', 'self_cashout', 'cust_cashin', 'agent_cashin', 'b2b_send', 'cashin'].includes(t.type) || (t.type === 'bundle_expense' && t.paymentSource !== 'cash')) && new Date(t.date) >= startOfToday)
    .reduce((a, t) => a + t.amount, 0);

  // Expense
  const expenses = await Expense.find().lean();
  const todayExpenses = expenses.filter((e) => new Date(e.date) >= startOfToday);
  const todayExpensesAmt = todayExpenses.reduce((a, e) => a + e.amount, 0);
  const totalExpense = expenses.reduce((a, e) => a + e.amount, 0);

  // bKash B2B Partner Transactions & Profit
  // Rule: Personal SIM send -> 0 profit; Agent SIM send -> profit added;
  // Daily partner charge ('expense') -> added to due & main profit;
  // Fare / withdraw cost ('fare' or legacy withdrawCost) -> deducted from main profit (NOT partner due).
  const [b2bTxns, b2bPartners] = await Promise.all([
    BkashB2BTransaction.find().lean(),
    BkashPartner.find().lean(),
  ]);
  const b2bAccountTypeMap = buildAccountTypeMap(bkashAccounts);
  const todayB2BTxns = b2bTxns.filter((t) => new Date(t.date) >= startOfToday);

  const todayB2BSum = summarizeB2BTransactions(todayB2BTxns, b2bAccountTypeMap);
  const totalB2BSum = summarizeB2BTransactions(b2bTxns, b2bAccountTypeMap);

  const todayB2BDailyCharge = todayB2BSum.dailyCharge;
  const todayB2BSendProfit = todayB2BSum.agentProfit;
  const todayB2BWithdrawCost = todayB2BSum.fareCost;
  const todayB2BProfit = todayB2BSum.netProfit;

  const totalB2BDailyCharge = totalB2BSum.dailyCharge;
  const totalB2BSendProfit = totalB2BSum.agentProfit;
  const totalB2BWithdrawCost = totalB2BSum.fareCost;
  const totalB2BProfit = totalB2BSum.netProfit;

  // Profit calculation (Main Profit / মূল লাভ)
  const todaySalesProfit = todaySales.reduce((acc, s) => {
    const saleItemsProfit = s.items.reduce((sum, it) => {
      return sum + ((it.price - (it.buyPrice || 0)) * it.qty);
    }, 0);
    return acc + saleItemsProfit - s.discount;
  }, 0);

  const grossProfitAll = salesAll.reduce((acc, s) => {
    const saleItemsProfit = s.items.reduce((sum, it) => {
      return sum + ((it.price - (it.buyPrice || 0)) * it.qty);
    }, 0);
    return acc + saleItemsProfit - s.discount;
  }, 0);

  const todayProfit = todaySalesProfit + todayRechargeProfit + todayBkashProfit + todayB2BProfit - todayExpensesAmt;
  const totalProfit = grossProfitAll + rechargeProfitAll + bkashProfitAll + totalB2BProfit - totalExpense;

  // Stock
  const products = await Product.find().lean();
  const stockValue = products.reduce((a, p) => a + p.stockQty * p.buyPrice, 0);
  const lowStock = products.filter((p) => p.stockQty <= p.lowStockAt);

  // Today's Stock Added (excluding existing/opening stock from cash reduction)
  const stockLogs = await StockLog.find().lean();
  const isCashStock = (l) => !l.isExistingStock && l.paidFromCash !== false && l.source !== 'existing_stock';
  const todayStockLogs = stockLogs.filter((log) => new Date(log.date) >= startOfToday);
  const todayStockAdded = todayStockLogs.filter(isCashStock).reduce((a, log) => a + (log.qtyAdded * log.buyPrice), 0);

  // Baki
  const bakiAll = await Baki.find().lean();
  const bakiOwe = bakiAll.filter((b) => b.amount > 0).reduce((a, b) => a + b.amount, 0); // পাওনা
  const bakiGiven = bakiAll.filter((b) => b.amount < 0).reduce((a, b) => a - b.amount, 0); // আমাদের দেনা

  // Two Cash Drawers calculation
  const cashTx = await CashTransaction.find().lean();
  const isHomeCapital = (t) =>
    t.type === 'in' &&
    (t.source === 'home_capital' || (t.category && (t.category.includes('বাড়ি') || t.category.includes('মূলধন'))));

  const capitalFromHome = cashTx.filter(isHomeCapital).reduce((a, t) => a + t.amount, 0);
  const todayCapitalFromHome = cashTx
    .filter((t) => isHomeCapital(t) && new Date(t.date) >= startOfToday)
    .reduce((a, t) => a + t.amount, 0);

  // Drawer 1: bKash & Wholesale Purchases Cash (Starts fresh with today's home capital)
  const todayBkashCashIn = bkashAll
    .filter((t) => ['cust_cashin', 'agent_cashin', 'self_cashout', 'balance_out', 'b2b_cash_in'].includes(t.type) && new Date(t.date) >= startOfToday)
    .reduce((a, t) => a + (typeof t.cashAmount === 'number' ? t.cashAmount : (t.cashAmount || t.amount)), 0);

  const todayBkashCashOut = bkashAll
    .filter((t) => ['cust_cashout', 'agent_cashout', 'balance_in', 'b2b_cash_out'].includes(t.type) && new Date(t.date) >= startOfToday)
    .reduce((a, t) => a + (typeof t.cashAmount === 'number' ? t.cashAmount : (t.cashAmount || (t.amount - (t.profit || 0)))), 0);

  const todayBundleCashOut = bkashAll
    .filter((t) => t.type === 'bundle_expense' && t.paymentSource === 'cash' && new Date(t.date) >= startOfToday)
    .reduce((a, t) => a + t.amount, 0);

  const drawer1Balance = todayCapitalFromHome + todayBkashCashIn - todayBkashCashOut - todayStockAdded - todayBundleCashOut;

  // Drawer 2: Sales & Counter Drawer (Starts from opening change)
  const todayOpeningTx = cashTx.find((t) => t.source === 'sales_opening_cash' && new Date(t.date) >= startOfToday);
  const latestOpeningTx = cashTx.find((t) => t.source === 'sales_opening_cash');
  const openingSalesChange = todayOpeningTx ? todayOpeningTx.amount : (latestOpeningTx ? latestOpeningTx.amount : 0);

  const todaySalesCash = todaySales
    .filter((s) => s.paymentMethod === 'cash' || s.paymentMethod === 'both')
    .reduce((a, s) => a + (s.paidAmount || 0), 0);

  const getRechargeCash = (r) =>
    r.isBaki || typeof r.paidAmount === 'number'
      ? Number(r.paidAmount) || 0
      : Number(r.amount) || 0;
  const todayRechargeCash = todayRecharges.reduce((a, r) => a + getRechargeCash(r), 0);

  const isWithdrawnHome = (t) =>
    t.type === 'out' &&
    (t.source === 'withdraw_home' || t.source === 'withdraw_sales' || (t.category && (t.category.includes('বাড়ি') || t.category.includes('উত্তোলন'))));

  const todayWithdrawnToHome = cashTx
    .filter((t) => isWithdrawnHome(t) && new Date(t.date) >= startOfToday)
    .reduce((a, t) => a + t.amount, 0);

  const drawer2Balance = openingSalesChange + todaySalesCash + todayRechargeCash - todayExpensesAmt - todayWithdrawnToHome;
  const cashInHand = drawer1Balance + drawer2Balance;

  // bKash B2B Partner Due (opening + sent + daily charge - received; fare never changes partner due)
  const b2bTotalOpening = b2bPartners.reduce((a, p) => a + (Number(p.openingDue) || 0), 0);
  const b2bCurrentDue = b2bTotalOpening + totalB2BSum.totalSent + totalB2BSum.totalExpense - totalB2BSum.totalReceived;

  return NextResponse.json({
    totalSales,
    todaySales: todaySalesAmt,
    totalProductSales,
    todayProductSales,
    totalRechargeSales,
    todayRechargeSales,
    totalDue,
    todayDue,
    stockValue,
    todayStockAdded,
    lowStockCount: lowStock.length,
    bakiOwe,
    bakiGiven,
    bkashBalance,
    todayBkashIn,
    todayBkashOut,
    totalExpense,
    productCount: products.length,
    todayProfit,
    totalProfit,
    cashInHand,
    drawer1Balance,
    drawer2Balance,
    todayCapitalFromHome,
    capitalFromHome,
    openingSalesChange,
    b2bCurrentDue,
    todayB2BProfit,
    totalB2BProfit,
    todayB2BDailyCharge,
    todayB2BSendProfit,
    todayB2BWithdrawCost,
    totalB2BDailyCharge,
    totalB2BSendProfit,
    totalB2BWithdrawCost,
  });
}
