'use client';

import { useEffect, useState } from 'react';
import { taka } from '@/lib/money';

export default function ReportPage() {
  const [activeTab, setActiveTab] = useState('monthly'); // 'monthly' | 'overall'

  // Overall Report Data
  const [r, setR] = useState(null);

  // Monthly Report Data
  const [monthlyData, setMonthlyData] = useState(null);
  const [selectedMonth, setSelectedMonth] = useState('');
  const [onlyActiveDays, setOnlyActiveDays] = useState(false);
  const [loadingMonth, setLoadingMonth] = useState(false);

  useEffect(() => {
    // Load overall report
    fetch('/api/report')
      .then((res) => res.json())
      .then(setR)
      .catch(() => {});

    // Initialize current month
    const now = new Date();
    const currentMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    setSelectedMonth(currentMonthStr);
    loadMonthlyReport(currentMonthStr);
  }, []);

  function loadMonthlyReport(mStr) {
    setLoadingMonth(true);
    fetch(`/api/report/monthly?month=${mStr}`)
      .then((res) => res.json())
      .then((data) => {
        setMonthlyData(data);
        setLoadingMonth(false);
      })
      .catch(() => setLoadingMonth(false));
  }

  function handleMonthChange(newMonth) {
    setSelectedMonth(newMonth);
    loadMonthlyReport(newMonth);
  }

  function handlePrevMonth() {
    if (!selectedMonth) return;
    const [y, m] = selectedMonth.split('-').map(Number);
    const prevDate = new Date(y, m - 2, 1);
    const prevStr = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`;
    handleMonthChange(prevStr);
  }

  function handleNextMonth() {
    if (!selectedMonth) return;
    const [y, m] = selectedMonth.split('-').map(Number);
    const nextDate = new Date(y, m, 1);
    const nextStr = `${nextDate.getFullYear()}-${String(nextDate.getMonth() + 1).padStart(2, '0')}`;
    handleMonthChange(nextStr);
  }

  function handleCurrentMonth() {
    const now = new Date();
    const curStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    handleMonthChange(curStr);
  }

  const maxTrend = r?.trend ? Math.max(...r.trend.map((d) => d.value), 1) : 1;
  const maxExp = r?.expenseByCategory ? Math.max(...r.expenseByCategory.map((d) => d.value), 1) : 1;

  const mSummary = monthlyData?.summary || {};
  const mDays = monthlyData?.days || [];
  const displayDays = onlyActiveDays ? mDays.filter((d) => d.hasActivity || d.isToday) : mDays;

  return (
    <div>
      {/* Top Header */}
      <div className="topbar">
        <div>
          <h2>📈 রিপোর্ট ও মাসিক হিসাব</h2>
          <div className="sub">প্রতি মাসের পূর্ণাঙ্গ বিক্রি, লাভ ও দিনভিত্তিক হিসাব বিবরণী</div>
        </div>
      </div>

      {/* Tabs */}
      <div className="tabs mb" style={{ marginBottom: 16 }}>
        <button
          className={`tab ${activeTab === 'monthly' ? 'active' : ''}`}
          onClick={() => setActiveTab('monthly')}
          style={{ fontSize: 14, fontWeight: 'bold' }}
        >
          📅 প্রতি মাসের হিসাব (মাস ও দিনভিত্তিক)
        </button>
        <button
          className={`tab ${activeTab === 'overall' ? 'active' : ''}`}
          onClick={() => setActiveTab('overall')}
          style={{ fontSize: 14, fontWeight: 'bold' }}
        >
          📊 সামগ্রিক পরিসংখ্যান ও চার্ট
        </button>
      </div>

      {/* TAB 1: MONTHLY & DAY-BY-DAY REPORT */}
      {activeTab === 'monthly' && (
        <div>
          {/* Month Navigation Control Bar */}
          <div
            className="card mb"
            style={{
              padding: '12px 18px',
              background: 'linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%)',
              border: '1px solid #cbd5e1',
              marginBottom: 16,
            }}
          >
            <div className="flex between align-center" style={{ flexWrap: 'wrap', gap: 12 }}>
              <div className="flex align-center gap" style={{ flexWrap: 'wrap' }}>
                <button className="btn sm gray" onClick={handlePrevMonth} title="পূর্বের মাস">
                  ◀ আগের মাস
                </button>
                <div style={{ position: 'relative' }}>
                  <select
                    value={selectedMonth}
                    onChange={(e) => handleMonthChange(e.target.value)}
                    style={{
                      fontSize: 16,
                      fontWeight: 'bold',
                      color: '#0f172a',
                      padding: '6px 14px',
                      borderRadius: 8,
                      border: '2px solid #3b82f6',
                      background: '#fff',
                      cursor: 'pointer',
                    }}
                  >
                    {monthlyData?.availableMonths?.map((m) => (
                      <option key={m.value} value={m.value}>
                        🗓️ {m.label}
                      </option>
                    ))}
                  </select>
                </div>
                <button className="btn sm gray" onClick={handleNextMonth} title="পরের মাস">
                  পরের মাস ▶
                </button>
                <button
                  className="btn sm blue"
                  style={{ fontWeight: 'bold' }}
                  onClick={handleCurrentMonth}
                >
                  চলতি মাস
                </button>
              </div>

              <div className="flex align-center gap">
                <label className="flex align-center gap pointer" style={{ fontSize: 13, userSelect: 'none' }}>
                  <input
                    type="checkbox"
                    checked={onlyActiveDays}
                    onChange={(e) => setOnlyActiveDays(e.target.checked)}
                  />
                  <span>শুধু লেনদেন হওয়া দিনগুলো দেখান</span>
                </label>
              </div>
            </div>
          </div>

          {/* Monthly KPI Summary Cards */}
          <div className="grid cols-4 mb" style={{ marginBottom: 16 }}>
            {/* Monthly Total Sales */}
            <div className="card" style={{ borderLeft: '4px solid #2563eb', background: '#eff6ff' }}>
              <div className="label" style={{ color: '#1e40af', fontWeight: 'bold' }}>
                🛒 {monthlyData?.monthName || ''} মোট বিক্রি
              </div>
              <div className="value blue" style={{ fontSize: 28 }}>
                {taka(mSummary.monthlyTotalSales || 0)}
              </div>
              <div className="muted" style={{ fontSize: 11.5, marginTop: 4 }}>
                পণ্য: <b>{taka(mSummary.monthlyProductSales || 0)}</b> • রিচার্জ: <b>{taka(mSummary.monthlyRechargeSales || 0)}</b>
              </div>
            </div>

            {/* Monthly Net Profit */}
            <div
              className="card"
              style={{
                borderLeft: `5px solid ${(mSummary.monthlyNetProfit || 0) >= 0 ? '#16a34a' : '#dc2626'}`,
                background: (mSummary.monthlyNetProfit || 0) >= 0 ? '#f0fdf4' : '#fef2f2',
              }}
            >
              <div className="label" style={{ fontWeight: 'bold' }}>
                💰 {monthlyData?.monthName || ''} মোট নিট লাভ
              </div>
              <div
                className={`value ${(mSummary.monthlyNetProfit || 0) >= 0 ? 'green' : 'red'}`}
                style={{ fontSize: 28 }}
              >
                {taka(mSummary.monthlyNetProfit || 0)}
              </div>
              <div className="muted" style={{ fontSize: 11.5, marginTop: 4 }}>
                পণ্য: <b>{taka(mSummary.monthlySalesProfit || 0)}</b> • বিকাশ: <b>{taka(mSummary.monthlyBkashProfit || 0)}</b> • রিচার্জ: <b>{taka(mSummary.monthlyRechargeProfit || 0)}</b> • B2B: <b>{taka(mSummary.monthlyB2BProfit || 0)}</b>
              </div>
            </div>

            {/* Monthly Total Expenses */}
            <div className="card" style={{ borderLeft: '4px solid #e11d48' }}>
              <div className="label">💸 মোট দোকান খরচ</div>
              <div className="value red" style={{ fontSize: 28 }}>
                {taka(mSummary.monthlyExpenses || 0)}
              </div>
              <div className="muted" style={{ fontSize: 11.5, marginTop: 4 }}>
                ঐ মাসের মোট {mSummary.totalExpenseCount || 0} টি খরচের হিসাব
              </div>
            </div>

            {/* Monthly Stock Purchases */}
            <div className="card" style={{ borderLeft: '4px solid #f59e0b' }}>
              <div className="label">📦 মোট পাইকারি মাল কেনা</div>
              <div className="value" style={{ fontSize: 28, color: '#d97706' }}>
                {taka(mSummary.monthlyStockPurchases || 0)}
              </div>
              <div className="muted" style={{ fontSize: 11.5, marginTop: 4 }}>
                নতুন পাইকারি মালামাল ক্রয়ে মোট খরচ
              </div>
            </div>
          </div>

          {/* Day-by-Day Table */}
          <div className="card">
            <div className="flex between align-center mb8">
              <div>
                <h3 style={{ margin: 0 }}>
                  📅 {monthlyData?.monthName || 'চলতি মাস'} - প্রতিদিনের পূর্ণাঙ্গ হিসাব তালিকা
                </h3>
                <div className="sub" style={{ fontSize: 12, marginTop: 2 }}>
                  মাসের প্রতিটি দিনের আলাদা আলাদা বিক্রি, রিচার্জ, খরচ ও নিট লাভের বিবরণ
                </div>
              </div>
              <span className="badge blue" style={{ fontSize: 12 }}>
                মোট {displayDays.length} দিনের রেকর্ড
              </span>
            </div>

            {loadingMonth ? (
              <div className="empty">মাসের হিসাব লোড হচ্ছে...</div>
            ) : (
              <div className="table-wrap mt8">
                <table>
                  <thead>
                    <tr>
                      <th style={{ width: 130 }}>তারিখ ও বার</th>
                      <th>মোট বিক্রি (৳)</th>
                      <th>পণ্য বিক্রি</th>
                      <th>মোবাইল রিচার্জ</th>
                      <th>পাইকারি মাল কেনা</th>
                      <th>দোকান খরচ</th>
                      <th style={{ textAlign: 'right' }}>ঐ দিনের নিট লাভ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {displayDays.map((d) => {
                      const hasData = d.hasActivity;
                      return (
                        <tr
                          key={d.day}
                          style={{
                            background: d.isToday
                              ? '#eff6ff'
                              : hasData
                              ? '#ffffff'
                              : '#fafafa',
                            fontWeight: d.isToday ? '600' : 'normal',
                          }}
                        >
                          <td>
                            <div className="flex align-center gap">
                              <b>{d.day} তারিখ</b>
                              <span style={{ fontSize: 11, color: 'var(--muted)' }}>({d.dayName})</span>
                              {d.isToday && (
                                <span className="badge blue" style={{ fontSize: 10, padding: '1px 5px' }}>
                                  আজকে
                                </span>
                              )}
                            </div>
                          </td>

                          <td>
                            <b style={{ color: d.totalSales > 0 ? '#1d4ed8' : '#94a3b8' }}>
                              {d.totalSales > 0 ? taka(d.totalSales) : '—'}
                            </b>
                            {d.salesCount > 0 && (
                              <div style={{ fontSize: 11, color: '#64748b' }}>
                                ({d.salesCount} টি বিক্রি)
                              </div>
                            )}
                          </td>

                          <td>
                            <span style={{ color: d.productSales > 0 ? '#0f172a' : '#94a3b8' }}>
                              {d.productSales > 0 ? taka(d.productSales) : '—'}
                            </span>
                          </td>

                          <td>
                            <span style={{ color: d.rechargeSales > 0 ? '#7c3aed' : '#94a3b8' }}>
                              {d.rechargeSales > 0 ? taka(d.rechargeSales) : '—'}
                            </span>
                          </td>

                          <td>
                            <span style={{ color: d.stockPurchases > 0 ? '#d97706' : '#94a3b8' }}>
                              {d.stockPurchases > 0 ? taka(d.stockPurchases) : '—'}
                            </span>
                          </td>

                          <td>
                            <span style={{ color: d.expenses > 0 ? '#dc2626' : '#94a3b8' }}>
                              {d.expenses > 0 ? `-${taka(d.expenses)}` : '—'}
                            </span>
                          </td>

                          <td style={{ textAlign: 'right' }}>
                            <b
                              style={{
                                fontSize: 14,
                                color:
                                  d.netProfit > 0
                                    ? '#16a34a'
                                    : d.netProfit < 0
                                    ? '#dc2626'
                                    : '#94a3b8',
                              }}
                            >
                              {d.netProfit !== 0 ? (d.netProfit > 0 ? `+${taka(d.netProfit)}` : taka(d.netProfit)) : '—'}
                            </b>
                          </td>
                        </tr>
                      );
                    })}

                    {displayDays.length === 0 && (
                      <tr>
                        <td colSpan={7} className="empty">
                          এই মাসে কোনো রেকর্ড পাওয়া যায়নি
                        </td>
                      </tr>
                    )}
                  </tbody>

                  {/* Table Footer with Monthly Totals */}
                  {displayDays.length > 0 && (
                    <tfoot>
                      <tr
                        style={{
                          background: '#f8fafc',
                          fontWeight: 'bold',
                          fontSize: 14,
                          borderTop: '2px solid var(--primary)',
                        }}
                      >
                        <td>{monthlyData?.monthName || ''} মোট:</td>
                        <td className="blue">{taka(mSummary.monthlyTotalSales || 0)}</td>
                        <td>{taka(mSummary.monthlyProductSales || 0)}</td>
                        <td style={{ color: '#7c3aed' }}>{taka(mSummary.monthlyRechargeSales || 0)}</td>
                        <td style={{ color: '#d97706' }}>{taka(mSummary.monthlyStockPurchases || 0)}</td>
                        <td className="red">-{taka(mSummary.monthlyExpenses || 0)}</td>
                        <td style={{ textAlign: 'right' }} className={(mSummary.monthlyNetProfit || 0) >= 0 ? 'green' : 'red'}>
                          {(mSummary.monthlyNetProfit || 0) >= 0 ? '+' : ''}{taka(mSummary.monthlyNetProfit || 0)}
                        </td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: OVERALL ANALYTICS & CHARTS */}
      {activeTab === 'overall' && r && (
        <div>
          <div className="grid cols-4 mb" style={{ marginBottom: 16 }}>
            <div className="card">
              <div className="label">সর্বমোট বিক্রি (পণ্য + রিচার্জ)</div>
              <div className="value blue">{taka(r.totalSales)}</div>
              <div className="muted" style={{ fontSize: 11, marginTop: 4 }}>
                পণ্য: {taka(r.productSales || 0)} • রিচার্জ: {taka(r.rechargeSales || 0)}
              </div>
            </div>
            <div className="card">
              <div className="label">মোট পণ্য খরচ (COGS)</div>
              <div className="value">{taka(r.cogs)}</div>
            </div>
            <div className="card">
              <div className="label">সর্বমোট দোকান খরচ</div>
              <div className="value red">{taka(r.totalExpense)}</div>
            </div>
            <div className="card">
              <div className="label">সর্বমোট নিট লাভ (All-Time Profit)</div>
              <div className={`value ${r.netProfit >= 0 ? 'green' : 'red'}`}>{taka(r.netProfit)}</div>
            </div>
          </div>

          <div className="grid cols-2 mt" style={{ marginBottom: 16 }}>
            <div className="card">
              <h3>গত ১৪ দিনের বিক্রি ট্রেন্ড</h3>
              <div className="bars mt8">
                {r.trend?.map((d, i) => (
                  <div
                    key={i}
                    className="bar"
                    style={{ height: (d.value / maxTrend) * 100 + '%' }}
                    title={`${d.label}: ${taka(d.value)}`}
                  >
                    <span className="bar-label">{d.label}</span>
                  </div>
                ))}
              </div>
              <div className="flex between mt8" style={{ fontSize: 13 }}>
                <span className="muted">মোট পণ্য ক্রয় খরচ: {taka(r.cogs)}</span>
                <span className="muted">মোট ক্যাশ প্রাপ্তি: {taka(r.totalPaid)}</span>
              </div>
            </div>

            <div className="card">
              <h3>সার্বিক আয় ও মুনাফা বিশ্লেষণ</h3>
              <div className="form-grid mt8" style={{ gap: 10, fontSize: 14.5 }}>
                <div className="flex between">
                  <span className="muted">মোট বিক্রি (পণ্য + রিচার্জ)</span>
                  <b>{taka(r.totalSales)}</b>
                </div>
                <div className="flex between" style={{ fontSize: 13, paddingLeft: 10 }}>
                  <span className="muted">↳ পণ্য বিক্রি</span>
                  <span>{taka(r.productSales || 0)}</span>
                </div>
                <div className="flex between" style={{ fontSize: 13, paddingLeft: 10 }}>
                  <span className="muted">↳ মোবাইল রিচার্জ</span>
                  <span style={{ color: '#9333ea' }}>{taka(r.rechargeSales || 0)}</span>
                </div>
                <div className="flex between">
                  <span className="muted">মোট নগদ প্রাপ্ত</span>
                  <b>{taka(r.totalPaid)}</b>
                </div>
                <div className="flex between">
                  <span className="muted">মোট বাকি (Due)</span>
                  <b className="red">{taka(r.totalDue)}</b>
                </div>
                <hr />
                <div className="flex between">
                  <span className="muted">মোট পণ্য খরচ (COGS)</span>
                  <b>{taka(r.cogs)}</b>
                </div>
                <div className="flex between">
                  <span className="muted">গ্রস পণ্য মুনাফা</span>
                  <b className="green">{taka(r.grossProfit)}</b>
                </div>
                <div className="flex between">
                  <span className="muted">বিকাশ মোট লাভ</span>
                  <b className="green">{taka(r.bkashProfit || 0)}</b>
                </div>
                <div className="flex between">
                  <span className="muted">মোবাইল রিচার্জ কমিশন লাভ</span>
                  <b className="green">{taka(r.rechargeProfit || 0)}</b>
                </div>
                <div className="flex between">
                  <span className="muted">বিকাশ পার্টনার নিট লাভ (B2B)</span>
                  <b className={(r.b2bProfit || 0) >= 0 ? 'green' : 'red'}>{taka(r.b2bProfit || 0)}</b>
                </div>
                <div className="flex between" style={{ fontSize: 12.5, paddingLeft: 10 }}>
                  <span className="muted">↳ এজেন্ট লাভ: {taka(r.b2bSendProfit || 0)} • দৈনিক চার্জ: {taka(r.b2bDailyCharge || 0)}</span>
                  <span className="red">ভাড়া বাদ: −{taka(r.b2bWithdrawCost || 0)}</span>
                </div>
                <hr />
                <div className="flex between">
                  <span className="muted">মোট সাধারণ খরচ</span>
                  <b className="red">{taka(r.totalExpense)}</b>
                </div>
                <div className="flex between" style={{ borderTop: '2px solid var(--primary)', paddingTop: 8 }}>
                  <b>সর্বমোট নিট লাভ</b>
                  <b className={r.netProfit >= 0 ? 'green' : 'red'}>{taka(r.netProfit)}</b>
                </div>
              </div>
            </div>
          </div>

          <div className="grid cols-2 mt">
            <div className="card">
              <h3>🏆 সেরা বিক্রিত পণ্য</h3>
              <div className="table-wrap mt8">
                <table>
                  <thead>
                    <tr>
                      <th>পণ্য</th>
                      <th>বিক্রি (৳)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {r.topProducts?.map((p) => (
                      <tr key={p.name}>
                        <td>{p.name}</td>
                        <td>
                          <b>{taka(p.value)}</b>
                        </td>
                      </tr>
                    ))}
                    {r.topProducts?.length === 0 && (
                      <tr>
                        <td colSpan={2} className="empty">
                          কোনো ডেটা নেই
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="card">
              <h3>💸 খরচ ক্যাটাগরি অনুযায়ী</h3>
              {r.expenseByCategory?.length > 0 ? (
                <>
                  <div className="bars mt8">
                    {r.expenseByCategory.map((e, i) => (
                      <div
                        key={i}
                        className="bar"
                        style={{ height: (e.value / maxExp) * 100 + '%', background: '#dc2626' }}
                        title={`${e.category}: ${taka(e.value)}`}
                      >
                        <span className="bar-label">{e.category}</span>
                      </div>
                    ))}
                  </div>
                  <div className="mt8" style={{ display: 'grid', gap: 6, fontSize: 14 }}>
                    {r.expenseByCategory.map((e, i) => (
                      <div key={i} className="flex between">
                        <span className="muted">{e.category}</span>
                        <b>{taka(e.value)}</b>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <div className="empty">কোনো খরচ নেই</div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
