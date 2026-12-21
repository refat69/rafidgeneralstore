import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { BkashPartner, BkashB2BTransaction, BkashAccount, Bkash } from '@/lib/models';
import { getSessionUserId } from '@/lib/auth';
import {
  buildAccountTypeMap,
  resolveSentAccountType,
  getB2BSendProfit,
  getB2BFareCost,
  summarizeB2BTransactions,
} from '@/lib/b2b';

export async function GET(req) {
  if (!getSessionUserId()) return NextResponse.json({ error: 'অনুমতি নেই' }, { status: 401 });
  await connectDB();

  const { searchParams } = new URL(req.url);
  const partnerId = searchParams.get('partnerId');

  const [partners, allTxns, accounts] = await Promise.all([
    BkashPartner.find().sort({ createdAt: -1 }).lean(),
    BkashB2BTransaction.find().sort({ date: -1 }).lean(),
    BkashAccount.find().sort({ createdAt: 1 }).lean(),
  ]);

  const accountTypeMap = buildAccountTypeMap(accounts);
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  // Enrich transactions with resolved accountType and effective profit/fareCost for display
  const enrichedTxns = allTxns.map((t) => {
    const resolvedType = t.type === 'sent' ? resolveSentAccountType(t, accountTypeMap) : '';
    return {
      ...t,
      resolvedAccountType: resolvedType,
      effectiveProfit: t.type === 'sent' ? getB2BSendProfit(t, accountTypeMap) : 0,
      effectiveFareCost: getB2BFareCost(t),
    };
  });

  // Compute stats per partner
  const enrichedPartners = partners.map((p) => {
    const pId = p._id.toString();
    const pTxns = allTxns.filter((t) => t.partnerId === pId);
    const openingDue = Number(p.openingDue) || 0;

    const pAll = summarizeB2BTransactions(pTxns, accountTypeMap);
    const currentDue = openingDue + pAll.totalSent + pAll.totalExpense - pAll.totalReceived;

    // Today's stats
    const todayTxns = pTxns.filter((t) => new Date(t.date) >= startOfToday);
    const pToday = summarizeB2BTransactions(todayTxns, accountTypeMap);
    const previousDue = currentDue - (pToday.totalSent + pToday.totalExpense - pToday.totalReceived);

    const lastTx = pTxns.length > 0 ? pTxns[0].date : p.createdAt || p.date;

    return {
      ...p,
      openingDue,
      totalSent: pAll.totalSent,
      totalExpense: pAll.totalExpense,
      totalReceived: pAll.totalReceived,
      totalAgentProfit: pAll.agentProfit,
      totalFare: pAll.fareCost,
      totalFareBase: pAll.fareBaseAmount,
      totalNetProfit: pAll.netProfit,
      currentDue,
      todaySent: pToday.totalSent,
      todayExpense: pToday.totalExpense,
      todayReceived: pToday.totalReceived,
      todayAgentProfit: pToday.agentProfit,
      todayFare: pToday.fareCost,
      todayFareBase: pToday.fareBaseAmount,
      todayNetProfit: pToday.netProfit,
      previousDue,
      txCount: pTxns.length,
      lastTx,
    };
  });

  // Filter transactions if partnerId is specified (include general fares if partnerId matches or empty)
  const filteredTxns = partnerId
    ? enrichedTxns.filter((t) => t.partnerId === partnerId || (t.type === 'fare' && !t.partnerId))
    : enrichedTxns;

  // Global summary
  const totalOpeningAll = partners.reduce((a, p) => a + (Number(p.openingDue) || 0), 0);
  const gAll = summarizeB2BTransactions(allTxns, accountTypeMap);
  const totalDueAll = totalOpeningAll + gAll.totalSent + gAll.totalExpense - gAll.totalReceived;

  const todayTxnsAll = allTxns.filter((t) => new Date(t.date) >= startOfToday);
  const gToday = summarizeB2BTransactions(todayTxnsAll, accountTypeMap);

  return NextResponse.json({
    partners: enrichedPartners,
    transactions: filteredTxns,
    accounts,
    summary: {
      totalOpening: totalOpeningAll,
      totalSent: gAll.totalSent,
      totalExpense: gAll.totalExpense,
      totalReceived: gAll.totalReceived,
      totalDue: totalDueAll,
      totalB2BDailyCharge: gAll.dailyCharge,
      totalB2BSendProfit: gAll.agentProfit,
      totalWithdrawCost: gAll.fareCost,
      totalFareBase: gAll.fareBaseAmount,
      totalB2BNetProfit: gAll.netProfit,
      todayB2BDailyCharge: gToday.dailyCharge,
      todayB2BSendProfit: gToday.agentProfit,
      todayWithdrawCost: gToday.fareCost,
      todayFareBase: gToday.fareBaseAmount,
      todayB2BNetProfit: gToday.netProfit,
      partnerCount: partners.length,
      txCount: allTxns.length,
    },
  });
}

