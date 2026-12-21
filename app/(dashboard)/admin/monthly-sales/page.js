'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { taka } from '@/lib/money';

export default function MonthlySalesPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedMonth, setSelectedMonth] = useState('');
  const [onlyActiveDays, setOnlyActiveDays] = useState(false);

  useEffect(() => {
    const now = new Date();
    const curMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    setSelectedMonth(curMonthStr);
    loadData(curMonthStr);
  }, []);

  function loadData(monthStr) {
    setLoading(true);
    fetch(`/api/report/monthly?month=${monthStr}&t=${Date.now()}`)
      .then((res) => res.json())
      .then((d) => {
        setData(d);
        setLoading(false);
      })
      .catch(() => {
        setLoading(false);
      });
  }

  function handleMonthChange(newMonth) {
    setSelectedMonth(newMonth);
    loadData(newMonth);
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

  if (loading && !data) {
    return <div className="empty mt">মাসিক বিক্রয় ও লাভের তথ্য লোড হচ্ছে...</div>;
  }

  const summary = data?.summary || {};
  const days = data?.days || [];
  const displayDays = onlyActiveDays ? days.filter((d) => d.totalSales > 0 || d.isToday) : days;

  // Calculators
  const activeDaysCount = days.filter((d) => d.totalSales > 0).length || 1;
  const avgDailySales = Math.round((summary.monthlyTotalSales || 0) / activeDaysCount);
  const profitMargin = summary.monthlyTotalSales > 0
    ? Math.round(((summary.monthlyNetProfit || 0) / summary.monthlyTotalSales) * 100)
    : 0;

  // Max daily sales for visual chart
  const maxDailySales = Math.max(...days.map((d) => d.totalSales || 0), 1);

  return (
    <div>
      {/* Top Bar */}
      <div className="topbar">
        <div>
          <h2>🗓️ এই মাসের বিক্রি ও লাভ (Monthly Sales & Daily Profit)</h2>
          <div className="sub">
            {data?.monthName || 'চলতি মাস'} - প্রতিদিন কোন দিন কত বিক্রি হয়েছে এবং কত লাভ হয়েছে তার পূর্ণাঙ্গ হিসাব
          </div>
        </div>
        <div className="flex" style={{ gap: 10 }}>
          <Link href="/admin/sell" className="btn green">
            🛒 নতুন বিক্রি
          </Link>
          <Link href="/admin/sales-history" className="btn gray">
            📜 বিক্রি ইতিহাস
          </Link>
          <Link href="/admin/today-transactions" className="btn blue">
            📅 আজকের লেনদেন
          </Link>
        </div>
      </div>

      {/* Month Selector Control Bar */}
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
            <div>
              <select
                value={selectedMonth}
                onChange={(e) => handleMonthChange(e.target.value)}
                style={{
                  fontSize: 16,
                  fontWeight: 'bold',
                  color: '#0f172a',
                  padding: '6px 14px',
                  borderRadius: 8,
                  border: '2px solid #2563eb',
                  background: '#fff',
                  cursor: 'pointer',
                }}
              >
                {data?.availableMonths?.map((m) => (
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
              <span>শুধু বিক্রি হওয়া দিনগুলো দেখান</span>
            </label>
          </div>
        </div>
      </div>

      {/* 4 Summary Cards */}
      <div className="grid cols-4 mb" style={{ marginBottom: 16 }}>
        {/* Total Monthly Sales */}
        <div className="card" style={{ borderLeft: '4px solid #2563eb', background: '#eff6ff' }}>
          <div className="label" style={{ color: '#1e40af', fontWeight: 'bold' }}>
            🛒 {data?.monthName} মোট বিক্রি
          </div>
          <div className="value blue" style={{ fontSize: 28 }}>
            {taka(summary.monthlyTotalSales || 0)}
          </div>
          <div className="muted" style={{ fontSize: 11.5, marginTop: 4 }}>
            দোকানের পণ্য: <b>{taka(summary.monthlyProductSales || 0)}</b> • রিচার্জ: <b>{taka(summary.monthlyRechargeSales || 0)}</b>
          </div>
        </div>

        {/* Total Net Profit */}
        <div
          className="card"
          style={{
            borderLeft: `5px solid ${(summary.monthlyNetProfit || 0) >= 0 ? '#16a34a' : '#dc2626'}`,
            background: (summary.monthlyNetProfit || 0) >= 0 ? '#f0fdf4' : '#fef2f2',
          }}
        >
          <div className="label" style={{ fontWeight: 'bold' }}>
            💰 {data?.monthName} মোট নিট লাভ
          </div>
          <div
            className={`value ${(summary.monthlyNetProfit || 0) >= 0 ? 'green' : 'red'}`}
            style={{ fontSize: 28 }}
          >
            {taka(summary.monthlyNetProfit || 0)}
          </div>
          <div className="muted" style={{ fontSize: 11.5, marginTop: 4 }}>
            পণ্য {taka(summary.monthlySalesProfit || 0)} + রিচার্জ {taka(summary.monthlyRechargeProfit || 0)} + বিকাশ {taka(summary.monthlyBkashProfit || 0)} + B2B {taka(summary.monthlyB2BProfit || 0)} − খরচ
          </div>
        </div>

        {/* Average Daily Sales */}
        <div className="card" style={{ borderLeft: '4px solid #059669' }}>
          <div className="label">📈 দৈনিক গড় বিক্রি</div>
          <div className="value green" style={{ fontSize: 26 }}>
            {taka(avgDailySales)}
          </div>
          <div className="muted" style={{ fontSize: 11.5, marginTop: 4 }}>
            মোট {summary.totalSalesCount || 0} টি বিক্রির লেনদেন হয়েছে
          </div>
        </div>

        {/* Profit Margin */}
        <div className="card" style={{ borderLeft: '4px solid #8b5cf6' }}>
          <div className="label">📊 নিট লাভের হার (Margin)</div>
          <div className="value purple" style={{ fontSize: 26 }}>
            {profitMargin}%
          </div>
          <div className="muted" style={{ fontSize: 11.5, marginTop: 4 }}>
            মোট বিক্রির তুলনায় নিট লাভের অনুপাত
          </div>
        </div>
      </div>

      {/* Visual Daily Sales & Profit Trend */}
      <div className="card mb" style={{ marginBottom: 16 }}>
        <div className="flex between align-center mb8">
          <h3 style={{ margin: 0 }}>📊 {data?.monthName} - প্রতিদিনের বিক্রি ট্রেন্ড চার্ট</h3>
          <span className="muted" style={{ fontSize: 12 }}>
            প্রতিদিনের বিক্রির পরিমাণ অনুযায়ী চার্ট
          </span>
        </div>
        <div className="bars mt8" style={{ height: 110 }}>
          {days.map((d) => {
            const heightPercent = Math.min(Math.round(((d.totalSales || 0) / maxDailySales) * 100), 100);
            return (
              <div
                key={d.day}
                className="bar"
                style={{
                  height: (d.totalSales > 0 ? Math.max(heightPercent, 12) : 4) + '%',
                  background: d.isToday
                    ? '#2563eb'
                    : d.totalSales > 0
                    ? '#10b981'
                    : '#e2e8f0',
                  opacity: d.totalSales > 0 ? 1 : 0.4,
                  cursor: 'pointer',
                }}
                title={`${d.day} তারিখ (${d.dayName}): বিক্রি ${taka(d.totalSales)} | লাভ ${taka(d.netProfit)}`}
              >
                <span className="bar-label" style={{ fontSize: 10, fontWeight: d.isToday ? 'bold' : 'normal' }}>
                  {d.day}
                </span>
              </div>
            );
          })}
        </div>
        <div className="flex between mt8" style={{ fontSize: 12, color: 'var(--muted)' }}>
          <span>১ তারিখ</span>
          <span>🟢 সবুজ = বিক্রি হয়েছে &nbsp;•&nbsp; 🔵 নীল = আজকের দিন</span>
          <span>{days.length} তারিখ</span>
        </div>
      </div>

      {/* Main Day-by-Day Table */}
      <div className="card">
        <div className="flex between align-center mb8">
          <div>
            <h3 style={{ margin: 0 }}>
              📅 {data?.monthName} - কোন দিন কত বিক্রি ও কত লাভ হয়েছে (সম্পূর্ণ তালিকা)
            </h3>
            <div className="sub" style={{ fontSize: 12, marginTop: 2 }}>
              প্রতিদিনের পণ্য বিক্রি, মোবাইল রিচার্জ এবং ঐ দিনের নিট লাভ
            </div>
          </div>
          <span className="badge blue" style={{ fontSize: 12 }}>
            মোট {displayDays.length} দিনের হিসাব
          </span>
        </div>

        <div className="table-wrap mt8">
          <table>
            <thead>
              <tr>
                <th style={{ width: 140 }}>তারিখ ও দিন</th>
                <th>মোট বিক্রি (৳)</th>
                <th>পণ্য বিক্রি</th>
                <th>মোবাইল রিচার্জ</th>
                <th>অর্ডার সংখ্যা</th>
                <th style={{ textAlign: 'right' }}>ঐ দিনের নিট লাভ (৳)</th>
                <th style={{ textAlign: 'center', width: 100 }}>লাভের হার</th>
              </tr>
            </thead>
            <tbody>
              {displayDays.map((d) => {
                const dayMargin = d.totalSales > 0 ? Math.round((d.netProfit / d.totalSales) * 100) : 0;
                const hasSales = d.totalSales > 0;

                return (
                  <tr
                    key={d.day}
                    style={{
                      background: d.isToday
                        ? '#eff6ff'
                        : hasSales
                        ? '#ffffff'
                        : '#fafafa',
                      fontWeight: d.isToday ? '600' : 'normal',
                    }}
                  >
                    {/* Date */}
                    <td>
                      <div className="flex align-center gap">
                        <b style={{ fontSize: 14 }}>{d.day} তারিখ</b>
                        <span style={{ fontSize: 11, color: 'var(--muted)' }}>({d.dayName})</span>
                        {d.isToday && (
                          <span className="badge blue" style={{ fontSize: 10, padding: '1px 5px' }}>
                            আজকে
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Total Sales */}
                    <td>
                      <b style={{ fontSize: 15, color: d.totalSales > 0 ? '#1d4ed8' : '#94a3b8' }}>
                        {d.totalSales > 0 ? taka(d.totalSales) : '—'}
                      </b>
                    </td>

                    {/* Product Sales */}
                    <td>
                      <span style={{ color: d.productSales > 0 ? '#0f172a' : '#94a3b8' }}>
                        {d.productSales > 0 ? taka(d.productSales) : '—'}
                      </span>
                    </td>

                    {/* Recharge Sales */}
                    <td>
                      <span style={{ color: d.rechargeSales > 0 ? '#7c3aed' : '#94a3b8' }}>
                        {d.rechargeSales > 0 ? taka(d.rechargeSales) : '—'}
                      </span>
                    </td>

                    {/* Orders count */}
                    <td>
                      {d.salesCount > 0 ? (
                        <span className="badge gray" style={{ fontSize: 11 }}>
                          {d.salesCount} টি
                        </span>
                      ) : (
                        <span style={{ color: '#94a3b8' }}>—</span>
                      )}
                    </td>

                    {/* Day Net Profit */}
                    <td style={{ textAlign: 'right' }}>
                      <b
                        style={{
                          fontSize: 15,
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

                    {/* Day Profit Margin */}
                    <td style={{ textAlign: 'center' }}>
                      {d.totalSales > 0 ? (
                        <span
                          className={`badge ${dayMargin >= 10 ? 'green' : dayMargin > 0 ? 'blue' : 'red'}`}
                          style={{ fontSize: 11 }}
                        >
                          {dayMargin}%
                        </span>
                      ) : (
                        <span style={{ color: '#cbd5e1' }}>—</span>
                      )}
                    </td>
                  </tr>
                );
              })}

              {displayDays.length === 0 && (
                <tr>
                  <td colSpan={7} className="empty">
                    এই মাসে কোনো বিক্রির রেকর্ড পাওয়া যায়নি
                  </td>
                </tr>
              )}
            </tbody>

            {/* Total Footer */}
            {displayDays.length > 0 && (
              <tfoot>
                <tr
                  style={{
                    background: '#f8fafc',
                    fontWeight: 'bold',
                    fontSize: 14.5,
                    borderTop: '2px solid #2563eb',
                  }}
                >
                  <td>{data?.monthName} সর্বমোট:</td>
                  <td className="blue" style={{ fontSize: 16 }}>{taka(summary.monthlyTotalSales || 0)}</td>
                  <td>{taka(summary.monthlyProductSales || 0)}</td>
                  <td style={{ color: '#7c3aed' }}>{taka(summary.monthlyRechargeSales || 0)}</td>
                  <td>{summary.totalSalesCount || 0} টি</td>
                  <td
                    style={{ textAlign: 'right', fontSize: 16 }}
                    className={(summary.monthlyNetProfit || 0) >= 0 ? 'green' : 'red'}
                  >
                    {(summary.monthlyNetProfit || 0) >= 0 ? '+' : ''}{taka(summary.monthlyNetProfit || 0)}
                  </td>
                  <td style={{ textAlign: 'center' }}>
                    <span className="badge purple" style={{ fontSize: 11 }}>
                      {profitMargin}%
                    </span>
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    </div>
  );
}
