import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { Sale, Bkash, BkashAccount, Expense, Recharge, StockLog, CashTransaction, BkashB2BTransaction } from '@/lib/models';
import { getSessionUserId } from '@/lib/auth';
import { buildAccountTypeMap, resolveSentAccountType, getB2BSendProfit, getB2BFareCost } from '@/lib/b2b';

export async function GET() {
  if (!getSessionUserId()) return NextResponse.json({ error: 'না' }, { status: 401 });
  await connectDB();

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  const [sales, bkashTx, bkashAccounts, expenses, recharges, stockLogs, cashTx, b2bTx] = await Promise.all([
    Sale.find().lean(),
    Bkash.find().lean(),
    BkashAccount.find().lean(),
    Expense.find().lean(),
    Recharge.find().lean(),
    StockLog.find().lean(),
    CashTransaction.find().lean(),
    BkashB2BTransaction.find().lean(),
  ]);

  const accountTypeMap = buildAccountTypeMap(bkashAccounts);

  const todaySales = sales.filter((s) => new Date(s.date) >= startOfToday);
  const todayBkash = bkashTx.filter((b) => new Date(b.date) >= startOfToday);
  const todayExpenses = expenses.filter((e) => new Date(e.date) >= startOfToday);
  const todayRecharges = recharges.filter((r) => new Date(r.date) >= startOfToday);
  const todayStockLogs = stockLogs.filter((s) => new Date(s.date) >= startOfToday);
  const todayCashTx = cashTx.filter((c) => new Date(c.date) >= startOfToday);
  const todayB2BTx = b2bTx
    .filter((b) => new Date(b.date) >= startOfToday)
    .map((t) => ({
      ...t,
      resolvedAccountType: t.type === 'sent' ? resolveSentAccountType(t, accountTypeMap) : '',
      effectiveProfit: t.type === 'sent' ? getB2BSendProfit(t, accountTypeMap) : 0,
      effectiveFareCost: getB2BFareCost(t),
    }));

  return NextResponse.json({
    sales: todaySales,
    bkash: todayBkash,
    expenses: todayExpenses,
    recharges: todayRecharges,
    stockLogs: todayStockLogs,
    cashTransactions: todayCashTx,
    b2bTransactions: todayB2BTx,
  });
}