export async function POST(req) {
  if (!getSessionUserId()) return NextResponse.json({ error: 'অনুমতি নেই' }, { status: 401 });
  await connectDB();

  const body = await req.json();
  const { action = 'add_transaction' } = body;

  // 1. Create Partner
  if (action === 'create_partner') {
    const { name, phone = '', openingDue = 0, bkashNumbers = [], bankDetails = '', notes = '' } = body;
    if (!name || !name.trim()) {
      return NextResponse.json({ error: 'পার্টনারের নাম আবশ্যক' }, { status: 400 });
    }

    let cleanNumbers = [];
    if (Array.isArray(bkashNumbers)) {
      cleanNumbers = bkashNumbers.map((n) => String(n).trim()).filter(Boolean);
    } else if (typeof bkashNumbers === 'string') {
      cleanNumbers = bkashNumbers.split(/[,;\s]+/).map((n) => n.trim()).filter(Boolean);
    }

    const partner = await BkashPartner.create({
      name: name.trim(),
      phone: phone.trim(),
      openingDue: Number(openingDue) || 0,
      bkashNumbers: cleanNumbers,
      bankDetails: bankDetails.trim(),
      notes: notes.trim(),
      date: new Date(),
    });

    return NextResponse.json({ partner }, { status: 201 });
  }

  // 2. Update Partner
  if (action === 'update_partner') {
    const { id, name, phone, openingDue, bkashNumbers, bankDetails, notes } = body;
    if (!id) return NextResponse.json({ error: 'পার্টনার আইডি প্রয়োজন' }, { status: 400 });

    let cleanNumbers = [];
    if (Array.isArray(bkashNumbers)) {
      cleanNumbers = bkashNumbers.map((n) => String(n).trim()).filter(Boolean);
    } else if (typeof bkashNumbers === 'string') {
      cleanNumbers = bkashNumbers.split(/[,;\s]+/).map((n) => n.trim()).filter(Boolean);
    }

    const updated = await BkashPartner.findByIdAndUpdate(
      id,
      {
        name: name ? name.trim() : undefined,
        phone: phone ? phone.trim() : undefined,
        openingDue: openingDue !== undefined ? Number(openingDue) || 0 : undefined,
        bkashNumbers: cleanNumbers.length > 0 ? cleanNumbers : undefined,
        bankDetails: bankDetails !== undefined ? bankDetails.trim() : undefined,
        notes: notes !== undefined ? notes.trim() : undefined,
      },
      { new: true }
    );

    return NextResponse.json({ partner: updated });
  }

  // 3. Add B2B Transaction (sent | received | expense | fare)
  if (action === 'add_transaction') {
    const {
      partnerId = '',
      type, // 'sent' | 'received' | 'expense' | 'fare'
      amount,
      targetBkashNumber = '',
      ourAccountId = '',
      ourAccountType = '',
      bankName = '',
      bankAccount = '',
      paymentMethod = 'bank',
      trxId = '',
      note = '',
      profit = 0,
      baseAmount = 0,
      withdrawCost = 0,
      costPerThousand = 2,
      date,
    } = body;

    if (!type || !['sent', 'received', 'expense', 'fare'].includes(type)) {
      return NextResponse.json({ error: 'লেনদেনের ধরণ সঠিক নয়' }, { status: 400 });
    }

    // Standalone Fare / Withdrawal Cost (টাকা তোলার ভাড়া / খরচ — পার্টনারের পাওনায় যোগ হবে না, মূল লাভ থেকে বাদ যাবে)
    if (type === 'fare') {
      const base = Math.max(0, Number(baseAmount) || 0);
      const rate = Math.max(0, Number(costPerThousand) || 0);
      const amt = Number(amount) || (base > 0 && rate > 0 ? Math.round((base * rate) / 1000) : 0);

      if (!amt || amt <= 0) {
        return NextResponse.json({ error: 'সঠিক ভাড়া / খরচের পরিমাণ দিন' }, { status: 400 });
      }

      let partner = null;
      let balanceAfter = 0;
      if (partnerId) {
        partner = await BkashPartner.findById(partnerId);
        if (partner) {
          const prevTxns = await BkashB2BTransaction.find({ partnerId }).lean();
          const prevSum = summarizeB2BTransactions(prevTxns);
          balanceAfter = (Number(partner.openingDue) || 0) + prevSum.totalSent + prevSum.totalExpense - prevSum.totalReceived;
        }
      }

      const tx = await BkashB2BTransaction.create({
        partnerId: partner ? partner._id.toString() : '',
        partnerName: partner ? partner.name : 'সাধারণ ভাড়া/খরচ',
        partnerPhone: partner ? (partner.phone || '') : '',
        type: 'fare',
        amount: amt,
        baseAmount: base,
        withdrawCost: amt,
        costPerThousand: rate,
        profit: 0,
        note: note ? note.trim() : 'টাকা তোলার ভাড়া / খরচ',
        balanceAfter,
        date: date ? new Date(date) : new Date(),
      });

      return NextResponse.json({ transaction: tx }, { status: 201 });
    }

    const amt = Number(amount) || 0;
    if (!partnerId) {
      return NextResponse.json({ error: 'পার্টনার নির্বাচন করুন' }, { status: 400 });
    }
    if (!amt || amt <= 0) {
      return NextResponse.json({ error: 'সঠিক টাকার পরিমাণ দিন' }, { status: 400 });
    }

    const partner = await BkashPartner.findById(partnerId);
    if (!partner) {
      return NextResponse.json({ error: 'পার্টনার পাওয়া যায়নি' }, { status: 404 });
    }

    // Auto append targetBkashNumber to partner's list if new
    if (type === 'sent' && targetBkashNumber && targetBkashNumber.trim()) {
      const cleanNum = targetBkashNumber.trim();
      const existing = partner.bkashNumbers || [];
      if (!existing.includes(cleanNum)) {
        partner.bkashNumbers = [...existing, cleanNum];
        await partner.save();
      }
    }

    // Auto save bankDetails if provided and partner didn't have it
    if (type === 'received' && bankName && !partner.bankDetails) {
      partner.bankDetails = `${bankName} ${bankAccount ? `(A/C: ${bankAccount})` : ''}`.trim();
      await partner.save();
    }

    // Resolve SIM account type & enforce Personal vs Agent profit rule
    let ourAccountNumber = '';
    let resolvedAccountType = ourAccountType === 'agent' ? 'agent' : 'personal';
    let linkedBkashTxId = '';

    if (type === 'sent' && ourAccountId) {
      const ourAcc = await BkashAccount.findById(ourAccountId);
      if (ourAcc) {
        ourAccountNumber = ourAcc.number;
        resolvedAccountType = ourAcc.accountType === 'agent' ? 'agent' : 'personal';
        ourAcc.balance = (ourAcc.balance || 0) - amt;
        await ourAcc.save();

        // Keep Bkash.profit = 0 here so profit is NEVER double-counted!
        // Agent B2B profit is counted exclusively from BkashB2BTransaction.profit.
        const bTx = await Bkash.create({
          bkashType: resolvedAccountType,
          accountId: ourAcc._id.toString(),
          accountNumber: ourAcc.number,
          type: 'b2b_send',
          description: `🤝 B2B বিকাশ পাঠানো (${resolvedAccountType === 'agent' ? 'এজেন্ট' : 'পার্সোনাল'}): ${partner.name} [${targetBkashNumber || 'নম্বর'}]`,
          amount: amt,
          cashAmount: 0,
          profit: 0,
          balanceAfter: ourAcc.balance,
          ref: partner._id.toString(),
          date: date ? new Date(date) : new Date(),
        });
        linkedBkashTxId = bTx._id.toString();
      }
    }

    // CRITICAL RULE:
    // Personal SIM send -> NO profit added (already accounted for earlier)
    // Agent SIM send -> profit IS added to main profit
    const savedProfit =
      type === 'sent' && resolvedAccountType === 'agent'
        ? Math.max(0, Number(profit) || 0)
        : 0;

    // Calculate new running balance for this partner
    const prevTxns = await BkashB2BTransaction.find({ partnerId }).lean();
    const prevSum = summarizeB2BTransactions(prevTxns);
    const prevDue = (Number(partner.openingDue) || 0) + prevSum.totalSent + prevSum.totalExpense - prevSum.totalReceived;

    let balanceAfter = prevDue;
    if (type === 'sent' || type === 'expense') {
      balanceAfter += amt;
    } else if (type === 'received') {
      balanceAfter -= amt;
    }

    const tx = await BkashB2BTransaction.create({
      partnerId,
      partnerName: partner.name,
      partnerPhone: partner.phone || '',
      type,
      amount: amt,
      targetBkashNumber: targetBkashNumber ? targetBkashNumber.trim() : '',
      ourAccountId: type === 'sent' ? ourAccountId : '',
      ourAccountNumber: type === 'sent' ? ourAccountNumber : '',
      ourAccountType: type === 'sent' ? resolvedAccountType : '',
      bankName: bankName ? bankName.trim() : '',
      bankAccount: bankAccount ? bankAccount.trim() : '',
      paymentMethod,
      trxId: trxId ? trxId.trim() : '',
      profit: savedProfit,
      baseAmount: Number(baseAmount) || 0,
      withdrawCost: type === 'sent' ? Math.max(0, Number(withdrawCost) || 0) : 0,
      costPerThousand: Number(costPerThousand) || 0,
      note: note ? note.trim() : (type === 'expense' ? 'দৈনিক খরচ বাবদ পাওনা' : ''),
      balanceAfter,
      ref: linkedBkashTxId,
      date: date ? new Date(date) : new Date(),
    });

    return NextResponse.json({ transaction: tx }, { status: 201 });
  }

  return NextResponse.json({ error: 'অজ্ঞাত অ্যাকশন' }, { status: 400 });
}

