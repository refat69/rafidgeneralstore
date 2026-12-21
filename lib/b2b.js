/**
 * Shared accounting helpers for bKash Partner (B2B) transactions.
 *
 * Business rules:
 * 1. Partner due = openingDue + sum(sent) + sum(expense) - sum(received).
 *    Standalone fare ('fare') NEVER changes partner due.
 * 2. Sending from a Personal SIM NEVER adds profit (already accounted for earlier).
 * 3. Sending from an Agent SIM adds `profit` to the shop's main profit.
 * 4. Partner-billed daily charge (type === 'expense') adds to partner due AND main profit.
 * 5. Fare / withdrawal cost (type === 'fare', or legacy sent.withdrawCost) is subtracted
 *    from daily & total main profit.
 */

export function buildAccountTypeMap(accounts = []) {
  const map = {};
  for (const acc of accounts) {
    if (acc && acc._id) {
      map[String(acc._id)] = acc.accountType || 'personal';
    }
  }
  return map;
}

export function resolveSentAccountType(txn, accountTypeMap = {}) {
  if (!txn) return 'personal';
  if (txn.ourAccountType === 'agent' || txn.ourAccountType === 'personal') {
    return txn.ourAccountType;
  }
  if (txn.ourAccountId && accountTypeMap[String(txn.ourAccountId)]) {
    return accountTypeMap[String(txn.ourAccountId)];
  }
  return '';
}

export function getB2BSendProfit(txn, accountTypeMap = {}) {
  if (!txn || txn.type !== 'sent') return 0;
  const accType = resolveSentAccountType(txn, accountTypeMap);
  // Personal SIM send NEVER adds profit
  if (accType === 'personal') return 0;
  // Agent SIM send adds profit (for legacy rows with unknown type, keep saved profit only if > 0)
  return Number(txn.profit) || 0;
}

export function getB2BFareCost(txn) {
  if (!txn) return 0;
  if (txn.type === 'fare') {
    return Number(txn.amount) || Number(txn.withdrawCost) || 0;
  }
  // Backward compatibility for older 'sent' entries that stored withdrawCost inline
  return Number(txn.withdrawCost) || 0;
}

export function summarizeB2BTransactions(txns = [], accountTypeMap = {}) {
  let totalSent = 0;
  let totalExpense = 0; // daily charge billed to partner (adds to due & profit)
  let totalReceived = 0;
  let agentProfit = 0; // profit ONLY from agent SIM sends
  let fareCost = 0; // withdrawal / transport fare (deducted from profit, NOT partner due)
  let fareBaseAmount = 0; // total base taka on which fare was calculated

  for (const t of txns) {
    if (t.type === 'sent') {
      totalSent += Number(t.amount) || 0;
      agentProfit += getB2BSendProfit(t, accountTypeMap);
      fareCost += Number(t.withdrawCost) || 0;
    } else if (t.type === 'expense') {
      totalExpense += Number(t.amount) || 0;
    } else if (t.type === 'received') {
      totalReceived += Number(t.amount) || 0;
    } else if (t.type === 'fare') {
      fareCost += getB2BFareCost(t);
      fareBaseAmount += Number(t.baseAmount) || 0;
    }
  }

  const netProfit = agentProfit + totalExpense - fareCost;

  return {
    totalSent,
    totalExpense,
    totalReceived,
    agentProfit,
    dailyCharge: totalExpense,
    fareCost,
    fareBaseAmount,
    netProfit,
  };
}
