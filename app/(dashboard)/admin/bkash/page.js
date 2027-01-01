'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { taka, num } from '@/lib/money';
import { toEnglishDigits } from '@/lib/messaging';
import toast from 'react-hot-toast';

export default function BkashPage() {
  const [txns, setTxns] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [totalBalance, setTotalBalance] = useState(0);

  // Profit stats
  const [stats, setStats] = useState({
    monthlyProfit: 0,
    monthlyGrossProfit: 0,
    monthlyBundleExpenses: 0,
    totalProfit: 0,
    totalGrossProfit: 0,
    totalBundleExpenses: 0,
  });

  // Separate daily bKash cash state (NO general shop cashbox & NO historical home cash accumulation)
  const [bkashDrawer, setBkashDrawer] = useState({
    todayCapital: 0,
    bkashCashIn: 0,
    bkashCashOut: 0,
    bundlePurchases: 0,
    balance: 0,
  });
  const [showAddCashModal, setShowAddCashModal] = useState(false);
  const [homeCashAmount, setHomeCashAmount] = useState('');
  const [homeCashDesc, setHomeCashDesc] = useState('আজকে বাড়ি থেকে আনা বিকাশ ক্যাশ');

  // Form Mode & Tab: 'personal' | 'agent' | 'bundle'
  const [bkashType, setBkashType] = useState('personal');
  const [selectedAccountId, setSelectedAccountId] = useState('');

  // Personal Transaction States: 2 simple options
  // 'in' = এক অ্যাকাউন্টে টাকা যোগ হবে (টাকা ঢুকবে / ব্যালেন্স বাড়বে)
  // 'out' = আর অ্যাকাউন্ট থেকে টাকা বের হবে (টাকা বের হবে / ব্যালেন্স কমবে)
  const [personalFlow, setPersonalFlow] = useState('in');

  // Option 1: অ্যাকাউন্টে টাকা যোগ হবে (Balance IN)
  const [inBaseAmount, setInBaseAmount] = useState(''); // মূল নগদ টাকা (e.g. 10000)
  const [inExpense, setInExpense] = useState(''); // খরচ / লাভ / চার্জ (e.g. 100)
  const [inTotalAmount, setInTotalAmount] = useState(''); // মোট অ্যাকাউন্টে যোগ হবে (10100)
  const [inGaveCash, setInGaveCash] = useState(true); // কাস্টমারকে নগদ ক্যাশ দিয়েছেন কি না
  const [inCustomerNumber, setInCustomerNumber] = useState(''); // কাস্টমার মোবাইল নম্বর
  const [inDesc, setInDesc] = useState('');
  // Personal IN Baki (আমি কাস্টমারের টাকা বাকি রাখলাম -> দেনা)
  const [inIsBaki, setInIsBaki] = useState(false);
  const [inPaidNow, setInPaidNow] = useState('');
  const [inCustName, setInCustName] = useState('');
  const [inCustPhone, setInCustPhone] = useState('');
  const [inDueDate, setInDueDate] = useState('');

  // Option 2: অ্যাকাউন্ট থেকে টাকা বের হবে (Balance OUT)
  const [outDigitalAmount, setOutDigitalAmount] = useState(''); // অ্যাকাউন্ট থেকে কাটা / পাঠানো টাকা (e.g. 5000)
  const [outProfit, setOutProfit] = useState(''); // আপনার লাভ / ফি (e.g. 10)
  const [outReceivedCash, setOutReceivedCash] = useState(''); // কাস্টমার থেকে নগদ ক্যাশ গ্রহণ (5010)
  const [outTookCash, setOutTookCash] = useState(true); // নগদ ক্যাশ ড্রয়ারে পেয়েছেন কি না
  const [outCustomerNumber, setOutCustomerNumber] = useState(''); // কাস্টমার মোবাইল নম্বর
  const [outDesc, setOutDesc] = useState('');
  // Personal OUT Baki (ব্যালেন্স দিলাম, কাস্টমার পরে দিবে -> পাওনা)
  const [outIsBaki, setOutIsBaki] = useState(false);
  const [outPaidNow, setOutPaidNow] = useState('');
  const [outCustName, setOutCustName] = useState('');
  const [outCustPhone, setOutCustPhone] = useState('');
  const [outDueDate, setOutDueDate] = useState('');

  // Agent Transaction States
  // agent types: 'agent_cashin' | 'agent_cashout'
  const [agentTxType, setAgentTxType] = useState('agent_cashin');
  const [agentAmount, setAgentAmount] = useState('');
  const [agentCommRate, setAgentCommRate] = useState('4.14'); // 4.14 tk per 1000
  const [agentCommAmount, setAgentCommAmount] = useState('');
  const [agentDesc, setAgentDesc] = useState('');
  // Agent Baki
  const [agentIsBaki, setAgentIsBaki] = useState(false);
  const [agentPaidNow, setAgentPaidNow] = useState('');
  const [agentCustName, setAgentCustName] = useState('');
  const [agentCustPhone, setAgentCustPhone] = useState('');
  const [agentDueDate, setAgentDueDate] = useState('');

  // B2B Cash Exchange States (Free: 0 profit, 0 loss)
  // 'in' = B2B ক্যাশ নিলাম (ক্যাশ ড্রয়ারে জমা, সিম থেকে ব্যালেন্স কাটা)
  // 'out' = B2B ক্যাশ দিলাম (ক্যাশ ড্রয়ার থেকে দেওয়া, সিমে ব্যালেন্স যোগ)
  const [b2bFlow, setB2bFlow] = useState('in');
  const [b2bAccountId, setB2bAccountId] = useState('');
  const [b2bAmount, setB2bAmount] = useState('');
  const [b2bPartnerName, setB2bPartnerName] = useState('');
  const [b2bDesc, setB2bDesc] = useState('');

  // Bundle Expense States
  const [bundleAccountId, setBundleAccountId] = useState('');
  const [bundleAmount, setBundleAmount] = useState('');
  const [bundlePaymentSource, setBundlePaymentSource] = useState('sim_balance'); // 'sim_balance' | 'cash'
  const [bundleDesc, setBundleDesc] = useState('সেন্ড মানি বান্ডেল প্যাক কেনা হলো');

  // Account Modal / Form state
  const [showAccModal, setShowAccModal] = useState(false);
  const [newAccName, setNewAccName] = useState('');
  const [newAccNumber, setNewAccNumber] = useState('');
  const [newAccType, setNewAccType] = useState('personal');
  const [newAccBalance, setNewAccBalance] = useState('0');

  // Account Edit Modal state (to edit bKash balance directly)
  const [editingAccount, setEditingAccount] = useState(null);
  const [editAccName, setEditAccName] = useState('');
  const [editAccNumber, setEditAccNumber] = useState('');
  const [editAccType, setEditAccType] = useState('personal');
  const [editAccBalance, setEditAccBalance] = useState('');

  // Daily Home Cash Edit Modal state
  const [showDailyHomeCashModal, setShowDailyHomeCashModal] = useState(false);
  const [dailyHomeCashAmount, setDailyHomeCashAmount] = useState('');
  const [dailyHomeCashDesc, setDailyHomeCashDesc] = useState('আজকে বাড়ি থেকে আনা ক্যাশ');

  // bKash Baki (কার থেকে কত পাই / আমার থেকে কে কত পায়) States
  const [rawBakiRecords, setRawBakiRecords] = useState([]);
  const [bakiFilter, setBakiFilter] = useState('all'); // 'all' | 'receivable' | 'payable'
  const [bakiSearch, setBakiSearch] = useState('');
  const [bakiShowAllShop, setBakiShowAllShop] = useState(false);
  const [bakiSettleModal, setBakiSettleModal] = useState({ open: false, item: null, amount: '' });
  const [showAddBakiModal, setShowAddBakiModal] = useState(false);
  const [newBakiType, setNewBakiType] = useState('receivable'); // 'receivable' | 'payable'
  const [newBakiName, setNewBakiName] = useState('');
  const [newBakiPhone, setNewBakiPhone] = useState('');
  const [newBakiAmount, setNewBakiAmount] = useState('');
  const [newBakiDueDate, setNewBakiDueDate] = useState('');
  const [newBakiNote, setNewBakiNote] = useState('');

  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  function loadData() {
    fetch('/api/bkash?t=' + Date.now())
      .then((r) => r.json())
      .then((d) => {
        setTxns(d.txns || []);
        setAccounts(d.accounts || []);
        setTotalBalance(d.balance || 0);
        setStats({
          monthlyProfit: d.monthlyProfit || 0,
          monthlyGrossProfit: d.monthlyGrossProfit || 0,
          monthlyBundleExpenses: d.monthlyBundleExpenses || 0,
          totalProfit: d.totalProfit || 0,
          totalGrossProfit: d.totalGrossProfit || 0,
          totalBundleExpenses: d.totalBundleExpenses || 0,
        });

        // Auto select first account if available
        if (d.accounts && d.accounts.length > 0) {
          const pers = d.accounts.find((a) => a.accountType === 'personal');
          if (pers && !selectedAccountId) {
            setSelectedAccountId(pers._id);
            setBundleAccountId(pers._id);
          } else if (!selectedAccountId) {
            setSelectedAccountId(d.accounts[0]._id);
            setBundleAccountId(d.accounts[0]._id);
          }
        }
      })
      .catch(() => {});

    fetch('/api/cash?t=' + Date.now())
      .then((r) => r.json())
      .then((d) => {
        if (d && d.bkashDrawer) {
          setBkashDrawer({
            todayCapital: d.bkashDrawer.todayCapital || 0,
            bkashCashIn: d.bkashDrawer.bkashCashIn || 0,
            bkashCashOut: d.bkashDrawer.bkashCashOut || 0,
            bundlePurchases: d.bkashDrawer.bundlePurchases || 0,
            balance: d.bkashDrawer.balance || 0,
          });
        }
      })
      .catch(() => {});

    fetch('/api/baki?t=' + Date.now())
      .then((r) => r.json())
      .then((d) => {
        const list = d.baki || [];
        const flattened = [];
        for (const group of list) {
          if (Array.isArray(group.records) && group.records.length > 0) {
            for (const rec of group.records) {
              flattened.push(rec);
            }
          } else {
            flattened.push(group);
          }
        }
        setRawBakiRecords(flattened);
      })
      .catch(() => {});
  }

  // Quick Add Capital From Home directly from bKash page
  async function handleAddHomeCash(e) {
    e.preventDefault();
    const amt = Number(homeCashAmount);
    if (!amt || amt <= 0) {
      toast.error('সঠিক টাকার পরিমাণ লিখুন');
      return;
    }
    setLoading(true);
    const res = await fetch('/api/cash', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'in',
        source: 'home_capital',
        category: 'বাড়ি থেকে আনা (বিকাশ ও মাল কেনা)',
        amount: amt,
        description: homeCashDesc.trim() || 'বিকাশ ও মাল রাখার জন্য বাড়ি থেকে আনা ক্যাশ',
      }),
    });
    setLoading(false);
    if (!res.ok) {
      toast.error('ক্যাশ জমা করতে সমস্যা হয়েছে');
      return;
    }
    toast.success('✅ বাড়ি থেকে আনা ক্যাশ সফলভাবে ক্যাশবাক্সে জমা হয়েছে!');
    setShowAddCashModal(false);
    setHomeCashAmount('');
    loadData();
  }

  // Option 1: অ্যাকাউন্টে টাকা যোগ হবে (Balance IN) Handlers
  const handleInBaseChange = (val) => {
    setInBaseAmount(val);
    const base = Number(val) || 0;
    const exp = Number(inExpense) || 0;
    const total = base + exp;
    setInTotalAmount(total > 0 ? String(total) : '');
  };

  const handleInExpenseChange = (val) => {
    setInExpense(val);
    const base = Number(inBaseAmount) || 0;
    const exp = Number(val) || 0;
    const total = base + exp;
    setInTotalAmount(total > 0 ? String(total) : '');
  };

  const handleInTotalChange = (val) => {
    setInTotalAmount(val);
    const total = Number(val) || 0;
    const base = Number(inBaseAmount) || 0;
    if (base > 0 && total >= base) {
      setInExpense(String(total - base));
    }
  };

  const setQuickInExpense = (amt) => {
    setInExpense(String(amt));
    const base = Number(inBaseAmount) || 0;
    const total = base + amt;
    setInTotalAmount(total > 0 ? String(total) : '');
  };

  // Option 2: অ্যাকাউন্ট থেকে টাকা বের হবে (Balance OUT) Handlers
  const handleOutDigitalChange = (val) => {
    setOutDigitalAmount(val);
    const digital = Number(val) || 0;
    const fee = Number(outProfit) || 0;
    const cash = digital + fee;
    setOutReceivedCash(cash > 0 ? String(cash) : '');
  };

  const handleOutProfitChange = (val) => {
    setOutProfit(val);
    const digital = Number(outDigitalAmount) || 0;
    const fee = Number(val) || 0;
    const cash = digital + fee;
    setOutReceivedCash(cash > 0 ? String(cash) : '');
  };

  const handleOutReceivedCashChange = (val) => {
    setOutReceivedCash(val);
    const cash = Number(val) || 0;
    const digital = Number(outDigitalAmount) || 0;
    if (digital > 0 && cash >= digital) {
      setOutProfit(String(cash - digital));
    }
  };

  const setQuickOutProfit = (amt) => {
    setOutProfit(String(amt));
    const digital = Number(outDigitalAmount) || 0;
    const cash = digital + amt;
    setOutReceivedCash(cash > 0 ? String(cash) : '');
  };

  // Agent Commission calculations
  useEffect(() => {
    const amt = Number(agentAmount) || 0;
    const rate = Number(agentCommRate) || 0;
    const comm = ((amt / 1000) * rate).toFixed(2);
    setAgentCommAmount(comm);
    if (agentTxType === 'agent_cashin') {
      setAgentDesc('এজেন্ট ক্যাশ-ইন (কমিশন অর্জিত)');
    } else if (agentTxType === 'agent_cashout') {
      setAgentDesc('এজেন্ট ক্যাশ-আউট (কমিশন অর্জিত)');
    }
  }, [agentAmount, agentCommRate, agentTxType]);

  async function handleAddAccount(e) {
    e.preventDefault();
    if (!newAccNumber.trim()) {
      toast.error('মোবাইল নম্বর লিখুন');
      return;
    }
    setLoading(true);
    const res = await fetch('/api/bkash/accounts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: newAccName.trim(),
        number: newAccNumber.trim(),
        accountType: newAccType,
        balance: Number(newAccBalance) || 0,
      }),
    });
    setLoading(false);
    if (!res.ok) {
      toast.error('অ্যাকাউন্ট যোগ করতে সমস্যা হয়েছে');
      return;
    }
    toast.success('✅ বিকাশ নম্বর সফলভাবে যোগ হয়েছে');
    setShowAccModal(false);
    setNewAccName('');
    setNewAccNumber('');
    setNewAccBalance('0');
    loadData();
  }

  function openEditAccountModal(acc) {
    if (!acc) return;
    setEditingAccount(acc);
    setEditAccName(acc.name || '');
    setEditAccNumber(acc.number || '');
    setEditAccType(acc.accountType || 'personal');
    setEditAccBalance(String(acc.balance !== undefined ? acc.balance : ''));
  }

  async function handleUpdateAccount(e) {
    e.preventDefault();
    if (!editingAccount) return;
    if (!editAccNumber.trim()) {
      toast.error('মোবাইল নম্বর লিখুন');
      return;
    }
    setLoading(true);
    const res = await fetch('/api/bkash/accounts', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: editingAccount._id,
        name: editAccName.trim(),
        number: editAccNumber.trim(),
        accountType: editAccType,
        balance: Number(editAccBalance) || 0,
      }),
    });
    setLoading(false);
    if (!res.ok) {
      toast.error('বিকাশ ব্যালেন্স আপডেট করতে সমস্যা হয়েছে');
      return;
    }
    toast.success('✅ বিকাশ ব্যালেন্স সফলভাবে আপডেট হয়েছে!');
    setEditingAccount(null);
    loadData();
  }

  function openDailyHomeCashModal() {
    setDailyHomeCashAmount(bkashDrawer.todayCapital > 0 ? String(bkashDrawer.todayCapital) : '');
    setDailyHomeCashDesc('আজকে বাড়ি থেকে আনা বিকাশ ক্যাশ');
    setShowDailyHomeCashModal(true);
  }

  async function handleSaveDailyHomeCash(e) {
    e.preventDefault();
    const amt = Number(dailyHomeCashAmount);
    if (isNaN(amt) || amt < 0) {
      toast.error('সঠিক টাকার পরিমাণ লিখুন');
      return;
    }
    setLoading(true);
    const res = await fetch('/api/cash', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'set_daily_home_capital',
        amount: amt,
        description: dailyHomeCashDesc.trim() || 'আজকে বাড়ি থেকে আনা ক্যাশ',
      }),
    });
    setLoading(false);
    if (!res.ok) {
      toast.error('বাড়ি থেকে আনা ক্যাশ আপডেট করতে সমস্যা হয়েছে');
      return;
    }
    toast.success('✅ আজকের বাড়ি থেকে আনা ক্যাশ সফলভাবে আপডেট হয়েছে!');
    setShowDailyHomeCashModal(false);
    loadData();
  }

  // Submit Personal Transaction: 2 clear flows
  async function submitPersonalTx(e) {
    e.preventDefault();
    const isFlowIn = personalFlow === 'in';
    const selectedAcc = accounts.find((a) => a._id === selectedAccountId);

    if (isFlowIn) {
      // 🟢 Option 1: অ্যাকাউন্টে টাকা যোগ হবে (টাকা ঢুকবে / ব্যালেন্স বাড়বে)
      const base = Number(inBaseAmount) || 0;
      const expense = Number(inExpense) || 0;
      const totalDigital = Number(inTotalAmount) || (base + expense);

      if (!totalDigital || totalDigital <= 0) {
        toast.error('সঠিক টাকার পরিমাণ লিখুন');
        return;
      }

      const paidNowNum = inIsBaki ? (inPaidNow !== '' ? Math.max(0, Number(inPaidNow) || 0) : 0) : (inGaveCash ? base : 0);
      const actualCashGiven = inIsBaki ? Math.min(base, paidNowNum) : (inGaveCash ? base : 0);
      const bakiDueAmt = inIsBaki ? Math.max(0, base - actualCashGiven) : 0;
      const cleanName = inCustName.trim();
      const cleanPhone = (inCustPhone || inCustomerNumber).trim();

      if (inIsBaki && bakiDueAmt > 0) {
        if (!cleanName || !cleanPhone) {
          toast.error('বাকি রাখতে গ্রাহকের নাম এবং মোবাইল নম্বর অবশ্যই দিন!');
          return;
        }
      }

      setLoading(true);
      const res = await fetch('/api/bkash', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bkashType: 'personal',
          accountId: selectedAccountId,
          accountNumber: selectedAcc ? selectedAcc.number : '',
          type: 'balance_in',
          description:
            inDesc.trim() ||
            `অ্যাকাউন্টে টাকা যোগ${inCustomerNumber ? ` [${inCustomerNumber}]` : ''} (সিমে +${taka(totalDigital)}, ক্যাশ দেওয়া -${taka(actualCashGiven)}${bakiDueAmt > 0 ? `, আমি দেনা ${taka(bakiDueAmt)}` : ''}${expense > 0 ? `, লাভ +${taka(expense)}` : ''})`,
          amount: totalDigital, // Digital balance added to SIM (মূল টাকা + খরচ)
          cashAmount: actualCashGiven, // Only actual physical cash given NOW
          customerCharge: expense,
          profit: expense,
          ref: cleanPhone,
          isBaki: inIsBaki && bakiDueAmt > 0,
          bakiType: 'payable', // আমি কাস্টমারের টাকা বাকি রাখলাম (দেনা)
          bakiAmount: bakiDueAmt,
          customerName: cleanName,
          customerPhone: cleanPhone,
          dueDate: inDueDate || '',
        }),
      });
      const data = await res.json();
      setLoading(false);
      if (!res.ok) {
        toast.error(data.error || 'লেনদেন সংরক্ষণ করতে সমস্যা হয়েছে');
        return;
      }
      toast.success(
        inIsBaki && bakiDueAmt > 0
          ? `✅ ব্যালেন্স যোগ হয়েছে ও বাকি খাতায় দেনা (${taka(bakiDueAmt)}) লেখা হয়েছে!`
          : '✅ বিকাশ অ্যাকাউন্টে টাকা সফলভাবে যোগ হয়েছে!'
      );
      setInBaseAmount('');
      setInExpense('');
      setInTotalAmount('');
      setInCustomerNumber('');
      setInDesc('');
      setInIsBaki(false);
      setInPaidNow('');
      setInCustName('');
      setInCustPhone('');
      setInDueDate('');
      loadData();
    } else {
      // 🔴 Option 2: অ্যাকাউন্ট থেকে টাকা বের হবে (টাকা বের হবে / ব্যালেন্স কমবে)
      const digital = Number(outDigitalAmount) || 0;
      const profit = Number(outProfit) || 0;
      const cashReceived = Number(outReceivedCash) || (digital + profit);

      if (!digital || digital <= 0) {
        toast.error('সঠিক টাকার পরিমাণ লিখুন');
        return;
      }

      const paidNowNum = outIsBaki ? (outPaidNow !== '' ? Math.max(0, Number(outPaidNow) || 0) : 0) : (outTookCash ? cashReceived : 0);
      const actualCashReceived = outIsBaki ? Math.min(cashReceived, paidNowNum) : (outTookCash ? cashReceived : 0);
      const bakiDueAmt = outIsBaki ? Math.max(0, cashReceived - actualCashReceived) : 0;
      const cleanName = outCustName.trim();
      const cleanPhone = (outCustPhone || outCustomerNumber).trim();

      if (outIsBaki && bakiDueAmt > 0) {
        if (!cleanName || !cleanPhone) {
          toast.error('বাকি দিতে গ্রাহকের নাম এবং মোবাইল নম্বর অবশ্যই দিন!');
          return;
        }
      }

      setLoading(true);
      const res = await fetch('/api/bkash', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bkashType: 'personal',
          accountId: selectedAccountId,
          accountNumber: selectedAcc ? selectedAcc.number : '',
          type: 'balance_out',
          description:
            outDesc.trim() ||
            `অ্যাকাউন্ট থেকে টাকা বের${outCustomerNumber ? ` [${outCustomerNumber}]` : ''} (সিমে -${taka(digital)}, ক্যাশ গ্রহণ +${taka(actualCashReceived)}${bakiDueAmt > 0 ? `, পাওনা বাকি ${taka(bakiDueAmt)}` : ''}${profit > 0 ? `, লাভ +${taka(profit)}` : ''})`,
          amount: digital, // Digital balance deducted from SIM
          cashAmount: actualCashReceived, // Only actual cash received NOW
          customerCharge: profit,
          profit: profit,
          ref: cleanPhone,
          isBaki: outIsBaki && bakiDueAmt > 0,
          bakiType: 'receivable', // ব্যালেন্স দিলাম, কাস্টমার পরে দিবে (পাওনা)
          bakiAmount: bakiDueAmt,
          customerName: cleanName,
          customerPhone: cleanPhone,
          dueDate: outDueDate || '',
        }),
      });
      const data = await res.json();
      setLoading(false);
      if (!res.ok) {
        toast.error(data.error || 'লেনদেন সংরক্ষণ করতে সমস্যা হয়েছে');
        return;
      }
      toast.success(
        outIsBaki && bakiDueAmt > 0
          ? `✅ ব্যালেন্স পাঠানো হয়েছে ও বাকি খাতায় পাওনা (${taka(bakiDueAmt)}) লেখা হয়েছে!`
          : '✅ বিকাশ অ্যাকাউন্ট থেকে টাকা সফলভাবে বের করা হয়েছে!'
      );
      setOutDigitalAmount('');
      setOutProfit('');
      setOutReceivedCash('');
      setOutCustomerNumber('');
      setOutDesc('');
      setOutIsBaki(false);
      setOutPaidNow('');
      setOutCustName('');
      setOutCustPhone('');
      setOutDueDate('');
      loadData();
    }
  }

  async function submitAgentTx(e) {
    e.preventDefault();
    if (!agentAmount || Number(agentAmount) <= 0) {
      toast.error('সঠিক পরিমাণ লিখুন');
      return;
    }

    const selectedAcc = accounts.find((a) => a._id === selectedAccountId);
    const amt = Number(agentAmount);
    const profit = Number(agentCommAmount) || 0;
    const isAgentOut = agentTxType === 'agent_cashout'; // cashout = আমি বাকি রাখলাম (দেনা), cashin = কাস্টমার পরে দেবে (পাওনা)
    const paidNowNum = agentIsBaki ? (agentPaidNow !== '' ? Math.max(0, Number(agentPaidNow) || 0) : 0) : amt;
    const actualCash = agentIsBaki ? Math.min(amt, paidNowNum) : amt;
    const bakiDueAmt = agentIsBaki ? Math.max(0, amt - actualCash) : 0;
    const cleanName = agentCustName.trim();
    const cleanPhone = agentCustPhone.trim();

    if (agentIsBaki && bakiDueAmt > 0) {
      if (!cleanName || !cleanPhone) {
        toast.error('বাকির হিসাব রাখতে গ্রাহকের নাম এবং মোবাইল নম্বর অবশ্যই দিন!');
        return;
      }
    }

    setLoading(true);
    const res = await fetch('/api/bkash', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        bkashType: 'agent',
        accountId: selectedAccountId,
        accountNumber: selectedAcc ? selectedAcc.number : '',
        type: agentTxType,
        description: agentDesc || (isAgentOut ? 'এজেন্ট ক্যাশ-আউট' : 'এজেন্ট ক্যাশ-ইন'),
        amount: amt,
        cashAmount: actualCash,
        customerCharge: 0,
        profit: profit,
        isBaki: agentIsBaki && bakiDueAmt > 0,
        bakiType: isAgentOut ? 'payable' : 'receivable',
        bakiAmount: bakiDueAmt,
        customerName: cleanName,
        customerPhone: cleanPhone,
        dueDate: agentDueDate || '',
        ref: cleanPhone,
      }),
    });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) {
      toast.error(data.error || 'এজেন্ট লেনদেন সংরক্ষণ করতে সমস্যা হয়েছে');
      return;
    }
    toast.success(
      agentIsBaki && bakiDueAmt > 0
        ? `✅ এজেন্ট লেনদেন ও বাকি খাতায় ${isAgentOut ? 'দেনা' : 'পাওনা'} (${taka(bakiDueAmt)}) যোগ হয়েছে!`
        : '✅ এজেন্ট লেনদেন সফল হয়েছে!'
    );
    setAgentAmount('');
    setAgentDesc('');
    setAgentIsBaki(false);
    setAgentPaidNow('');
    setAgentCustName('');
    setAgentCustPhone('');
    setAgentDueDate('');
    loadData();
  }

  // Submit B2B Cash Exchange (Free: 0 profit, 0 loss)
  async function submitB2bTx(e) {
    e.preventDefault();
    const amt = Number(b2bAmount);
    if (!amt || amt <= 0) {
      toast.error('সঠিক টাকার পরিমাণ লিখুন');
      return;
    }
    const accId = b2bAccountId || selectedAccountId;
    const targetAcc = accounts.find((a) => a._id === accId);
    if (!targetAcc) {
      toast.error('বিকাশ নম্বর নির্বাচন করুন');
      return;
    }

    const isTakeCash = b2bFlow === 'in';
    const txType = isTakeCash ? 'b2b_cash_in' : 'b2b_cash_out';

    setLoading(true);
    const res = await fetch('/api/bkash', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        bkashType: 'b2b',
        accountId: targetAcc._id,
        accountNumber: targetAcc.number,
        type: txType,
        description:
          b2bDesc.trim() ||
          (isTakeCash
            ? `B2B ক্যাশ গ্রহণ${b2bPartnerName ? ` [${b2bPartnerName}]` : ''} (ক্যাশ জমা +${taka(amt)}, ব্যালেন্স কাটা -${taka(amt)}, ফ্রি)`
            : `B2B ক্যাশ প্রদান${b2bPartnerName ? ` [${b2bPartnerName}]` : ''} (ক্যাশ দেওয়া -${taka(amt)}, ব্যালেন্স যোগ +${taka(amt)}, ফ্রি)`),
        amount: amt,
        cashAmount: amt,
        customerCharge: 0,
        profit: 0, // 0 profit, 0 loss! FREE!
        ref: b2bPartnerName.trim(),
      }),
    });
    setLoading(false);
    if (!res.ok) {
      toast.error('B2B লেনদেন সংরক্ষণ করতে সমস্যা হয়েছে');
      return;
    }
    toast.success(isTakeCash ? '✅ B2B ক্যাশ গ্রহণ সফলভাবে সম্পন্ন হয়েছে!' : '✅ B2B ক্যাশ প্রদান সফলভাবে সম্পন্ন হয়েছে!');
    setB2bAmount('');
    setB2bPartnerName('');
    setB2bDesc('');
    loadData();
  }

  async function submitBundleTx(e) {
    e.preventDefault();
    const amt = Number(bundleAmount);
    if (!amt || amt <= 0) {
      toast.error('বান্ডেলের সঠিক খরচ লিখুন');
      return;
    }
    if (!bundleAccountId) {
      toast.error('যে সিমের জন্য বান্ডেল কিনেছেন সেটি নির্বাচন করুন');
      return;
    }

    const targetAcc = accounts.find((a) => a._id === bundleAccountId);

    setLoading(true);
    const res = await fetch('/api/bkash', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        bkashType: 'personal',
        accountId: bundleAccountId,
        accountNumber: targetAcc ? targetAcc.number : '',
        type: 'bundle_expense',
        description: `[${targetAcc ? targetAcc.number : 'সিম'}] সেন্ড মানি বান্ডেল ক্রয় (${bundleDesc.trim() || 'বান্ডেল প্যাক'})`,
        amount: amt,
        cashAmount: bundlePaymentSource === 'cash' ? amt : 0,
        profit: -amt, // negatively impacts profit
        paymentSource: bundlePaymentSource,
      }),
    });
    setLoading(false);
    if (!res.ok) {
      toast.error('বান্ডেল খরচ সংরক্ষণ করতে সমস্যা হয়েছে');
      return;
    }
    toast.success('✅ সেন্ড মানি বান্ডেল খরচ সংরক্ষিত হয়েছে এবং নিট লাভ থেকে বিয়োগ হয়েছে!');
    setBundleAmount('');
    loadData();
  }

  async function handleDeleteTx(id) {
    if (!confirm('লেনদেনটি মুছে ফেলবেন? এটি সম্পর্কিত ব্যালেন্সও পূর্বের অবস্থায় ফিরে যাবে।')) return;
    await fetch(`/api/bkash?id=${id}`, { method: 'DELETE' });
    toast.success('লেনদেন মুছে ফেলা হয়েছে');
    loadData();
  }

  async function handleDeleteAccount(id) {
    if (!confirm('এই অ্যাকাউন্টটি মুছে ফেলবেন?')) return;
    await fetch(`/api/bkash/accounts?id=${id}`, { method: 'DELETE' });
    toast.success('অ্যাকাউন্ট মুছে ফেলা হয়েছে');
    loadData();
  }

  const personalAccounts = accounts.filter((a) => a.accountType === 'personal');
  const agentAccounts = accounts.filter((a) => a.accountType === 'agent');

  // --- bKash Baki (কার থেকে কত পাই / আমার থেকে কে কত পায়) Logic ---
  const bkashBakiIdSet = new Set(txns.filter((t) => t.bakiId).map((t) => String(t.bakiId)));
  const relevantBakiRecords = rawBakiRecords.filter((rec) => {
    const amt = Number(rec?.amount) || 0;
    if (amt === 0) return false;
    if (bakiShowAllShop) return true;
    const isBkash =
      bkashBakiIdSet.has(String(rec._id)) ||
      String(rec.note || '').includes('বিকাশ');
    return isBkash;
  });

  // Group separately by customerName + direction (receivable vs payable) so
  // a customer's bKash পাওনা and দেনা never hide each other and never mix with product sales.
  const bakiGroupMap = new Map();
  for (const rec of relevantBakiRecords) {
    const amt = Number(rec.amount) || 0;
    const kind = amt > 0 ? 'receivable' : 'payable';
    const cleanName = String(rec.customerName || 'অজানা').trim();
    const key = `${kind}::${cleanName.toLowerCase()}`;
    if (!bakiGroupMap.has(key)) {
      bakiGroupMap.set(key, {
        key,
        kind,
        customerName: cleanName,
        customerPhone: rec.customerPhone || '',
        dueDate: rec.dueDate || null,
        totalAmount: Math.abs(amt),
        notes: rec.note ? [rec.note] : [],
        latestDate: rec.date || null,
        records: [rec],
      });
    } else {
      const g = bakiGroupMap.get(key);
      g.totalAmount += Math.abs(amt);
      if (!g.customerPhone && rec.customerPhone) g.customerPhone = rec.customerPhone;
      if (rec.dueDate && (!g.dueDate || new Date(rec.dueDate) < new Date(g.dueDate))) {
        g.dueDate = rec.dueDate;
      }
      if (rec.date && (!g.latestDate || new Date(rec.date) > new Date(g.latestDate))) {
        g.latestDate = rec.date;
      }
      if (rec.note && !g.notes.includes(rec.note)) g.notes.push(rec.note);
      g.records.push(rec);
    }
  }

  const allBakiGroups = Array.from(bakiGroupMap.values()).sort(
    (a, b) => new Date(b.latestDate || 0) - new Date(a.latestDate || 0)
  );
  const receivableGroups = allBakiGroups.filter((g) => g.kind === 'receivable');
  const payableGroups = allBakiGroups.filter((g) => g.kind === 'payable');
  const totalReceivable = receivableGroups.reduce((s, g) => s + g.totalAmount, 0);
  const totalPayable = payableGroups.reduce((s, g) => s + g.totalAmount, 0);

  const normalizedBakiSearch = toEnglishDigits(bakiSearch).trim().toLowerCase();
  const filteredBakiGroups = allBakiGroups.filter((g) => {
    if (bakiFilter !== 'all' && g.kind !== bakiFilter) return false;
    if (!normalizedBakiSearch) return true;
    const hay = toEnglishDigits(
      `${g.customerName} ${g.customerPhone} ${g.notes.join(' ')}`
    ).toLowerCase();
    return hay.includes(normalizedBakiSearch);
  });

  function scrollToBakiSection(filterMode = null) {
    if (filterMode) setBakiFilter(filterMode);
    const el = document.getElementById('bkash-baki-section');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function openBakiSettleModal(item) {
    setBakiSettleModal({
      open: true,
      item,
      amount: item ? String(item.totalAmount) : '',
    });
  }

  async function handleSubmitBakiSettle(e) {
    e.preventDefault();
    const item = bakiSettleModal.item;
    if (!item) return;
    const payAmt = Number(bakiSettleModal.amount);
    if (!payAmt || payAmt <= 0) {
      toast.error('সঠিক টাকার পরিমাণ লিখুন');
      return;
    }
    if (payAmt > item.totalAmount) {
      toast.error(`সর্বোচ্চ ${taka(item.totalAmount)} পর্যন্ত দিতে পারবেন`);
      return;
    }

    const direction = item.kind === 'payable' ? 'pay' : 'collect';
    const sortedRecords = [...item.records].sort(
      (a, b) => new Date(a.date || 0) - new Date(b.date || 0)
    );

    let remaining = payAmt;
    setLoading(true);
    try {
      for (const rec of sortedRecords) {
        if (remaining <= 0) break;
        const recAbs = Math.abs(Number(rec.amount) || 0);
        if (recAbs <= 0) continue;
        const chunk = Math.min(remaining, recAbs);
        const res = await fetch('/api/baki', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: rec._id,
            paid: chunk,
            direction,
          }),
        });
        if (!res.ok) {
          throw new Error('হিসাব আপডেট করা যায়নি');
        }
        remaining -= chunk;
      }
      toast.success(
        direction === 'pay'
          ? `✅ ${item.customerName}-কে ${taka(payAmt)} পরিশোধ করা হয়েছে!`
          : `✅ ${item.customerName} থেকে ${taka(payAmt)} জমা নেওয়া হয়েছে!`
      );
      setBakiSettleModal({ open: false, item: null, amount: '' });
      loadData();
    } catch (err) {
      toast.error(err.message || 'সমস্যা হয়েছে, আবার চেষ্টা করুন');
    } finally {
      setLoading(false);
    }
  }

  async function handleDeleteBakiGroup(item) {
    if (!item) return;
    if (!confirm(`${item.customerName}-এর ${taka(item.totalAmount)} ${item.kind === 'payable' ? 'দেনা' : 'পাওনা'} তালিকা থেকে মুছে ফেলতে চান?`)) {
      return;
    }
    setLoading(true);
    try {
      for (const rec of item.records) {
        await fetch(`/api/baki?id=${rec._id}`, { method: 'DELETE' });
      }
      toast.success('রেকর্ড মুছে ফেলা হয়েছে');
      loadData();
    } catch {
      toast.error('মুছতে সমস্যা হয়েছে');
    } finally {
      setLoading(false);
    }
  }

  function openAddBakiModal(type = 'receivable') {
    setNewBakiType(type);
    setNewBakiName('');
    setNewBakiPhone('');
    setNewBakiAmount('');
    setNewBakiDueDate('');
    setNewBakiNote('');
    setShowAddBakiModal(true);
  }

  async function handleCreateBkashBaki(e) {
    e.preventDefault();
    const amt = Number(newBakiAmount);
    if (!newBakiName.trim() || !newBakiPhone.trim()) {
      toast.error('নাম এবং মোবাইল নম্বর অবশ্যই দিন');
      return;
    }
    if (!amt || amt <= 0) {
      toast.error('সঠিক টাকার পরিমাণ লিখুন');
      return;
    }
    const isPayable = newBakiType === 'payable';
    const noteBase = isPayable ? 'বিকাশ দেনা (আমি বাকি রেখেছি)' : 'বিকাশ পাওনা (পরে দিবে)';
    const fullNote = newBakiNote.trim() ? `${noteBase} • ${newBakiNote.trim()}` : noteBase;

    setLoading(true);
    const res = await fetch('/api/baki', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customerName: newBakiName.trim(),
        customerPhone: newBakiPhone.trim(),
        dueDate: newBakiDueDate || null,
        amount: isPayable ? -amt : amt,
        note: fullNote,
      }),
    });
    setLoading(false);
    if (!res.ok) {
      toast.error('তালিকায় যোগ করতে সমস্যা হয়েছে');
      return;
    }
    toast.success(
      isPayable
        ? `✅ দেনা তালিকায় ${newBakiName.trim()} (${taka(amt)}) যোগ হয়েছে!`
        : `✅ পাওনা তালিকায় ${newBakiName.trim()} (${taka(amt)}) যোগ হয়েছে!`
    );
    setShowAddBakiModal(false);
    loadData();
  }

  return (
    <div>
      {/* Top Header */}
      <div className="topbar">
        <div>
          <h2>📱 bKash ও ক্যাশ সার্ভিস ড্যাশবোর্ড</h2>
          <div className="sub">
            বিকাশ ক্যাশআউট, ক্যাশইন, বাড়ি থেকে আনা মূলধন ও সেন্ড মানি বান্ডেল হিসাব
          </div>
        </div>
        <div className="flex" style={{ gap: 8, flexWrap: 'wrap' }}>
          <button className="btn" style={{ background: '#0f172a', color: '#fff' }} onClick={() => scrollToBakiSection()}>
            🧾 পাওনা/দেনা ({allBakiGroups.length})
          </button>
          <Link href="/admin/bkash-b2b" className="btn blue">
            🤝 পার্টনার ও ব্যাংক হিসাব (B2B)
          </Link>
          <button className="btn green" onClick={openDailyHomeCashModal}>
            🏠 আজকের আনা ক্যাশ সেট/পরিবর্তন
          </button>
          <button className="btn pink" onClick={() => setShowAccModal(true)}>
            ➕ নতুন bKash নম্বর যোগ করুন
          </button>
        </div>
      </div>

      {/* Top 3 Key KPI Cards: SIM Balance, bKash Separate Daily Cash, Monthly Net Profit */}
      <div className="grid cols-3 mb" style={{ marginBottom: 16 }}>
        <div className="card" style={{ borderLeft: '4px solid #ec4899', background: '#fdf2f8' }}>
          <div className="flex between align-center">
            <span className="label">📱 মোট বিকাশ ব্যালেন্স (All SIMs)</span>
            {accounts.length > 0 && (
              <button
                className="btn sm pink"
                style={{ padding: '2px 8px', fontSize: 11 }}
                onClick={() => openEditAccountModal(accounts.find((a) => a._id === selectedAccountId) || accounts[0])}
              >
                ✏️ ব্যালেন্স এডিট
              </button>
            )}
          </div>
          <div className="value pink" style={{ fontSize: 28 }}>{taka(totalBalance)}</div>
          <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>
            নিবন্ধিত {accounts.length} টি সিমে মোট ডিজিটাল ব্যালেন্স
          </div>
        </div>

        <div
          className="card"
          style={{
            borderLeft: `5px solid ${bkashDrawer.balance >= 0 ? '#2563eb' : '#dc2626'}`,
            background: bkashDrawer.balance >= 0 ? '#eff6ff' : '#fef2f2',
          }}
        >
          <div className="flex between align-center" style={{ gap: 6, flexWrap: 'wrap' }}>
            <span className="label" style={{ fontWeight: 'bold', color: '#1e3a8a' }}>
              💵 বিকাশের আলাদা ক্যাশ (আজ)
            </span>
            <button
              className="btn sm blue"
              style={{ padding: '2px 8px', fontSize: 11 }}
              onClick={openDailyHomeCashModal}
            >
              ✏️ আনা ক্যাশ পরিবর্তন
            </button>
          </div>
          <div className={`value ${bkashDrawer.balance >= 0 ? 'blue' : 'red'}`} style={{ fontSize: 28, marginTop: 4 }}>
            {taka(bkashDrawer.balance)}
          </div>
          <div className="muted" style={{ fontSize: 11.5, marginTop: 4, lineHeight: 1.5 }}>
            আনা <b>{taka(bkashDrawer.todayCapital)}</b> + ইন <b>{taka(bkashDrawer.bkashCashIn)}</b> − আউট <b>{taka(bkashDrawer.bkashCashOut)}</b>
            {bkashDrawer.bundlePurchases > 0 ? <> − বান্ডেল <b>{taka(bkashDrawer.bundlePurchases)}</b></> : null}
          </div>
          <div style={{ fontSize: 11, color: '#2563eb', marginTop: 2 }}>
            প্রতিদিন নতুন করে শুরু • আগের দিনের ডাটা ধরে রাখে না
          </div>
        </div>

        <div className="card" style={{ borderLeft: '4px solid #10b981' }}>
          <div className="label">📈 চলতি মাসের নিট লাভ (Net)</div>
          <div className={`value ${stats.monthlyProfit >= 0 ? 'green' : 'red'}`} style={{ fontSize: 28 }}>
            {taka(stats.monthlyProfit)}
          </div>
          <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>
            গ্রস {taka(stats.monthlyGrossProfit)} − বান্ডেল {taka(stats.monthlyBundleExpenses)}
          </div>
        </div>
      </div>

      {/* Quick bKash পাওনা ও দেনা Summary Strip */}
      <div
        className="card mb"
        style={{
          marginBottom: 16,
          padding: '12px 16px',
          border: '1.5px solid #cbd5e1',
          background: '#f8fafc',
        }}
      >
        <div className="flex between align-center" style={{ gap: 10, flexWrap: 'wrap' }}>
          <div className="flex" style={{ gap: 12, flexWrap: 'wrap', flex: 1 }}>
            <button
              type="button"
              onClick={() => scrollToBakiSection('receivable')}
              style={{
                flex: '1 1 200px',
                textAlign: 'left',
                border: '1.5px solid #86efac',
                background: '#f0fdf4',
                borderRadius: 10,
                padding: '10px 14px',
                cursor: 'pointer',
              }}
            >
              <div style={{ fontSize: 12, fontWeight: 700, color: '#166534' }}>
                📥 কার থেকে কত পাই (পাওনা)
              </div>
              <div style={{ fontSize: 22, fontWeight: 800, color: '#15803d', marginTop: 2 }}>
                {taka(totalReceivable)}
              </div>
              <div style={{ fontSize: 11.5, color: '#166534' }}>
                {receivableGroups.length} জন • দেখতে ও জমা নিতে ক্লিক করুন
              </div>
            </button>

            <button
              type="button"
              onClick={() => scrollToBakiSection('payable')}
              style={{
                flex: '1 1 200px',
                textAlign: 'left',
                border: '1.5px solid #fdba74',
                background: '#fff7ed',
                borderRadius: 10,
                padding: '10px 14px',
                cursor: 'pointer',
              }}
            >
              <div style={{ fontSize: 12, fontWeight: 700, color: '#9a3412' }}>
                📤 আমার থেকে কে কত পায় (দেনা)
              </div>
              <div style={{ fontSize: 22, fontWeight: 800, color: '#c2410c', marginTop: 2 }}>
                {taka(totalPayable)}
              </div>
              <div style={{ fontSize: 11.5, color: '#9a3412' }}>
                {payableGroups.length} জন • দেখতে ও পরিশোধ করতে ক্লিক করুন
              </div>
            </button>
          </div>

          <div className="flex" style={{ gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn sm"
              style={{ background: '#0f172a', color: '#fff', fontWeight: 'bold' }}
              onClick={() => scrollToBakiSection('all')}
            >
              📋 তালিকা দেখুন
            </button>
            <button
              type="button"
              className="btn sm green"
              onClick={() => openAddBakiModal('receivable')}
            >
              + নতুন পাওনা / দেনা
            </button>
          </div>
        </div>
      </div>

      {/* Cash Flow Interactive Rules & Mechanics Guide */}
      <div
        className="card mb"
        style={{
          background: 'linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%)',
          border: '1px solid #cbd5e1',
          padding: '12px 18px',
          marginBottom: 16,
        }}
      >
        <div style={{ fontWeight: 'bold', color: '#0f172a', fontSize: 14, marginBottom: 6 }}>
          🔄 বিকাশের আলাদা ক্যাশ সাইকেল (বাড়ি থেকে আনা ক্যাশ ➜ ব্যালেন্স ➜ আবার ক্যাশ):
        </div>
        <div className="grid cols-3" style={{ gap: 10, fontSize: 12.5, lineHeight: 1.6 }}>
          <div style={{ background: '#ffffff', padding: '8px 12px', borderRadius: 8, borderLeft: '3px solid #2563eb' }}>
            <b style={{ color: '#1d4ed8' }}>🏠 আজকের বাড়ি থেকে আনা ক্যাশ:</b>
            <div>• প্রতিদিন যা আনবেন শুধু সেটাই এখানে সেট করবেন</div>
            <div>• আগের দিনের কোনো ক্যাশ ডাটা জমা রাখা হয় না</div>
            <div>• চাইলে যেকোনো সময় <b>✏️ পরিবর্তন</b> করতে পারবেন</div>
          </div>
          <div style={{ background: '#ffffff', padding: '8px 12px', borderRadius: 8, borderLeft: '3px solid #16a34a' }}>
            <b style={{ color: '#15803d' }}>📥 ক্যাশআউট (ক্যাশ ➜ ব্যালেন্স):</b>
            <div>• কাস্টমার সিমে ব্যালেন্স পাঠাবে ➜ <b className="pink">+সিমে ব্যালেন্স বাড়বে</b></div>
            <div>• বিকাশের আলাদা ক্যাশ থেকে দেবেন ➜ <b className="red">−বিকাশ ক্যাশ কমবে</b></div>
            <div>• অতিরিক্ত চার্জ ➜ <b className="green">+আপনার লাভ</b></div>
          </div>
          <div style={{ background: '#ffffff', padding: '8px 12px', borderRadius: 8, borderLeft: '3px solid #f59e0b' }}>
            <b style={{ color: '#b45309' }}>📤 ক্যাশইন / সেন্ড মানি (ব্যালেন্স ➜ ক্যাশ):</b>
            <div>• সিম থেকে ব্যালেন্স যাবে ➜ <b className="red">−সিমে ব্যালেন্স কমবে</b></div>
            <div>• কাস্টমার থেকে ক্যাশ পাবেন ➜ <b className="green">+বিকাশ ক্যাশ বাড়বে</b></div>
            <div>• বান্ডেল খরচ ➜ <b className="amber">−বিকাশ লাভ থেকে বাদ</b></div>
          </div>
        </div>
      </div>

      {/* Account Cards Section */}
      <div className="card mb" style={{ background: '#fdf2f8', border: '1px dashed #f472b6', padding: '14px 18px', marginBottom: 16 }}>
        <div className="flex between align-center mb8">
          <h4 style={{ margin: 0, fontSize: 15, fontWeight: 'bold', color: '#831843' }}>
            💳 নিবন্ধিত bKash মোবাইল নম্বর ও ব্যালেন্স
          </h4>
          <span className="muted" style={{ fontSize: 12 }}>
            পার্সোনাল সিম: {personalAccounts.length} টি • এজেন্ট নম্বর: {agentAccounts.length} টি
          </span>
        </div>

        <div className="grid cols-3" style={{ gap: 12 }}>
          {accounts.map((acc) => (
            <div
              key={acc._id}
              style={{
                background: '#ffffff',
                borderRadius: 10,
                padding: '12px 14px',
                border: selectedAccountId === acc._id ? '2px solid #ec4899' : '1px solid var(--border)',
                boxShadow: '0 2px 4px rgba(0,0,0,0.03)',
                cursor: 'pointer',
              }}
              onClick={() => {
                setSelectedAccountId(acc._id);
                setBundleAccountId(acc._id);
                if (acc.accountType === 'agent' && bkashType !== 'bundle') setBkashType('agent');
                else if (acc.accountType === 'personal' && bkashType !== 'bundle') setBkashType('personal');
              }}
            >
              <div className="flex between align-center">
                <span className={`badge ${acc.accountType === 'agent' ? 'blue' : 'pink'}`} style={{ fontSize: 10 }}>
                  {acc.accountType === 'agent' ? 'এজেন্ট' : 'পার্সোনাল'}
                </span>
                <div className="flex gap" style={{ gap: 4 }}>
                  <button
                    className="btn sm text blue"
                    style={{ padding: '0 4px', fontSize: 11 }}
                    title="ব্যালেন্স ও তথ্য এডিট করুন"
                    onClick={(e) => {
                      e.stopPropagation();
                      openEditAccountModal(acc);
                    }}
                  >
                    ✏️ এডিট
                  </button>
                  <button
                    className="btn sm text red"
                    style={{ padding: '0 4px', fontSize: 11 }}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteAccount(acc._id);
                    }}
                  >
                    ✕
                  </button>
                </div>
              </div>
              <div style={{ fontWeight: 'bold', fontSize: 16, marginTop: 6, color: 'var(--text)' }}>
                {acc.number} {acc.name ? `(${acc.name})` : ''}
              </div>
              <div className="flex between align-center mt8" style={{ borderTop: '1px solid #f1f5f9', paddingTop: 6 }}>
                <span className="muted" style={{ fontSize: 12 }}>ব্যালেন্স:</span>
                <div className="flex align-center gap" style={{ gap: 6 }}>
                  <b className={acc.balance < 0 ? 'red' : 'green'} style={{ fontSize: 16 }}>
                    {taka(acc.balance)}
                  </b>
                  <button
                    className="btn sm text blue"
                    style={{ padding: '0 4px', fontSize: 11 }}
                    title="ব্যালেন্স এডিট"
                    onClick={(e) => {
                      e.stopPropagation();
                      openEditAccountModal(acc);
                    }}
                  >
                    ✏️
                  </button>
                </div>
              </div>
            </div>
          ))}

          {accounts.length === 0 && (
            <div className="empty" style={{ gridColumn: '1 / -1', padding: '16px' }}>
              কোনো বিকাশ নম্বর যুক্ত নেই। "নতুন bKash নম্বর যোগ করুন" বাটনে ক্লিক করে নম্বর যোগ করুন।
            </div>
          )}
        </div>
      </div>

      {/* Main Form & Ledger Grid */}
      <div className="grid cols-2">
        {/* Left: Transaction Form */}
        <div className="card">
          {/* Mode selector */}
          <div className="flex gap mb8" style={{ borderBottom: '2px solid var(--border)', paddingBottom: 10, flexWrap: 'wrap' }}>
            <button
              type="button"
              className={`btn ${bkashType === 'personal' ? 'pink' : 'gray'}`}
              style={{ flex: 1, minWidth: 100 }}
              onClick={() => {
                setBkashType('personal');
                const p = personalAccounts[0];
                if (p) setSelectedAccountId(p._id);
              }}
            >
              👤 পার্সোনাল
            </button>
            <button
              type="button"
              className={`btn ${bkashType === 'agent' ? 'pink' : 'gray'}`}
              style={{ flex: 1, minWidth: 100 }}
              onClick={() => {
                setBkashType('agent');
                const a = agentAccounts[0];
                if (a) setSelectedAccountId(a._id);
              }}
            >
              🏪 এজেন্ট
            </button>
            <button
              type="button"
              className={`btn ${bkashType === 'b2b' ? 'blue' : 'gray'}`}
              style={{ flex: 1, minWidth: 130, fontWeight: 'bold' }}
              onClick={() => {
                setBkashType('b2b');
                if (!b2bAccountId && accounts[0]) {
                  setB2bAccountId(accounts[0]._id);
                }
              }}
            >
              🤝 B2B বিনিময় (ফ্রি)
            </button>
            <button
              type="button"
              className={`btn ${bkashType === 'bundle' ? 'pink' : 'gray'}`}
              style={{ flex: 1, minWidth: 100 }}
              onClick={() => {
                setBkashType('bundle');
                if (!bundleAccountId && personalAccounts[0]) {
                  setBundleAccountId(personalAccounts[0]._id);
                }
              }}
            >
              📦 বান্ডেল খরচ
            </button>
          </div>

          {/* Account Selector (for Personal, Agent, B2B) */}
          {bkashType !== 'bundle' && (
            <div className="form-grid mt8">
              <div style={{ gridColumn: '1 / -1' }}>
                <label style={{ fontWeight: 'bold' }}>
                  {bkashType === 'b2b'
                    ? '🤝 B2B বিনিময়ের জন্য bKash নম্বর বাছাই করুন'
                    : 'মোবাইল নম্বর / অ্যাকাউন্ট বাছাই করুন'}
                </label>
                <select
                  value={bkashType === 'b2b' ? (b2bAccountId || selectedAccountId) : selectedAccountId}
                  onChange={(e) => {
                    setSelectedAccountId(e.target.value);
                    if (bkashType === 'b2b') setB2bAccountId(e.target.value);
                  }}
                >
                  <option value="">-- নম্বর সিলেক্ট করুন --</option>
                  {(bkashType === 'personal'
                    ? personalAccounts
                    : bkashType === 'agent'
                    ? agentAccounts
                    : accounts
                  ).map((acc) => (
                    <option key={acc._id} value={acc._id}>
                      {acc.number} {acc.name ? `(${acc.name})` : ''} [{acc.accountType === 'agent' ? 'এজেন্ট' : 'পার্সোনাল'}] - ব্যালেন্স: {taka(acc.balance)}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {/* Personal Transaction Form: 2 Clear Options */}
          {bkashType === 'personal' && (
            <div className="mt8">
              {/* 2 Clear Option Selectors */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                  gap: 10,
                  marginBottom: 14,
                }}
              >
                <button
                  type="button"
                  onClick={() => setPersonalFlow('in')}
                  style={{
                    padding: '12px 14px',
                    borderRadius: 10,
                    border: personalFlow === 'in' ? '2px solid #16a34a' : '1px solid var(--border)',
                    background: personalFlow === 'in' ? '#f0fdf4' : '#ffffff',
                    color: personalFlow === 'in' ? '#166534' : 'var(--text)',
                    fontWeight: 'bold',
                    fontSize: 14,
                    cursor: 'pointer',
                    textAlign: 'center',
                    transition: 'all 0.15s ease',
                    boxShadow: personalFlow === 'in' ? '0 2px 8px rgba(22, 163, 74, 0.15)' : 'none',
                  }}
                >
                  <div style={{ fontSize: 20, marginBottom: 4 }}>🟢</div>
                  <div>১. অ্যাকাউন্টে টাকা যোগ হবে</div>
                  <div
                    style={{
                      fontSize: 11,
                      fontWeight: 'normal',
                      color: personalFlow === 'in' ? '#15803d' : 'var(--muted)',
                      marginTop: 2,
                    }}
                  >
                    (টাকা ঢুকবে / ব্যালেন্স বাড়বে)
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setPersonalFlow('out')}
                  style={{
                    padding: '12px 14px',
                    borderRadius: 10,
                    border: personalFlow === 'out' ? '2px solid #dc2626' : '1px solid var(--border)',
                    background: personalFlow === 'out' ? '#fef2f2' : '#ffffff',
                    color: personalFlow === 'out' ? '#991b1b' : 'var(--text)',
                    fontWeight: 'bold',
                    fontSize: 14,
                    cursor: 'pointer',
                    textAlign: 'center',
                    transition: 'all 0.15s ease',
                    boxShadow: personalFlow === 'out' ? '0 2px 8px rgba(220, 38, 38, 0.15)' : 'none',
                  }}
                >
                  <div style={{ fontSize: 20, marginBottom: 4 }}>🔴</div>
                  <div>২. অ্যাকাউন্ট থেকে টাকা বের হবে</div>
                  <div
                    style={{
                      fontSize: 11,
                      fontWeight: 'normal',
                      color: personalFlow === 'out' ? '#b91c1c' : 'var(--muted)',
                      marginTop: 2,
                    }}
                  >
                    (টাকা বের হবে / ব্যালেন্স কমবে)
                  </div>
                </button>
              </div>

              {/* Form Container */}
              <form className="form-grid" onSubmit={submitPersonalTx}>
                {personalFlow === 'in' ? (
                  <>
                    {/* Notice for Flow IN */}
                    <div
                      style={{
                        gridColumn: '1 / -1',
                        background: '#f0fdf4',
                        border: '1px solid #bbf7d0',
                        padding: '10px 14px',
                        borderRadius: 8,
                        fontSize: 12.5,
                        color: '#166534',
                        lineHeight: 1.6,
                      }}
                    >
                      💡 <b>অ্যাকাউন্টে টাকা যোগ:</b> আপনি খরচ যত ইচ্ছা রাখবেন, সেই খরচের টাকাও মূল টাকার সাথে স্বয়ংক্রিয়ভাবে আপনার বিকাশ ব্যালেন্সে যোগ হবে।
                    </div>

                    <div>
                      <label style={{ fontWeight: 'bold' }}>মূল টাকার পরিমাণ (৳) *</label>
                      <input
                        type="number"
                        placeholder="যেমন: ১০০০০"
                        value={inBaseAmount}
                        onChange={(e) => handleInBaseChange(e.target.value)}
                        required
                      />
                    </div>

                    <div>
                      <label style={{ fontWeight: 'bold' }}>খরচ / আপনার লাভ (৳)</label>
                      <input
                        type="number"
                        placeholder="যেমন: ১০০ বা যা ইচ্ছা"
                        value={inExpense}
                        onChange={(e) => handleInExpenseChange(e.target.value)}
                      />
                      <div className="flex align-center mt4" style={{ gap: 4, flexWrap: 'wrap' }}>
                        <span style={{ fontSize: 11, color: 'var(--muted)' }}>কুইক:</span>
                        {[50, 100, 150, 200, 0].map((amt) => (
                          <button
                            key={amt}
                            type="button"
                            className="btn sm"
                            style={{
                              padding: '2px 6px',
                              fontSize: 11,
                              background: inExpense === String(amt) ? '#16a34a' : '#f1f5f9',
                              color: inExpense === String(amt) ? '#fff' : 'var(--text)',
                              border: 'none',
                              borderRadius: 4,
                            }}
                            onClick={() => setQuickInExpense(amt)}
                          >
                            {amt === 0 ? '৳০' : `+৳${amt}`}
                          </button>
                        ))}
                        {inBaseAmount && Number(inBaseAmount) > 0 && (
                          <button
                            type="button"
                            className="btn sm"
                            style={{
                              padding: '2px 6px',
                              fontSize: 10,
                              background: '#fdf2f8',
                              color: '#be185d',
                              border: '1px solid #fbcfe8',
                              borderRadius: 4,
                            }}
                            onClick={() => setQuickInExpense(Math.round((Number(inBaseAmount) / 1000) * 10))}
                          >
                            ⚡ হাজারে ১০৳ হারে
                          </button>
                        )}
                      </div>
                    </div>

                    <div style={{ gridColumn: '1 / -1' }}>
                      <label style={{ fontWeight: 'bold', color: '#166534' }}>
                        📲 মোট বিকাশ অ্যাকাউন্টে যোগ হবে (৳) *
                      </label>
                      <input
                        type="number"
                        style={{
                          fontSize: 17,
                          fontWeight: 'bold',
                          background: '#f0fdf4',
                          borderColor: '#86efac',
                          color: '#15803d',
                        }}
                        placeholder="যেমন: ১০১০০"
                        value={inTotalAmount}
                        onChange={(e) => handleInTotalChange(e.target.value)}
                        required
                      />
                      <small style={{ color: '#166534', display: 'block', marginTop: 4, fontSize: 12 }}>
                        ✓ মূল টাকা (৳{inBaseAmount || 0}) + খরচ (৳{inExpense || 0}) = মোট অ্যাকাউন্টে যোগ <b>৳{inTotalAmount || (Number(inBaseAmount) + Number(inExpense)) || 0}</b>
                      </small>
                    </div>

                    {/* Cash drawer checkbox + Baki option (আমি কাস্টমারের টাকা বাকি রাখলাম -> দেনা) */}
                    <div
                      style={{
                        gridColumn: '1 / -1',
                        background: inIsBaki ? '#fff7ed' : '#ffffff',
                        border: inIsBaki ? '1.5px solid #fdba74' : '1px solid var(--border)',
                        padding: '10px 14px',
                        borderRadius: 8,
                        display: 'grid',
                        gap: 8,
                      }}
                    >
                      <div className="flex" style={{ gap: 8, flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className={`btn sm ${!inIsBaki && inGaveCash ? 'green' : 'gray'}`}
                          style={{ flex: 1, minWidth: 130 }}
                          onClick={() => {
                            setInIsBaki(false);
                            setInGaveCash(true);
                          }}
                        >
                          💵 পুরো নগদ দিয়েছি
                        </button>
                        <button
                          type="button"
                          className={`btn sm ${inIsBaki ? 'red' : 'gray'}`}
                          style={{ flex: 1, minWidth: 150, background: inIsBaki ? '#d97706' : undefined }}
                          onClick={() => {
                            setInIsBaki(true);
                            setInGaveCash(true);
                            if (!inCustPhone && inCustomerNumber) setInCustPhone(inCustomerNumber);
                          }}
                        >
                          🧾 বাকি রাখলাম (আমি দেনা)
                        </button>
                      </div>

                      {inIsBaki ? (
                        <div style={{ display: 'grid', gap: 8, marginTop: 4 }}>
                          <div style={{ fontSize: 12, color: '#9a3412', fontWeight: 600 }}>
                            ℹ️ কাস্টমারের ব্যালেন্স সিমে জমা হয়েছে, কিন্তু আমি নগদ টাকা বাকি রাখছি — এটি বাকি খাতায় <b>আমাদের দেনা</b> হিসেবে উঠবে।
                          </div>
                          <div className="form-grid two" style={{ gap: 8 }}>
                            <div>
                              <label style={{ color: '#9a3412' }}>কাস্টমারের নাম *</label>
                              <input
                                required
                                placeholder="নাম লিখুন"
                                value={inCustName}
                                onChange={(e) => setInCustName(e.target.value)}
                                style={{ background: '#fff' }}
                              />
                            </div>
                            <div>
                              <label style={{ color: '#9a3412' }}>মোবাইল নম্বর *</label>
                              <input
                                required
                                placeholder="01XXXXXXXXX"
                                value={inCustPhone}
                                onChange={(e) => setInCustPhone(e.target.value)}
                                style={{ background: '#fff' }}
                              />
                            </div>
                            <div>
                              <label style={{ color: '#9a3412' }}>এখন দিয়েছি (৳) (ঐচ্ছিক)</label>
                              <input
                                type="number"
                                min="0"
                                placeholder="০ (পুরোটাই বাকি)"
                                value={inPaidNow}
                                onChange={(e) => setInPaidNow(e.target.value)}
                                style={{ background: '#fff' }}
                              />
                            </div>
                            <div>
                              <label style={{ color: '#9a3412' }}>কবে দেবো (ঐচ্ছিক)</label>
                              <input
                                type="date"
                                value={inDueDate}
                                onChange={(e) => setInDueDate(e.target.value)}
                                style={{ background: '#fff' }}
                              />
                            </div>
                          </div>
                          <div style={{ fontSize: 12.5, fontWeight: 'bold', color: '#c2410c' }}>
                            বাকি খাতায় দেনা উঠবে: {taka(Math.max(0, (Number(inBaseAmount) || 0) - (inPaidNow !== '' ? Number(inPaidNow) || 0 : 0)))}
                          </div>
                        </div>
                      ) : (
                        <label
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 10,
                            cursor: 'pointer',
                            margin: 0,
                            fontSize: 13,
                            fontWeight: 'bold',
                            color: inGaveCash ? '#b91c1c' : 'var(--muted)',
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={inGaveCash}
                            onChange={(e) => setInGaveCash(e.target.checked)}
                            style={{ width: 17, height: 17 }}
                          />
                          বিকাশ ক্যাশ থেকে নগদ ক্যাশ দেওয়া হয়েছে ({inGaveCash ? `-৳${inBaseAmount || 0}` : 'ক্যাশ দেওয়া হয়নি'})
                        </label>
                      )}
                    </div>

                    <div>
                      <label>কাস্টমার মোবাইল নম্বর (ঐচ্ছিক)</label>
                      <input
                        placeholder="যেমন: 017xxxxxxxx"
                        value={inCustomerNumber}
                        onChange={(e) => setInCustomerNumber(e.target.value)}
                      />
                    </div>

                    <div>
                      <label>বিবরণ / নোট (ঐচ্ছিক)</label>
                      <input
                        placeholder="যেমন: কাস্টমার ক্যাশআউট বা ব্যালেন্স লোড"
                        value={inDesc}
                        onChange={(e) => setInDesc(e.target.value)}
                      />
                    </div>

                    {/* Live Summary Preview for Flow IN */}
                    <div
                      style={{
                        gridColumn: '1 / -1',
                        background: '#f0fdf4',
                        padding: '12px 16px',
                        borderRadius: 10,
                        border: '1px solid #86efac',
                      }}
                    >
                      <div style={{ fontWeight: 'bold', color: '#166534', marginBottom: 6 }}>
                        💡 লেনদেনের হিসাব বিবরণী:
                      </div>
                      <div style={{ fontSize: 13, lineHeight: 1.8, color: '#14532d' }}>
                        • আপনার বিকাশ অ্যাকাউন্টে ব্যালেন্স যোগ হবে: <b style={{ color: '#15803d' }}>+{taka(Number(inTotalAmount) || (Number(inBaseAmount) + Number(inExpense)) || 0)}</b> (মূল টাকা + খরচ)
                        <br />• বিকাশ ক্যাশ থেকে এখন নগদ দেবেন: <b style={{ color: '#dc2626' }}>
                          {inIsBaki
                            ? `-${taka(Math.min(Number(inBaseAmount) || 0, inPaidNow !== '' ? Number(inPaidNow) || 0 : 0))}`
                            : inGaveCash
                            ? `-${taka(Number(inBaseAmount) || 0)}`
                            : '৳০ (ক্যাশ দেওয়া হয়নি)'}
                        </b>
                        {inIsBaki && (
                          <>
                            <br />• বাকি খাতায় আপনার দেনা উঠবে: <b style={{ color: '#c2410c' }}>
                              −{taka(Math.max(0, (Number(inBaseAmount) || 0) - (inPaidNow !== '' ? Number(inPaidNow) || 0 : 0)))}
                            </b>
                          </>
                        )}
                        <br />• আপনার নিট লাভ: <b style={{ color: '#16a34a' }}>+{taka(Number(inExpense) || 0)}</b>
                      </div>
                    </div>

                    <button
                      className="btn green"
                      style={{ gridColumn: '1 / -1', marginTop: 6, fontSize: 15, padding: '10px 14px' }}
                      disabled={loading}
                    >
                      {loading ? 'সংরক্ষণ হচ্ছে...' : '🟢 অ্যাকাউন্টে টাকা যোগ নিশ্চিত করুন'}
                    </button>
                  </>
                ) : (
                  <>
                    {/* Notice for Flow OUT */}
                    <div
                      style={{
                        gridColumn: '1 / -1',
                        background: '#fef2f2',
                        border: '1px solid #fecaca',
                        padding: '10px 14px',
                        borderRadius: 8,
                        fontSize: 12.5,
                        color: '#991b1b',
                        lineHeight: 1.6,
                      }}
                    >
                      💡 <b>অ্যাকাউন্ট থেকে টাকা বের:</b> বিকাশ থেকে কাস্টমারকে সেন্ড মানি (ক্যাশ-ইন) অথবা নিজের প্রয়োজনে টাকা বের করার হিসাব।
                    </div>

                    <div>
                      <label style={{ fontWeight: 'bold', color: '#dc2626' }}>
                        অ্যাকাউন্ট থেকে কাটা / পাঠানো টাকা (৳) *
                      </label>
                      <input
                        type="number"
                        placeholder="যেমন: ৫০০০"
                        value={outDigitalAmount}
                        onChange={(e) => handleOutDigitalChange(e.target.value)}
                        required
                      />
                    </div>

                    <div>
                      <label style={{ fontWeight: 'bold' }}>আপনার লাভ / ফি / চার্জ (৳)</label>
                      <input
                        type="number"
                        placeholder="যেমন: ১০ (বা ০)"
                        value={outProfit}
                        onChange={(e) => handleOutProfitChange(e.target.value)}
                      />
                      <div className="flex align-center mt4" style={{ gap: 4, flexWrap: 'wrap' }}>
                        <span style={{ fontSize: 11, color: 'var(--muted)' }}>কুইক:</span>
                        {[5, 10, 15, 20, 0].map((amt) => (
                          <button
                            key={amt}
                            type="button"
                            className="btn sm"
                            style={{
                              padding: '2px 6px',
                              fontSize: 11,
                              background: outProfit === String(amt) ? '#dc2626' : '#f1f5f9',
                              color: outProfit === String(amt) ? '#fff' : 'var(--text)',
                              border: 'none',
                              borderRadius: 4,
                            }}
                            onClick={() => setQuickOutProfit(amt)}
                          >
                            {amt === 0 ? '৳০' : `+৳${amt}`}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div style={{ gridColumn: '1 / -1' }}>
                      <label style={{ fontWeight: 'bold', color: '#16a34a' }}>
                        💵 কাস্টমার থেকে নগদ ক্যাশ গ্রহণ (৳) *
                      </label>
                      <input
                        type="number"
                        style={{
                          fontSize: 17,
                          fontWeight: 'bold',
                          background: '#f0fdf4',
                          borderColor: '#86efac',
                          color: '#15803d',
                        }}
                        placeholder="যেমন: ৫০১০"
                        value={outReceivedCash}
                        onChange={(e) => handleOutReceivedCashChange(e.target.value)}
                        required
                      />
                      <small style={{ color: '#166534', display: 'block', marginTop: 4, fontSize: 12 }}>
                        ✓ পাঠানো টাকা (৳{outDigitalAmount || 0}) + লাভ (৳{outProfit || 0}) = মোট ক্যাশ পাওয়া <b>৳{outReceivedCash || (Number(outDigitalAmount) + Number(outProfit)) || 0}</b>
                      </small>
                    </div>

                    {/* Cash drawer checkbox + Baki option (ব্যালেন্স দিলাম, কাস্টমার পরে দেবে -> পাওনা) */}
                    <div
                      style={{
                        gridColumn: '1 / -1',
                        background: outIsBaki ? '#fef2f2' : '#ffffff',
                        border: outIsBaki ? '1.5px solid #fca5a5' : '1px solid var(--border)',
                        padding: '10px 14px',
                        borderRadius: 8,
                        display: 'grid',
                        gap: 8,
                      }}
                    >
                      <div className="flex" style={{ gap: 8, flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className={`btn sm ${!outIsBaki && outTookCash ? 'green' : 'gray'}`}
                          style={{ flex: 1, minWidth: 130 }}
                          onClick={() => {
                            setOutIsBaki(false);
                            setOutTookCash(true);
                          }}
                        >
                          💵 পুরো নগদ পেয়েছি
                        </button>
                        <button
                          type="button"
                          className={`btn sm ${outIsBaki ? 'red' : 'gray'}`}
                          style={{ flex: 1, minWidth: 150 }}
                          onClick={() => {
                            setOutIsBaki(true);
                            setOutTookCash(true);
                            if (!outCustPhone && outCustomerNumber) setOutCustPhone(outCustomerNumber);
                          }}
                        >
                          🧾 কাস্টমার পরে দেবে (পাওনা)
                        </button>
                      </div>

                      {outIsBaki ? (
                        <div style={{ display: 'grid', gap: 8, marginTop: 4 }}>
                          <div style={{ fontSize: 12, color: '#991b1b', fontWeight: 600 }}>
                            ℹ️ ব্যালেন্স দিয়ে দেওয়া হয়েছে, কাস্টমার পরে টাকা দেবে — এটি বাকি খাতায় <b>আমাদের পাওনা</b> হিসেবে উঠবে।
                          </div>
                          <div className="form-grid two" style={{ gap: 8 }}>
                            <div>
                              <label style={{ color: '#991b1b' }}>কাস্টমারের নাম *</label>
                              <input
                                required
                                placeholder="নাম লিখুন"
                                value={outCustName}
                                onChange={(e) => setOutCustName(e.target.value)}
                                style={{ background: '#fff' }}
                              />
                            </div>
                            <div>
                              <label style={{ color: '#991b1b' }}>মোবাইল নম্বর *</label>
                              <input
                                required
                                placeholder="01XXXXXXXXX"
                                value={outCustPhone}
                                onChange={(e) => setOutCustPhone(e.target.value)}
                                style={{ background: '#fff' }}
                              />
                            </div>
                            <div>
                              <label style={{ color: '#991b1b' }}>এখন দিয়েছে (৳) (ঐচ্ছিক)</label>
                              <input
                                type="number"
                                min="0"
                                placeholder="০ (পুরোটাই বাকি)"
                                value={outPaidNow}
                                onChange={(e) => setOutPaidNow(e.target.value)}
                                style={{ background: '#fff' }}
                              />
                            </div>
                            <div>
                              <label style={{ color: '#991b1b' }}>কবে দিবে (ঐচ্ছিক)</label>
                              <input
                                type="date"
                                value={outDueDate}
                                onChange={(e) => setOutDueDate(e.target.value)}
                                style={{ background: '#fff' }}
                              />
                            </div>
                          </div>
                          <div style={{ fontSize: 12.5, fontWeight: 'bold', color: '#dc2626' }}>
                            বাকি খাতায় পাওনা উঠবে: {taka(Math.max(0, (Number(outReceivedCash) || (Number(outDigitalAmount) + Number(outProfit)) || 0) - (outPaidNow !== '' ? Number(outPaidNow) || 0 : 0)))}
                          </div>
                        </div>
                      ) : (
                        <label
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 10,
                            cursor: 'pointer',
                            margin: 0,
                            fontSize: 13,
                            fontWeight: 'bold',
                            color: outTookCash ? '#15803d' : 'var(--muted)',
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={outTookCash}
                            onChange={(e) => setOutTookCash(e.target.checked)}
                            style={{ width: 17, height: 17 }}
                          />
                          নগদ ক্যাশ হাতে পেয়েছি ({outTookCash ? `+৳${outReceivedCash || 0}` : 'ক্যাশ নেওয়া হয়নি'})
                        </label>
                      )}
                    </div>

                    <div>
                      <label>কাস্টমার মোবাইল নম্বর (ঐচ্ছিক)</label>
                      <input
                        placeholder="যেমন: 017xxxxxxxx"
                        value={outCustomerNumber}
                        onChange={(e) => setOutCustomerNumber(e.target.value)}
                      />
                    </div>

                    <div>
                      <label>বিবরণ / নোট (ঐচ্ছিক)</label>
                      <input
                        placeholder="যেমন: কাস্টমার ক্যাশ-ইন / সেন্ড মানি"
                        value={outDesc}
                        onChange={(e) => setOutDesc(e.target.value)}
                      />
                    </div>

                    {/* Live Summary Preview for Flow OUT */}
                    <div
                      style={{
                        gridColumn: '1 / -1',
                        background: '#fef2f2',
                        padding: '12px 16px',
                        borderRadius: 10,
                        border: '1px solid #fecaca',
                      }}
                    >
                      <div style={{ fontWeight: 'bold', color: '#991b1b', marginBottom: 6 }}>
                        💡 লেনদেনের হিসাব বিবরণী:
                      </div>
                      <div style={{ fontSize: 13, lineHeight: 1.8, color: '#7f1d1d' }}>
                        • আপনার বিকাশ অ্যাকাউন্ট থেকে ব্যালেন্স কাটবে: <b style={{ color: '#dc2626' }}>-{taka(Number(outDigitalAmount) || 0)}</b>
                        <br />• বিকাশ ক্যাশে এখন জমা হবে: <b style={{ color: '#16a34a' }}>
                          {outIsBaki
                            ? `+${taka(Math.min(Number(outReceivedCash) || (Number(outDigitalAmount) + Number(outProfit)) || 0, outPaidNow !== '' ? Number(outPaidNow) || 0 : 0))}`
                            : outTookCash
                            ? `+${taka(Number(outReceivedCash) || (Number(outDigitalAmount) + Number(outProfit)) || 0)}`
                            : '৳০ (ক্যাশ জমা হয়নি)'}
                        </b>
                        {outIsBaki && (
                          <>
                            <br />• বাকি খাতায় পাওনা উঠবে: <b style={{ color: '#dc2626' }}>
                              +{taka(Math.max(0, (Number(outReceivedCash) || (Number(outDigitalAmount) + Number(outProfit)) || 0) - (outPaidNow !== '' ? Number(outPaidNow) || 0 : 0)))}
                            </b>
                          </>
                        )}
                        <br />• আপনার নিট লাভ: <b style={{ color: '#16a34a' }}>+{taka(Number(outProfit) || 0)}</b>
                      </div>
                    </div>

                    <button
                      className="btn red"
                      style={{ gridColumn: '1 / -1', marginTop: 6, fontSize: 15, padding: '10px 14px' }}
                      disabled={loading}
                    >
                      {loading ? 'সংরক্ষণ হচ্ছে...' : '🔴 অ্যাকাউন্ট থেকে টাকা বের নিশ্চিত করুন'}
                    </button>
                  </>
                )}
              </form>
            </div>
          )}

          {/* Agent Transaction Form */}
          {bkashType === 'agent' && (
            <form className="form-grid mt8" onSubmit={submitAgentTx}>
              <div>
                <label>এজেন্ট লেনদেনের ধরণ</label>
                <select value={agentTxType} onChange={(e) => setAgentTxType(e.target.value)}>
                  <option value="agent_cashin">📤 এজেন্ট ক্যাশ-ইন (Customer Cash In)</option>
                  <option value="agent_cashout">📥 এজেন্ট ক্যাশ-আউট (Customer Cash Out)</option>
                </select>
              </div>

              <div>
                <label>টাকার পরিমাণ (৳)</label>
                <input
                  type="number"
                  placeholder="যেমন: ৫০০০"
                  value={agentAmount}
                  onChange={(e) => setAgentAmount(e.target.value)}
                  required
                />
              </div>

              <div>
                <label>হাজারে এজেন্ট কমিশন (৳)</label>
                <input
                  type="number"
                  step="0.01"
                  placeholder="৪.১৪"
                  value={agentCommRate}
                  onChange={(e) => setAgentCommRate(e.target.value)}
                />
              </div>

              <div>
                <label>হিসাবকৃত অর্জিত কমিশন (৳)</label>
                <input
                  type="number"
                  step="0.01"
                  value={agentCommAmount}
                  onChange={(e) => setAgentCommAmount(e.target.value)}
                />
              </div>

              <div style={{ gridColumn: '1 / -1', background: '#fdf4ff', padding: '10px 14px', borderRadius: 8, border: '1px solid #f5d0fe' }}>
                <div style={{ fontSize: 13, color: '#86198f', lineHeight: 1.8 }}>
                  {agentTxType === 'agent_cashin' ? (
                    <>
                      • কাস্টমার থেকে নগদ ক্যাশ পাবেন: <b className="green">+{taka(Number(agentAmount) || 0)}</b> (ক্যাশবাক্স বাড়বে)
                      <br />• এজেন্টের ডিজিটাল ওয়ালেট থেকে ব্যালেন্স কমবে: <b className="red">-{taka(Number(agentAmount) || 0)}</b>
                    </>
                  ) : (
                    <>
                      • কাস্টমারকে নগদ ক্যাশ দেবেন: <b className="red">-{taka(Number(agentAmount) || 0)}</b> (ক্যাশবাক্স কমবে)
                      <br />• এজেন্টের ডিজিটাল ওয়ালেটে ব্যালেন্স বাড়বে: <b className="pink">+{taka(Number(agentAmount) || 0)}</b>
                    </>
                  )}
                  <br />• বিকাশ থেকে আপনার অর্জিত কমিশন/লাভ: <b className="green">+{taka(Number(agentCommAmount) || 0)}</b>
                </div>
              </div>

              {/* Agent Baki Toggle */}
              <div
                style={{
                  gridColumn: '1 / -1',
                  background: agentIsBaki ? '#fff7ed' : '#f8fafc',
                  border: agentIsBaki ? '1.5px solid #fdba74' : '1px solid var(--border)',
                  padding: '10px 14px',
                  borderRadius: 8,
                  display: 'grid',
                  gap: 8,
                }}
              >
                <div className="flex" style={{ gap: 8, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className={`btn sm ${!agentIsBaki ? 'green' : 'gray'}`}
                    style={{ flex: 1 }}
                    onClick={() => setAgentIsBaki(false)}
                  >
                    💵 পুরো নগদ পরিশোধ
                  </button>
                  <button
                    type="button"
                    className={`btn sm ${agentIsBaki ? 'red' : 'gray'}`}
                    style={{ flex: 1, background: agentIsBaki ? (agentTxType === 'agent_cashout' ? '#d97706' : '#dc2626') : undefined }}
                    onClick={() => setAgentIsBaki(true)}
                  >
                    {agentTxType === 'agent_cashout' ? '🧾 আমি বাকি রাখলাম (দেনা)' : '🧾 কাস্টমার পরে দিবে (পাওনা)'}
                  </button>
                </div>
                {agentIsBaki && (
                  <div className="form-grid two" style={{ gap: 8 }}>
                    <div>
                      <label>কাস্টমারের নাম *</label>
                      <input required value={agentCustName} onChange={(e) => setAgentCustName(e.target.value)} placeholder="নাম লিখুন" style={{ background: '#fff' }} />
                    </div>
                    <div>
                      <label>মোবাইল নম্বর *</label>
                      <input required value={agentCustPhone} onChange={(e) => setAgentCustPhone(e.target.value)} placeholder="01XXXXXXXXX" style={{ background: '#fff' }} />
                    </div>
                    <div>
                      <label>এখন নগদ {agentTxType === 'agent_cashout' ? 'দিয়েছি' : 'পেয়েছি'} (৳)</label>
                      <input type="number" min="0" value={agentPaidNow} onChange={(e) => setAgentPaidNow(e.target.value)} placeholder="০ (পুরোটাই বাকি)" style={{ background: '#fff' }} />
                    </div>
                    <div>
                      <label>কবে {agentTxType === 'agent_cashout' ? 'দেবো' : 'দিবে'} (ঐচ্ছিক)</label>
                      <input type="date" value={agentDueDate} onChange={(e) => setAgentDueDate(e.target.value)} style={{ background: '#fff' }} />
                    </div>
                  </div>
                )}
              </div>

              <div style={{ gridColumn: '1 / -1' }}>
                <label>বিবরণ</label>
                <input value={agentDesc} onChange={(e) => setAgentDesc(e.target.value)} placeholder="বিবরণ লিখুন" />
              </div>

              <button className="btn pink" style={{ gridColumn: '1 / -1', marginTop: 6 }} disabled={loading}>
                {loading ? 'সংরক্ষণ হচ্ছে...' : '✅ এজেন্ট লেনদেন নিশ্চিত করুন'}
              </button>
            </form>
          )}

          {/* Bundle Expense Form */}
          {bkashType === 'bundle' && (
            <form className="form-grid mt8" onSubmit={submitBundleTx}>
              <div style={{ gridColumn: '1 / -1', background: '#fffbeb', border: '1px solid #fde68a', padding: '12px 14px', borderRadius: 8 }}>
                <div style={{ fontWeight: 'bold', color: '#92400e', fontSize: 14 }}>
                  📦 সেন্ড মানি বান্ডেল ক্রয় / সিম খরচ এন্ট্রি
                </div>
                <div style={{ fontSize: 12.5, color: '#b45309', marginTop: 4 }}>
                  পার্সোনাল সিমে সেন্ড মানি করতে বিকাশ যে বান্ডেল প্যাক কিনতে হয়, তার খরচ এখানে যুক্ত করুন। এটি সংশ্লিষ্ট সিম এবং চলতি মাসের বিকাশ নিট লাভ থেকে স্বয়ংক্রিয়ভাবে বিয়োগ (-) হবে।
                </div>
              </div>

              <div style={{ gridColumn: '1 / -1' }}>
                <label style={{ fontWeight: 'bold' }}>কোন সিমের জন্য বান্ডেল কেনা হলো? *</label>
                <select value={bundleAccountId} onChange={(e) => setBundleAccountId(e.target.value)} required>
                  <option value="">-- বিকাশ সিম নির্বাচন করুন --</option>
                  {accounts.map((acc) => (
                    <option key={acc._id} value={acc._id}>
                      {acc.number} {acc.name ? `(${acc.name})` : ''} [{acc.accountType === 'agent' ? 'এজেন্ট' : 'পার্সোনাল'}] - বর্তমান ব্যালেন্স: {taka(acc.balance)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label>বান্ডেল প্যাকের খরচ (৳) *</label>
                <input
                  type="number"
                  placeholder="যেমন: ৫০ বা ৭৫"
                  value={bundleAmount}
                  onChange={(e) => setBundleAmount(e.target.value)}
                  required
                />
              </div>

              <div>
                <label>পেমেন্ট মাধ্যম *</label>
                <select value={bundlePaymentSource} onChange={(e) => setBundlePaymentSource(e.target.value)}>
                  <option value="sim_balance">📱 এই সিমের বিকাশ ব্যালেন্স থেকে কাটা হয়েছে</option>
                  <option value="cash">💵 দোকানের নগদ ক্যাশ দিয়ে কেনা হয়েছে</option>
                </select>
              </div>

              <div style={{ gridColumn: '1 / -1' }}>
                <label>বান্ডেল বিবরণ / নোট</label>
                <input
                  value={bundleDesc}
                  onChange={(e) => setBundleDesc(e.target.value)}
                  placeholder="যেমন: ৫০ টি সেন্ড মানি বান্ডেল প্যাক"
                />
              </div>

              <button className="btn pink" style={{ gridColumn: '1 / -1', marginTop: 6 }} disabled={loading}>
                {loading ? 'সংরক্ষণ হচ্ছে...' : '📦 বান্ডেল খরচ সংরক্ষণ করুন (- লাভ থেকে কাটুন)'}
              </button>
            </form>
          )}

          {/* B2B Cash Exchange Form (Free: 0 profit, 0 loss) */}
          {bkashType === 'b2b' && (
            <div className="mt8">
              {/* Informative Header Banner */}
              <div
                style={{
                  background: '#eff6ff',
                  border: '1px solid #bfdbfe',
                  borderRadius: 10,
                  padding: '12px 16px',
                  marginBottom: 14,
                }}
              >
                <div style={{ fontWeight: 'bold', color: '#1e40af', fontSize: 14 }}>
                  🤝 B2B ক্যাশ বিনিময় (সম্পূর্ণ ফ্রি - লাভ ০, লস ০)
                </div>
                <div style={{ fontSize: 12.5, color: '#1d4ed8', marginTop: 4, lineHeight: 1.6 }}>
                  অন্য দোকানদার বা পার্টনারের সাথে সরাসরি ক্যাশ ও বিকাশ ব্যালেন্স বিনিময়। এতে কোনো লাভ বা খরচ কাটা হবে না।
                </div>
              </div>

              {/* 2 Clear Options Toggle */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
                  gap: 10,
                  marginBottom: 16,
                }}
              >
                <button
                  type="button"
                  style={{
                    padding: '12px 14px',
                    borderRadius: 10,
                    border: b2bFlow === 'in' ? '2px solid #16a34a' : '1px solid var(--border)',
                    background: b2bFlow === 'in' ? '#f0fdf4' : '#ffffff',
                    cursor: 'pointer',
                    textAlign: 'left',
                    transition: 'all 0.2s',
                  }}
                  onClick={() => setB2bFlow('in')}
                >
                  <div style={{ fontWeight: 'bold', fontSize: 14, color: '#15803d' }}>
                    🟢 ১. B2B ক্যাশ নিলাম
                  </div>
                  <div style={{ fontSize: 11.5, color: '#166534', marginTop: 4, lineHeight: 1.4 }}>
                    • ক্যাশবাক্সে নগদ টাকা ঢুকবে (+)<br />
                    • বিকাশ সিম থেকে ব্যালেন্স পাঠাবো (−)<br />
                    • লাভ/লস: ৳০ (ফ্রি)
                  </div>
                </button>

                <button
                  type="button"
                  style={{
                    padding: '12px 14px',
                    borderRadius: 10,
                    border: b2bFlow === 'out' ? '2px solid #dc2626' : '1px solid var(--border)',
                    background: b2bFlow === 'out' ? '#fef2f2' : '#ffffff',
                    cursor: 'pointer',
                    textAlign: 'left',
                    transition: 'all 0.2s',
                  }}
                  onClick={() => setB2bFlow('out')}
                >
                  <div style={{ fontWeight: 'bold', fontSize: 14, color: '#dc2626' }}>
                    🔴 ২. B2B ক্যাশ দিলাম
                  </div>
                  <div style={{ fontSize: 11.5, color: '#991b1b', marginTop: 4, lineHeight: 1.4 }}>
                    • ক্যাশবাক্স থেকে নগদ দেবো (−)<br />
                    • বিকাশ সিমে ব্যালেন্স গ্রহণ করবো (+)<br />
                    • লাভ/লস: ৳০ (ফ্রি)
                  </div>
                </button>
              </div>

              <form className="form-grid" onSubmit={submitB2bTx}>
                <div style={{ gridColumn: '1 / -1' }}>
                  <label style={{ fontWeight: 'bold' }}>
                    টাকার পরিমাণ (৳) *
                  </label>
                  <input
                    type="number"
                    style={{ fontSize: 18, fontWeight: 'bold' }}
                    placeholder="যেমন: ১০০০০"
                    value={b2bAmount}
                    onChange={(e) => setB2bAmount(e.target.value)}
                    required
                  />
                  <div className="flex align-center mt4" style={{ gap: 6, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: 11, color: 'var(--muted)' }}>কুইক এমাউন্ট:</span>
                    {[1000, 2000, 5000, 10000, 20000, 50000, 100000].map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        className="btn sm"
                        style={{
                          padding: '2px 8px',
                          fontSize: 11,
                          background: b2bAmount === String(amt) ? '#2563eb' : '#f1f5f9',
                          color: b2bAmount === String(amt) ? '#fff' : 'var(--text)',
                          border: 'none',
                          borderRadius: 4,
                        }}
                        onClick={() => setB2bAmount(String(amt))}
                      >
                        ৳{amt.toLocaleString('en-IN')}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label>দোকানদার / পার্টনারের নাম বা নম্বর (ঐচ্ছিক)</label>
                  <input
                    placeholder="যেমন: রাজু স্টোর / 017xxxxxxxx"
                    value={b2bPartnerName}
                    onChange={(e) => setB2bPartnerName(e.target.value)}
                  />
                </div>

                <div>
                  <label>বিবরণ / নোট (ঐচ্ছিক)</label>
                  <input
                    placeholder="যেমন: জরুরি ক্যাশ বিনিময়"
                    value={b2bDesc}
                    onChange={(e) => setB2bDesc(e.target.value)}
                  />
                </div>

                {/* Live Preview of B2B Free Exchange */}
                <div
                  style={{
                    gridColumn: '1 / -1',
                    background: b2bFlow === 'in' ? '#f0fdf4' : '#eff6ff',
                    padding: '12px 16px',
                    borderRadius: 10,
                    border: `1px solid ${b2bFlow === 'in' ? '#86efac' : '#bfdbfe'}`,
                  }}
                >
                  <div
                    style={{
                      fontWeight: 'bold',
                      color: b2bFlow === 'in' ? '#15803d' : '#1d4ed8',
                      marginBottom: 6,
                    }}
                  >
                    💡 লেনদেনের হিসাব বিবরণী (সম্পূর্ণ ফ্রি - কোনো ফি বা লাভ নেই):
                  </div>
                  <div
                    style={{
                      fontSize: 13,
                      lineHeight: 1.8,
                      color: b2bFlow === 'in' ? '#166534' : '#1e40af',
                    }}
                  >
                    {b2bFlow === 'in' ? (
                      <>
                        • আপনার ক্যাশবাক্সে নগদ টাকা জমা হবে: <b style={{ color: '#16a34a' }}>+{taka(Number(b2bAmount) || 0)}</b> (ক্যাশবাক্স বাড়বে)
                        <br />• আপনার বিকাশ সিম থেকে ব্যালেন্স কমবে: <b style={{ color: '#dc2626' }}>-{taka(Number(b2bAmount) || 0)}</b> (ব্যালেন্স কাটা)
                        <br />• কমিশন / লাভ / ক্ষতি: <b style={{ color: '#64748b' }}>৳০ (সম্পূর্ণ ফ্রি)</b>
                      </>
                    ) : (
                      <>
                        • আপনার ক্যাশবাক্স থেকে নগদ ক্যাশ বের হবে: <b style={{ color: '#dc2626' }}>-{taka(Number(b2bAmount) || 0)}</b> (ক্যাশবাক্স কমবে)
                        <br />• আপনার বিকাশ সিমে ডিজিটাল ব্যালেন্স যোগ হবে: <b style={{ color: '#16a34a' }}>+{taka(Number(b2bAmount) || 0)}</b> (ব্যালেন্স বাড়বে)
                        <br />• কমিশন / লাভ / ক্ষতি: <b style={{ color: '#64748b' }}>৳০ (সম্পূর্ণ ফ্রি)</b>
                      </>
                    )}
                  </div>
                </div>

                <button
                  type="submit"
                  className={`btn ${b2bFlow === 'in' ? 'green' : 'blue'}`}
                  style={{ gridColumn: '1 / -1', marginTop: 6, fontSize: 15, padding: '10px 14px' }}
                  disabled={loading}
                >
                  {loading
                    ? 'সংরক্ষণ হচ্ছে...'
                    : b2bFlow === 'in'
                    ? '🟢 B2B ক্যাশ গ্রহণ নিশ্চিত করুন (ফ্রি)'
                    : '🔴 B2B ক্যাশ প্রদান নিশ্চিত করুন (ফ্রি)'}
                </button>
              </form>
            </div>
          )}
        </div>

        {/* Right: History & Ledger Table */}
        <div className="card">
          <div className="flex between align-center mb8">
            <h3>📋 সাম্প্রতিক bKash লেনদেন ও লেজার</h3>
          </div>

          <div className="table-wrap mt8" style={{ maxHeight: 520, overflowY: 'auto' }}>
            <table>
              <thead>
                <tr>
                  <th>তারিখ ও নম্বর</th>
                  <th>টাইপ ও বিবরণ</th>
                  <th>টাকা</th>
                  <th>লাভ / খরচ</th>
                  <th>অবশিষ্ট ব্যালেন্স</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {txns.map((t) => {
                  const isPlus = ['cust_cashout', 'agent_cashout', 'income', 'sale', 'b2b_receive', 'cashout', 'balance_in', 'b2b_cash_out'].includes(t.type);
                  const isBundle = t.type === 'bundle_expense';
                  const isB2bIn = t.type === 'b2b_cash_in';
                  const isB2bOut = t.type === 'b2b_cash_out';
                  const isPersonalIn = t.type === 'balance_in' || t.type === 'cust_cashout';
                  const isPersonalOut = t.type === 'balance_out' || t.type === 'cust_cashin' || t.type === 'self_cashout';

                  let badgeLabel = 'Personal';
                  let badgeClass = 'pink';
                  if (isBundle) {
                    badgeLabel = 'বান্ডেল খরচ';
                    badgeClass = 'amber';
                  } else if (isB2bIn) {
                    badgeLabel = '🤝 B2B ক্যাশ নিলাম (ফ্রি)';
                    badgeClass = 'green';
                  } else if (isB2bOut) {
                    badgeLabel = '🤝 B2B ক্যাশ দিলাম (ফ্রি)';
                    badgeClass = 'blue';
                  } else if (t.bkashType === 'agent') {
                    badgeLabel = isPlus ? 'এজেন্ট ক্যাশআউট' : 'এজেন্ট ক্যাশইন';
                    badgeClass = 'blue';
                  } else if (isPersonalIn) {
                    badgeLabel = '🟢 টাকা যোগ (+)';
                    badgeClass = 'green';
                  } else if (isPersonalOut) {
                    badgeLabel = '🔴 টাকা বের (−)';
                    badgeClass = 'red';
                  }

                  return (
                    <tr key={t._id}>
                      <td>
                        <div style={{ fontSize: 11, color: 'var(--muted)' }}>
                          {new Date(t.date).toLocaleDateString('bn-BD')} {new Date(t.date).toLocaleTimeString('bn-BD', { hour: '2-digit', minute: '2-digit' })}
                        </div>
                        <b>{t.accountNumber || 'মূল অ্যাকাউন্ট'}</b>
                      </td>
                      <td>
                        <span className={`badge ${badgeClass}`} style={{ fontSize: 10 }}>
                          {badgeLabel}
                        </span>
                        {t.isBaki && (
                          <span
                            className={`badge ${t.bakiType === 'payable' ? 'amber' : 'red'}`}
                            style={{ fontSize: 10, marginLeft: 4 }}
                          >
                            {t.bakiType === 'payable' ? `আমি দেনা: ${taka(t.bakiAmount)}` : `পাওনা: ${taka(t.bakiAmount)}`}
                          </span>
                        )}
                        <div style={{ fontSize: 12, fontWeight: 'bold', marginTop: 2 }}>{t.description}</div>
                        {t.isBaki && (t.customerName || t.customerPhone) && (
                          <div style={{ fontSize: 11, color: '#9a3412', fontWeight: 600 }}>
                            👤 {t.customerName} {t.customerPhone ? `(${t.customerPhone})` : ''}
                            {t.dueDate ? ` • 📅 ${new Date(t.dueDate).toLocaleDateString('bn-BD')}` : ''}
                          </div>
                        )}
                        {t.ref && <div style={{ fontSize: 11, color: 'var(--muted)' }}>রেফ/পার্টনার: {t.ref}</div>}
                        {isB2bIn && (
                          <div style={{ fontSize: 11, color: '#16a34a', fontWeight: 'bold' }}>
                            💵 ড্রয়ারে ক্যাশ জমা: +{taka(t.cashAmount || t.amount)} (ফ্রি)
                          </div>
                        )}
                        {isB2bOut && (
                          <div style={{ fontSize: 11, color: '#dc2626', fontWeight: 'bold' }}>
                            💸 ড্রয়ার থেকে ক্যাশ দেওয়া: -{taka(t.cashAmount || t.amount)} (ফ্রি)
                          </div>
                        )}
                        {!isB2bIn && !isB2bOut && t.cashAmount > 0 && isPlus && (
                          <div style={{ fontSize: 11, color: '#dc2626' }}>
                            💸 ক্যাশ প্রদান: {taka(t.cashAmount)}
                          </div>
                        )}
                        {!isB2bIn && !isB2bOut && t.cashAmount > 0 && !isPlus && !isBundle && (
                          <div style={{ fontSize: 11, color: '#16a34a' }}>
                            💵 ক্যাশ গ্রহণ: {taka(t.cashAmount)}
                          </div>
                        )}
                      </td>
                      <td>
                        <b style={{ color: isPlus ? 'green' : 'red' }}>
                          {isPlus ? '+' : '−'}{taka(t.amount)}
                        </b>
                      </td>
                      <td>
                        {isBundle ? (
                          <b className="red">-{taka(t.amount)}</b>
                        ) : (isB2bIn || isB2bOut) ? (
                          <span style={{ color: '#64748b', fontSize: 12, fontWeight: 'bold' }}>৳০ (ফ্রি)</span>
                        ) : t.profit > 0 ? (
                          <b className="green">+{taka(t.profit)}</b>
                        ) : t.profit < 0 ? (
                          <b className="red">{taka(t.profit)}</b>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td>
                        <span className="muted">{t.balanceAfter !== undefined ? taka(t.balanceAfter) : '—'}</span>
                      </td>
                      <td>
                        <button className="btn sm red" onClick={() => handleDeleteTx(t._id)}>🗑</button>
                      </td>
                    </tr>
                  );
                })}
                {txns.length === 0 && (
                  <tr>
                    <td colSpan={6} className="empty">
                      কোনো লেনদেনের রেকর্ড পাওয়া যায়নি
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* ================= bKash পাওনা ও দেনা তালিকা (List View with Collect & Pay) ================= */}
      <div id="bkash-baki-section" className="card mt" style={{ marginTop: 18, borderTop: '4px solid #0f172a' }}>
        <div className="flex between align-center" style={{ flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
          <div>
            <h3 style={{ margin: 0 }}>🧾 বিকাশ পাওনা ও দেনা তালিকা</h3>
            <div className="muted" style={{ fontSize: 12, marginTop: 2 }}>
              কার থেকে কত পাবেন (জমা নিন) এবং আপনার থেকে কে কত পায় (পরিশোধ করুন)
            </div>
          </div>

          <div className="flex" style={{ gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn sm green"
              onClick={() => openAddBakiModal('receivable')}
            >
              + পাওনা লিখুন
            </button>
            <button
              type="button"
              className="btn sm"
              style={{ background: '#d97706', color: '#fff' }}
              onClick={() => openAddBakiModal('payable')}
            >
              + দেনা লিখুন
            </button>
            <Link href="/admin/baki" className="btn sm gray">
              সম্পূর্ণ বাকি খাতা →
            </Link>
          </div>
        </div>

        {/* Filter Pills + Search + Toggle */}
        <div className="flex between align-center" style={{ gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
          <div className="flex" style={{ gap: 6, flexWrap: 'wrap' }}>
            <button
              type="button"
              className={`btn sm ${bakiFilter === 'all' ? 'blue' : 'gray'}`}
              onClick={() => setBakiFilter('all')}
            >
              সব ({allBakiGroups.length})
            </button>
            <button
              type="button"
              className={`btn sm ${bakiFilter === 'receivable' ? 'green' : 'gray'}`}
              onClick={() => setBakiFilter('receivable')}
            >
              📥 কার থেকে পাই ({receivableGroups.length}) • {taka(totalReceivable)}
            </button>
            <button
              type="button"
              className={`btn sm ${bakiFilter === 'payable' ? 'red' : 'gray'}`}
              style={{ background: bakiFilter === 'payable' ? '#d97706' : undefined }}
              onClick={() => setBakiFilter('payable')}
            >
              📤 কে পায় / দেনা ({payableGroups.length}) • {taka(totalPayable)}
            </button>
          </div>

          <div className="flex align-center" style={{ gap: 8, flexWrap: 'wrap' }}>
            <input
              type="text"
              placeholder="নাম বা নম্বর খুঁজুন..."
              value={bakiSearch}
              onChange={(e) => setBakiSearch(e.target.value)}
              style={{ width: 210, maxWidth: '100%', padding: '7px 10px', borderRadius: 8, border: '1px solid var(--border)' }}
            />
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, cursor: 'pointer', margin: 0, color: 'var(--muted)' }}>
              <input
                type="checkbox"
                checked={bakiShowAllShop}
                onChange={(e) => setBakiShowAllShop(e.target.checked)}
              />
              সব দোকানের বাকি দেখাও
            </label>
          </div>
        </div>

        {/* Clean Responsive List */}
        {filteredBakiGroups.length === 0 ? (
          <div className="empty" style={{ padding: '24px 16px' }}>
            {bakiSearch.trim()
              ? '🔍 এই নামে বা নম্বরে কোনো পাওনা/দেনা পাওয়া যায়নি'
              : bakiShowAllShop
              ? '✅ কোনো বাকি বা দেনা নেই!'
              : '✅ বিকাশের কোনো পাওনা বা দেনা নেই! উপরের "+ পাওনা লিখুন" বা "+ দেনা লিখুন" বাটনে ক্লিক করে যোগ করতে পারেন।'}
          </div>
        ) : (
          <div style={{ display: 'grid', gap: 10 }}>
            {filteredBakiGroups.map((item) => {
              const isPayable = item.kind === 'payable';
              return (
                <div
                  key={item.key}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 12,
                    padding: '12px 14px',
                    borderRadius: 10,
                    background: isPayable ? '#fff7ed' : '#f0fdf4',
                    border: `1.5px solid ${isPayable ? '#fdba74' : '#86efac'}`,
                  }}
                >
                  <div style={{ flex: '1 1 220px', minWidth: 0 }}>
                    <div className="flex align-center" style={{ gap: 6, flexWrap: 'wrap' }}>
                      <span
                        className={`badge ${isPayable ? 'amber' : 'green'}`}
                        style={{ fontSize: 11 }}
                      >
                        {isPayable ? '📤 আমি দেবো (দেনা)' : '📥 আমি পাবো (পাওনা)'}
                      </span>
                      <b style={{ fontSize: 15.5, color: '#0f172a' }}>{item.customerName}</b>
                      {item.records.length > 1 && (
                        <span className="muted" style={{ fontSize: 11 }}>
                          ({item.records.length} টি হিসাব)
                        </span>
                      )}
                    </div>

                    <div style={{ fontSize: 12.5, color: '#334155', marginTop: 4, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                      {item.customerPhone && (
                        <a href={`tel:${item.customerPhone}`} style={{ color: '#2563eb', textDecoration: 'none', fontWeight: 600 }}>
                          📞 {item.customerPhone}
                        </a>
                      )}
                      {item.dueDate && (
                        <span style={{ color: isPayable ? '#c2410c' : '#b91c1c', fontWeight: 600 }}>
                          📅 তারিখ: {new Date(item.dueDate).toLocaleDateString('bn-BD')}
                        </span>
                      )}
                      {item.latestDate && (
                        <span className="muted">
                          সর্বশেষ: {new Date(item.latestDate).toLocaleDateString('bn-BD')}
                        </span>
                      )}
                    </div>

                    {item.notes.length > 0 && (
                      <div style={{ fontSize: 11.5, color: '#64748b', marginTop: 3 }}>
                        {item.notes.join(' | ')}
                      </div>
                    )}
                  </div>

                  <div className="flex align-center" style={{ gap: 10, flexWrap: 'wrap' }}>
                    <div style={{ textAlign: 'right', minWidth: 96 }}>
                      <div style={{ fontSize: 11, color: isPayable ? '#9a3412' : '#166534', fontWeight: 600 }}>
                        {isPayable ? 'পরিশোধযোগ্য' : 'প্রাপ্য'}
                      </div>
                      <div style={{ fontSize: 20, fontWeight: 800, color: isPayable ? '#c2410c' : '#15803d' }}>
                        {taka(item.totalAmount)}
                      </div>
                    </div>

                    <div className="flex" style={{ gap: 6 }}>
                      <button
                        type="button"
                        className={`btn sm ${isPayable ? 'red' : 'green'}`}
                        style={{
                          background: isPayable ? '#d97706' : '#16a34a',
                          color: '#fff',
                          fontWeight: 'bold',
                        }}
                        onClick={() => openBakiSettleModal(item)}
                        disabled={loading}
                      >
                        {isPayable ? '💸 পরিশোধ করুন' : '💵 জমা নিন'}
                      </button>
                      <button
                        type="button"
                        className="btn sm gray"
                        title="তালিকা থেকে মুছুন"
                        onClick={() => handleDeleteBakiGroup(item)}
                        disabled={loading}
                      >
                        🗑
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Add New Account Modal */}
      {showAccModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.5)',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            zIndex: 9999,
          }}
        >
          <div className="card" style={{ width: '420px', maxWidth: '90%', background: '#fff' }}>
            <h3>➕ নতুন bKash নম্বর যুক্ত করুন</h3>
            <form className="form-grid mt8" onSubmit={handleAddAccount}>
              <div>
                <label>অ্যাকাউন্ট টাইপ</label>
                <select value={newAccType} onChange={(e) => setNewAccType(e.target.value)}>
                  <option value="personal">পার্সোনাল (Personal SIM)</option>
                  <option value="agent">এজেন্ট (Agent Wallet)</option>
                </select>
              </div>

              <div>
                <label>মোবাইল নম্বর *</label>
                <input
                  placeholder="01XXXXXXXXX"
                  value={newAccNumber}
                  onChange={(e) => setNewAccNumber(e.target.value)}
                  required
                />
              </div>

              <div>
                <label>লেবেল / নাম (ঐচ্ছিক)</label>
                <input
                  placeholder="যেমন: সিম ১, মেইন শপ"
                  value={newAccName}
                  onChange={(e) => setNewAccName(e.target.value)}
                />
              </div>

              <div>
                <label>বর্তমান প্রাথমিক ব্যালেন্স (৳)</label>
                <input
                  type="number"
                  value={newAccBalance}
                  onChange={(e) => setNewAccBalance(e.target.value)}
                />
              </div>

              <div className="flex gap mt" style={{ gridColumn: '1 / -1' }}>
                <button type="submit" className="btn green" style={{ flex: 1 }} disabled={loading}>
                  সংরক্ষণ করুন
                </button>
                <button type="button" className="btn gray" onClick={() => setShowAccModal(false)}>
                  বাতিল
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Quick Add Capital From Home Modal directly from bKash counter */}
      {showAddCashModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.5)',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            zIndex: 9999,
          }}
        >
          <div className="card" style={{ width: '460px', maxWidth: '92%', background: '#fff' }}>
            <div className="flex between align-center mb8">
              <h3 style={{ margin: 0 }}>🏠 বাড়ি থেকে আনা ক্যাশ ড্রয়ারে জমা করুন</h3>
              <button className="btn sm text gray" onClick={() => setShowAddCashModal(false)}>✕</button>
            </div>
            <div style={{ fontSize: 13, color: '#64748b', marginBottom: 12 }}>
              বিকাশ ক্যাশআউট সার্ভিস দেওয়া এবং পাইকারি নতুন মাল কেনার জন্য বাড়ি থেকে আনা নগদ টাকা ক্যাশবাক্সে জমা করুন।
            </div>
            <form className="form-grid mt8" onSubmit={handleAddHomeCash}>
              <div style={{ gridColumn: '1 / -1' }}>
                <label style={{ fontWeight: 'bold' }}>টাকার পরিমাণ (৳) *</label>
                <input
                  type="number"
                  placeholder="যেমন: ২০০০০"
                  value={homeCashAmount}
                  onChange={(e) => setHomeCashAmount(e.target.value)}
                  style={{ fontSize: 17, fontWeight: 'bold' }}
                  required
                  autoFocus
                />
              </div>

              <div style={{ gridColumn: '1 / -1' }}>
                <label>বিবরণ / উদ্দেশ্য</label>
                <input
                  value={homeCashDesc}
                  onChange={(e) => setHomeCashDesc(e.target.value)}
                  placeholder="বিকাশের ক্যাশ আউট ও নতুন মাল কেনার জন্য বাড়ি থেকে আনা ক্যাশ"
                />
              </div>

              <div
                style={{
                  gridColumn: '1 / -1',
                  background: '#f0fdf4',
                  padding: '10px 14px',
                  borderRadius: 8,
                  fontSize: 12.5,
                  color: '#166534',
                }}
              >
                💡 এই টাকাটি আপনার বর্তমান ক্যাশবাক্স এবং বাড়ি থেকে আনা মূলধনের সাথে সরাসরি যোগ হবে।
              </div>

              <div className="flex gap mt" style={{ gridColumn: '1 / -1' }}>
                <button type="submit" className="btn green" style={{ flex: 1 }} disabled={loading}>
                  {loading ? 'সংরক্ষণ হচ্ছে...' : '➕ ক্যাশবাক্সে জমা নিশ্চিত করুন'}
                </button>
                <button type="button" className="btn gray" onClick={() => setShowAddCashModal(false)}>
                  বাতিল
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Account & Balance Modal */}
      {editingAccount && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.5)',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            zIndex: 9999,
          }}
        >
          <div className="card" style={{ width: '460px', maxWidth: '92%', background: '#fff' }}>
            <div className="flex between align-center mb8">
              <h3 style={{ margin: 0, color: '#ec4899' }}>📱 বিকাশ ব্যালেন্স ও অ্যাকাউন্ট এডিট</h3>
              <button className="btn sm text gray" onClick={() => setEditingAccount(null)}>✕</button>
            </div>

            <form className="form-grid mt8" onSubmit={handleUpdateAccount}>
              <div style={{ gridColumn: '1 / -1' }}>
                <label style={{ fontWeight: 'bold' }}>মোবাইল নম্বর *</label>
                <input
                  value={editAccNumber}
                  onChange={(e) => setEditAccNumber(e.target.value)}
                  placeholder="017xxxxxxxx"
                  required
                />
              </div>

              <div>
                <label>নাম / সিমের নোট (ঐচ্ছিক)</label>
                <input
                  value={editAccName}
                  onChange={(e) => setEditAccName(e.target.value)}
                  placeholder="যেমন: মালিকের সিম, দোকান..."
                />
              </div>

              <div>
                <label>অ্যাকাউন্ট টাইপ</label>
                <select value={editAccType} onChange={(e) => setEditAccType(e.target.value)}>
                  <option value="personal">👤 পার্সোনাল (Personal)</option>
                  <option value="agent">🏪 এজেন্ট (Agent)</option>
                </select>
              </div>

              <div style={{ gridColumn: '1 / -1' }}>
                <label style={{ fontWeight: 'bold', color: '#ec4899' }}>বর্তমান ডিজিটাল ব্যালেন্স (৳) *</label>
                <input
                  type="number"
                  step="0.01"
                  value={editAccBalance}
                  onChange={(e) => setEditAccBalance(e.target.value)}
                  placeholder="যেমন: ১৫০০০"
                  style={{ fontSize: 18, fontWeight: 'bold', color: '#be185d', borderColor: '#f472b6' }}
                  required
                  autoFocus
                />
                <small style={{ color: '#9d174d', display: 'block', marginTop: 4 }}>
                  💡 সিমে বর্তমানে প্রকৃতপক্ষে যত টাকা ব্যালেন্স আছে তা এখানে লিখে সংরক্ষণ করুন।
                </small>
              </div>

              <div className="flex gap mt" style={{ gridColumn: '1 / -1', marginTop: 8 }}>
                <button type="submit" className="btn pink" style={{ flex: 1, fontWeight: 'bold' }} disabled={loading}>
                  {loading ? 'আপডেট হচ্ছে...' : '💾 ব্যালেন্স সংরক্ষণ করুন'}
                </button>
                <button type="button" className="btn gray" onClick={() => setEditingAccount(null)}>
                  বাতিল
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* bKash Baki Settle Modal (জমা নিন / পরিশোধ করুন) */}
      {bakiSettleModal.open && bakiSettleModal.item && (() => {
        const it = bakiSettleModal.item;
        const isPayable = it.kind === 'payable';
        return (
          <div
            style={{
              position: 'fixed',
              inset: 0,
              background: 'rgba(0,0,0,0.5)',
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              zIndex: 9999,
              padding: 12,
            }}
            onClick={() => setBakiSettleModal({ open: false, item: null, amount: '' })}
          >
            <div
              className="card"
              style={{ width: '440px', maxWidth: '100%', background: '#fff' }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex between align-center mb8">
                <h3 style={{ margin: 0, color: isPayable ? '#c2410c' : '#15803d' }}>
                  {isPayable ? '💸 দেনা পরিশোধ করুন' : '💵 পাওনা টাকা জমা নিন'}
                </h3>
                <button
                  type="button"
                  className="btn sm text gray"
                  onClick={() => setBakiSettleModal({ open: false, item: null, amount: '' })}
                >
                  ✕
                </button>
              </div>

              <div
                style={{
                  background: isPayable ? '#fff7ed' : '#f0fdf4',
                  border: `1px solid ${isPayable ? '#fdba74' : '#86efac'}`,
                  borderRadius: 8,
                  padding: '10px 12px',
                  fontSize: 13,
                  marginBottom: 12,
                }}
              >
                <div><b>নাম:</b> {it.customerName} {it.customerPhone ? `(${it.customerPhone})` : ''}</div>
                <div style={{ marginTop: 3 }}>
                  <b>{isPayable ? 'মোট দেনা (আমি দেবো):' : 'মোট পাওনা (আমি পাবো):'}</b>{' '}
                  <b style={{ color: isPayable ? '#c2410c' : '#15803d', fontSize: 16 }}>
                    {taka(it.totalAmount)}
                  </b>
                </div>
              </div>

              <form className="form-grid" onSubmit={handleSubmitBakiSettle}>
                <div>
                  <label style={{ fontWeight: 'bold' }}>
                    {isPayable ? 'কত টাকা পরিশোধ করছেন? (৳) *' : 'কত টাকা জমা নিচ্ছেন? (৳) *'}
                  </label>
                  <input
                    type="number"
                    min="1"
                    max={it.totalAmount}
                    step="0.01"
                    value={bakiSettleModal.amount}
                    onChange={(e) => setBakiSettleModal({ ...bakiSettleModal, amount: e.target.value })}
                    style={{ fontSize: 18, fontWeight: 'bold' }}
                    required
                    autoFocus
                  />
                  <div className="flex" style={{ gap: 6, marginTop: 6, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn sm gray"
                      onClick={() => setBakiSettleModal({ ...bakiSettleModal, amount: String(it.totalAmount) })}
                    >
                      পুরো টাকা ({taka(it.totalAmount)})
                    </button>
                    {it.totalAmount > 100 && (
                      <button
                        type="button"
                        className="btn sm gray"
                        onClick={() => setBakiSettleModal({ ...bakiSettleModal, amount: String(Math.round(it.totalAmount / 2)) })}
                      >
                        অর্ধেক ({taka(Math.round(it.totalAmount / 2))})
                      </button>
                    )}
                  </div>
                </div>

                <div style={{ fontSize: 11.5, color: '#64748b' }}>
                  ℹ️ {isPayable ? 'পরিশোধিত টাকা বাকি খাতা থেকে দেনা কমাবে।' : 'জমাকৃত টাকা বাকি খাতা থেকে পাওনা কমাবে।'} পুরো টাকা দিলে তালিকা থেকে স্বয়ংক্রিয়ভাবে ক্লোজ হয়ে যাবে।
                </div>

                <div className="flex gap mt">
                  <button
                    type="submit"
                    className={`btn ${isPayable ? 'red' : 'green'}`}
                    style={{ flex: 1, fontWeight: 'bold', background: isPayable ? '#d97706' : '#16a34a' }}
                    disabled={loading}
                  >
                    {loading
                      ? 'সংরক্ষণ হচ্ছে...'
                      : isPayable
                      ? '💸 পরিশোধ নিশ্চিত করুন'
                      : '💵 জমা নিশ্চিত করুন'}
                  </button>
                  <button
                    type="button"
                    className="btn gray"
                    onClick={() => setBakiSettleModal({ open: false, item: null, amount: '' })}
                  >
                    বাতিল
                  </button>
                </div>
              </form>
            </div>
          </div>
        );
      })()}

      {/* Add Manual bKash পাওনা / দেনা Modal */}
      {showAddBakiModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.5)',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            zIndex: 9999,
            padding: 12,
          }}
          onClick={() => setShowAddBakiModal(false)}
        >
          <div
            className="card"
            style={{ width: '460px', maxWidth: '100%', background: '#fff' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex between align-center mb8">
              <h3 style={{ margin: 0 }}>
                {newBakiType === 'payable' ? '📤 নতুন দেনা লিখুন (আমি দেবো)' : '📥 নতুন পাওনা লিখুন (আমি পাবো)'}
              </h3>
              <button type="button" className="btn sm text gray" onClick={() => setShowAddBakiModal(false)}>
                ✕
              </button>
            </div>

            <div className="flex" style={{ gap: 8, marginBottom: 12 }}>
              <button
                type="button"
                className={`btn sm ${newBakiType === 'receivable' ? 'green' : 'gray'}`}
                style={{ flex: 1 }}
                onClick={() => setNewBakiType('receivable')}
              >
                📥 আমি পাবো (পাওনা)
              </button>
              <button
                type="button"
                className={`btn sm ${newBakiType === 'payable' ? 'red' : 'gray'}`}
                style={{ flex: 1, background: newBakiType === 'payable' ? '#d97706' : undefined }}
                onClick={() => setNewBakiType('payable')}
              >
                📤 আমি দেবো (দেনা)
              </button>
            </div>

            <form className="form-grid" onSubmit={handleCreateBkashBaki}>
              <div>
                <label style={{ fontWeight: 'bold' }}>নাম *</label>
                <input
                  required
                  placeholder="গ্রাহকের / ব্যক্তির নাম"
                  value={newBakiName}
                  onChange={(e) => setNewBakiName(e.target.value)}
                  autoFocus
                />
              </div>

              <div>
                <label style={{ fontWeight: 'bold' }}>মোবাইল নম্বর *</label>
                <input
                  required
                  placeholder="01XXXXXXXXX"
                  value={newBakiPhone}
                  onChange={(e) => setNewBakiPhone(e.target.value)}
                />
              </div>

              <div>
                <label style={{ fontWeight: 'bold' }}>টাকার পরিমাণ (৳) *</label>
                <input
                  type="number"
                  min="1"
                  required
                  placeholder="যেমন: ১০০০"
                  value={newBakiAmount}
                  onChange={(e) => setNewBakiAmount(e.target.value)}
                  style={{ fontSize: 17, fontWeight: 'bold' }}
                />
              </div>

              <div>
                <label>পরিশোধের তারিখ (ঐচ্ছিক)</label>
                <input
                  type="date"
                  value={newBakiDueDate}
                  onChange={(e) => setNewBakiDueDate(e.target.value)}
                />
              </div>

              <div>
                <label>বিবরণ / নোট (ঐচ্ছিক)</label>
                <input
                  placeholder="যেমন: ব্যালেন্স দিয়েছি পরে দিবে"
                  value={newBakiNote}
                  onChange={(e) => setNewBakiNote(e.target.value)}
                />
              </div>

              <div className="flex gap mt">
                <button
                  type="submit"
                  className={`btn ${newBakiType === 'payable' ? 'red' : 'green'}`}
                  style={{ flex: 1, fontWeight: 'bold', background: newBakiType === 'payable' ? '#d97706' : '#16a34a' }}
                  disabled={loading}
                >
                  {loading ? 'সংরক্ষণ হচ্ছে...' : '💾 তালিকায় যোগ করুন'}
                </button>
                <button type="button" className="btn gray" onClick={() => setShowAddBakiModal(false)}>
                  বাতিল
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Daily Home Cash Edit Modal */}
      {showDailyHomeCashModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.5)',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            zIndex: 9999,
          }}
        >
          <div className="card" style={{ width: '480px', maxWidth: '92%', background: '#fff' }}>
            <div className="flex between align-center mb8">
              <h3 style={{ margin: 0, color: '#1e40af' }}>
                🏠 বাড়ি থেকে আনা ক্যাশ এডিট / সেট করুন
              </h3>
              <button className="btn sm text gray" onClick={() => setShowDailyHomeCashModal(false)}>✕</button>
            </div>

            <form className="form-grid mt8" onSubmit={handleSaveDailyHomeCash}>
              <div style={{ gridColumn: '1 / -1', background: '#eff6ff', padding: '10px 14px', borderRadius: 8, fontSize: 13, color: '#1e40af' }}>
                আজকের বর্তমান আনা ক্যাশ: <b>{taka(bkashDrawer.todayCapital)}</b>
                <br />
                <span style={{ fontSize: 11.5, color: '#3b82f6' }}>
                  প্রতিদিন নতুন করে সেট বা পরিবর্তন করতে পারেন — আগের দিনের কোনো ডাটা ধরে রাখা হবে না।
                </span>
              </div>

              <div style={{ gridColumn: '1 / -1' }}>
                <label style={{ fontWeight: 'bold' }}>আজকের বাড়ি থেকে আনা টাকার পরিমাণ (৳) *</label>
                <input
                  type="number"
                  placeholder="যেমন: ৩০০০০"
                  value={dailyHomeCashAmount}
                  onChange={(e) => setDailyHomeCashAmount(e.target.value)}
                  style={{ fontSize: 18, fontWeight: 'bold' }}
                  required
                  autoFocus
                />
                <div className="flex gap mt4" style={{ flexWrap: 'wrap' }}>
                  {[10000, 20000, 30000, 50000, 100000].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      className="btn sm"
                      style={{ padding: '2px 8px', fontSize: 11, background: '#f1f5f9' }}
                      onClick={() => setDailyHomeCashAmount(String(amt))}
                    >
                      ৳{amt.toLocaleString('en-IN')}
                    </button>
                  ))}
                </div>
              </div>

              <div style={{ gridColumn: '1 / -1' }}>
                <label>বিবরণ / নোট</label>
                <input
                  value={dailyHomeCashDesc}
                  onChange={(e) => setDailyHomeCashDesc(e.target.value)}
                  placeholder="যেমন: আজকের ক্যাশ আনা"
                />
              </div>

              <div className="flex gap mt" style={{ gridColumn: '1 / -1', marginTop: 8 }}>
                <button
                  type="submit"
                  className="btn blue"
                  style={{ flex: 1, fontWeight: 'bold' }}
                  disabled={loading}
                >
                  {loading ? 'সংরক্ষণ হচ্ছে...' : '💾 আজকের ক্যাশ আপডেট করুন'}
                </button>
                <button type="button" className="btn gray" onClick={() => setShowDailyHomeCashModal(false)}>
                  বাতিল
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