export async function DELETE(req) {
  if (!getSessionUserId()) return NextResponse.json({ error: 'অনুমতি নেই' }, { status: 401 });
  await connectDB();

  const { searchParams } = new URL(req.url);
  const txId = searchParams.get('id');
  const partnerId = searchParams.get('partnerId');

  // Delete individual transaction
  if (txId) {
    const tx = await BkashB2BTransaction.findById(txId);
    if (!tx) return NextResponse.json({ error: 'লেনদেন পাওয়া যায়নি' }, { status: 404 });

    // If it was sent from our SIM, revert SIM balance and delete linked Bkash record
    if (tx.type === 'sent' && tx.ourAccountId) {
      const ourAcc = await BkashAccount.findById(tx.ourAccountId);
      if (ourAcc) {
        ourAcc.balance = (ourAcc.balance || 0) + (tx.amount || 0);
        await ourAcc.save();
      }
      if (tx.ref) {
        try {
          await Bkash.findByIdAndDelete(tx.ref);
        } catch (_) {}
      }
    }

    await BkashB2BTransaction.findByIdAndDelete(txId);
    return NextResponse.json({ ok: true });
  }

  // Delete partner & all their transactions
  if (partnerId) {
    await Promise.all([
      BkashPartner.findByIdAndDelete(partnerId),
      BkashB2BTransaction.deleteMany({ partnerId }),
    ]);
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: 'আইডি প্রয়োজন' }, { status: 400 });
}
