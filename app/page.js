'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

export default function StorefrontHomePage() {
  const [products, setProducts] = useState([]);
  const [offers, setOffers] = useState([]);
  const [customer, setCustomer] = useState(null);
  const [loading, setLoading] = useState(true);
  const [productsLoading, setProductsLoading] = useState(true);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [cartBump, setCartBump] = useState(false);
  const [addedToast, setAddedToast] = useState(null);

  // Filter & Search
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');

  // Shopping Cart State
  const [cart, setCart] = useState([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);

  // Checkout Form State
  const [checkoutForm, setCheckoutForm] = useState({
    customerName: '',
    customerPhone: '',
    deliveryAddress: '',
    area: 'jahangirnagar_boalmari', // Jahangirnagar & Boalmari area home delivery
    paymentMethod: 'cod', // Cash on Delivery
    note: ''
  });
  const [submitting, setSubmitting] = useState(false);
  const [orderSuccess, setOrderSuccess] = useState(null);

  useEffect(() => {
    const onScroll = () => {
      const doc = document.documentElement;
      const max = doc.scrollHeight - doc.clientHeight;
      setScrollProgress(max > 0 ? Math.min(100, Math.round((window.scrollY / max) * 100)) : 0);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    // Load products
    fetch('/api/products?t=' + Date.now())
      .then((r) => r.json())
      .then((d) => setProducts(d.products || []))
      .catch((err) => console.error('Error fetching products:', err))
      .finally(() => setProductsLoading(false));

    // Load offers
    fetch('/api/offers?t=' + Date.now())
      .then((r) => r.json())
      .then((d) => setOffers(d.offers || []))
      .catch((err) => console.error('Error fetching offers:', err));

    // Load customer auth state
    fetch('/api/customer/me')
      .then((r) => r.json())
      .then((d) => {
        if (d.loggedIn && d.user) {
          setCustomer(d.user);
          setCheckoutForm((prev) => ({
            ...prev,
            customerName: d.user.name || '',
            customerPhone: d.user.phone || ''
          }));
        }
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  // Cart operations
  const addToCart = (product) => {
    setCart((prevCart) => {
      const existing = prevCart.find((item) => item.productId === product._id);
      if (existing) {
        return prevCart.map((item) =>
          item.productId === product._id
            ? { ...item, qty: item.qty + 1 }
            : item
        );
      }
      return [
        ...prevCart,
        {
          productId: product._id,
          name: product.name,
          price: product.sellPrice,
          unit: product.unit || 'পিস',
          imageUrl: product.imageUrl || '',
          qty: 1
        }
      ];
    });
    // Trigger bouncy cart feedback + toast pill
    setCartBump(false);
    requestAnimationFrame(() => setCartBump(true));
    setTimeout(() => setCartBump(false), 500);
    setAddedToast(`✓ ${product.name} কার্টে যোগ হয়েছে`);
    setTimeout(() => setAddedToast((curr) => (curr === `✓ ${product.name} কার্টে যোগ হয়েছে` ? null : curr)), 2000);
  };

  const scrollToProducts = () => {
    const el = document.getElementById('store-products');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const updateQty = (productId, delta) => {
    setCart((prevCart) =>
      prevCart
        .map((item) => {
          if (item.productId === productId) {
            const newQty = item.qty + delta;
            return newQty > 0 ? { ...item, qty: newQty } : null;
          }
          return item;
        })
        .filter(Boolean)
    );
  };

  const removeFromCart = (productId) => {
    setCart((prevCart) => prevCart.filter((item) => item.productId !== productId));
  };

  const cartSubtotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  const deliveryFee = 20; // Fixed 20 Tk for Jahangirnagar & Boalmari
  const cartTotal = cartSubtotal + (cart.length > 0 ? deliveryFee : 0);
  const totalItemsCount = cart.reduce((sum, item) => sum + item.qty, 0);

  // Get list of unique categories
  const categories = ['all', ...Array.from(new Set(products.map((p) => p.category || 'সাধারণ').filter(Boolean)))];

  // Filter products
  const filteredProducts = products.filter((p) => {
    const matchesSearch =
      p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (p.category && p.category.toLowerCase().includes(searchTerm.toLowerCase()));
    const matchesCat = selectedCategory === 'all' || (p.category || 'সাধারণ') === selectedCategory;
    return matchesSearch && matchesCat;
  });

  // Handle Order Submit
  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    if (!checkoutForm.customerName.trim() || !checkoutForm.customerPhone.trim() || !checkoutForm.deliveryAddress.trim()) {
      alert('অনুগ্রহ করে নাম, ফোন নম্বর এবং সম্পূর্ণ ঠিকানা টাইপ করুন।');
      return;
    }

    setSubmitting(true);

    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...checkoutForm,
          items: cart
        })
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setOrderSuccess(data.order);
        setCart([]);
        setIsCheckoutOpen(false);
      } else {
        alert(data.error || 'অর্ডার সম্পন্ন করতে সমস্যা হয়েছে');
      }
    } catch (err) {
      alert('অর্ডার তৈরিতে ত্রুটি দেখা দিয়েছে');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: '#f8fafc', fontFamily: 'system-ui, -apple-system, sans-serif' }}>
      {/* Live Scroll Progress Bar */}
      <div className="sf-scroll-bar" style={{ width: `${scrollProgress}%` }} />

      {/* 1. Header Navigation */}
      <nav className="glass-nav sf-nav">
        <div className="sf-nav-inner">
          <div style={{ minWidth: 0 }}>
            <Link href="/" className="sf-logo-link sf-nav-brand">
              <div className="sf-logo-badge" style={{ background: 'linear-gradient(135deg, #2563eb 0%, #06b6d4 100%)', padding: '8px 12px', borderRadius: 12, fontSize: 20, boxShadow: '0 4px 12px rgba(37,99,235,0.35)', flexShrink: 0 }}>🏪</div>
              <div style={{ minWidth: 0 }}>
                <h1 className="sf-nav-title">
                  রাফিদ জেনারেল স্টোর
                </h1>
                <p className="sf-nav-sub">Rafid General Store • অনলাইন কেনাকাটা</p>
              </div>
            </Link>
          </div>

          {/* Search bar (inline on desktop, clean row 2 on mobile) */}
          <div className="sf-nav-search">
            <input
              type="text"
              className="sf-search-input"
              placeholder="🔍 পণ্য খুঁজুন (যেমন: চাল, তেল, ডাল...)"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{
                width: '100%',
                padding: '10px 16px',
                borderRadius: 50,
                border: '1px solid rgba(255,255,255,0.2)',
                background: 'rgba(255,255,255,0.1)',
                color: '#fff',
                fontSize: 14,
                outline: 'none',
                transition: 'all 0.2s ease',
              }}
            />
          </div>

          <div className="sf-nav-actions">
            {/* Cart Button */}
            <button
              onClick={() => setIsCartOpen(true)}
              className={`sf-cart-btn ${cartBump ? 'sf-cart-bump' : ''}`}
              style={{
                position: 'relative',
                background: 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)',
                color: '#fff',
                border: 'none',
                padding: '10px 18px',
                borderRadius: 50,
                fontSize: 14,
                fontWeight: 700,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                boxShadow: '0 4px 12px rgba(37,99,235,0.35)',
                whiteSpace: 'nowrap',
              }}
            >
              <span>🛒 কার্ট</span>
              {totalItemsCount > 0 && (
                <span
                  key={totalItemsCount}
                  className="sf-badge-pop"
                  style={{
                    background: '#ef4444',
                    color: '#fff',
                    borderRadius: 50,
                    padding: '2px 7px',
                    fontSize: 11.5,
                    fontWeight: 800,
                  }}
                >
                  {totalItemsCount}
                </span>
              )}
            </button>

            {loading ? (
              <span style={{ fontSize: 12, color: '#94a3b8' }}>...</span>
            ) : customer ? (
              <Link href="/customer/dashboard" className="sf-nav-link" style={{ background: 'rgba(255,255,255,0.1)', color: '#fff', padding: '8px 14px', borderRadius: 50, fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap' }}>
                👤 {customer.name}
              </Link>
            ) : (
              <Link href="/customer/login" className="sf-nav-link" style={{ color: '#cbd5e1', fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap' }}>
                লগইন
              </Link>
            )}

            <Link href="/login" className="sf-nav-link" style={{ border: '1px solid rgba(255,255,255,0.2)', color: '#94a3b8', padding: '6px 12px', borderRadius: 8, fontSize: 12, whiteSpace: 'nowrap' }}>
              অ্যাডমিন
            </Link>
          </div>
        </div>
      </nav>

      {/* 2. Animated Aurora Hero Banner */}
      <header className="sf-hero">
        <div className="sf-hero-grid" />
        <div className="sf-orb sf-orb-1" />
        <div className="sf-orb sf-orb-2" />
        <div className="sf-orb sf-orb-3" />

        {/* Gently Floating Decorative Store Icons */}
        <span className="sf-float-icon a" aria-hidden="true">🛒</span>
        <span className="sf-float-icon b" aria-hidden="true">📦</span>
        <span className="sf-float-icon c" aria-hidden="true">🚚</span>
        <span className="sf-float-icon d" aria-hidden="true">🎁</span>

        <div style={{ maxWidth: 850, margin: '0 auto', position: 'relative', zIndex: 2 }}>
          <div className="sf-shimmer-pill">
            <span>⚡ জাহাঙ্গীরনগর ও বোয়ালমারী এলাকায় হোম ডেলিভারি মাত্র ২০ টাকা!</span>
          </div>

          <h2 className="sf-hero-title">
            আপনার পছন্দের সব পণ্য এখন ঘরে বসেই অর্ডার করুন!
          </h2>
          <p className="sf-hero-sub">
            রাফিদ জেনারেল স্টোর — ক্যাশ অন ডেলিভারিতে ঝামেলামুক্ত, দ্রুত ও বিশ্বস্ত কেনাকাটার সেরা ঠিকানা।
          </p>

          <button type="button" onClick={scrollToProducts} className="sf-hero-cta">
            <span>🛍️ এখনই কেনাকাটা করুন</span>
            <span>↓</span>
          </button>

          <div className="sf-hero-features">
            <div className="sf-feature-pill">
              <span>🚚</span> <b>হোম ডেলিভারি (৳২০)</b>
            </div>
            <div className="sf-feature-pill">
              <span>💵</span> <b>ক্যাশ অন ডেলিভারি</b>
            </div>
            <div className="sf-feature-pill">
              <span>📞</span> <b>01743476235</b>
            </div>
          </div>
        </div>
      </header>

      {/* Continuous Smooth Announcement Marquee */}
      <div className="sf-marquee-wrap" aria-label="Store announcements">
        <div className="sf-marquee-track">
          <span>🚚 জাহাঙ্গীরনগর ও বোয়ালমারী এলাকায় হোম ডেলিভারি মাত্র ২০ টাকা</span>
          <span>•</span>
          <span>💵 পণ্য হাতে পেয়ে ক্যাশ অন ডেলিভারিতে টাকা পরিশোধ করুন</span>
          <span>•</span>
          <span>⚡ দ্রুত ডেলিভারি ও ১০০% আসল পণ্যের নিশ্চয়তা</span>
          <span>•</span>
          <span>📞 অর্ডার ও সহায়তায় কল করুন: 01743476235</span>
          <span>•</span>
          <span>🚚 জাহাঙ্গীরনগর ও বোয়ালমারী এলাকায় হোম ডেলিভারি মাত্র ২০ টাকা</span>
          <span>•</span>
          <span>💵 পণ্য হাতে পেয়ে ক্যাশ অন ডেলিভারিতে টাকা পরিশোধ করুন</span>
          <span>•</span>
          <span>⚡ দ্রুত ডেলিভারি ও ১০০% আসল পণ্যের নিশ্চয়তা</span>
          <span>•</span>
          <span>📞 অর্ডার ও সহায়তায় কল করুন: 01743476235</span>
          <span>•</span>
        </div>
      </div>

      {/* 3. Offers Carousel / Grid */}
      {offers.length > 0 && (
        <section className="sf-section">
          <h3 style={{ fontSize: 20, fontWeight: 800, color: '#0f172a', marginBottom: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
            <span className="animate-float" style={{ display: 'inline-block' }}>🎁</span> স্পেশাল অফারসমূহ
          </h3>
          <div className="sf-offers-grid">
            {offers.map((offer, idx) => (
              <div
                key={offer._id}
                className="sf-offer-card"
                style={{ animationDelay: `${Math.min(idx * 70, 420)}ms` }}
              >
                {offer.imageUrl ? (
                  <div style={{ width: 72, height: 72, borderRadius: 10, overflow: 'hidden', flexShrink: 0 }}>
                    <img src={offer.imageUrl} alt={offer.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  </div>
                ) : (
                  <div style={{ width: 72, height: 72, background: '#eff6ff', borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 28, flexShrink: 0 }}>🎁</div>
                )}
                <div>
                  <h4 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: '#1e293b' }}>{offer.title}</h4>
                  <p style={{ margin: '4px 0 0', fontSize: 12, color: '#64748b', lineHeight: 1.4 }}>{offer.description}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 4. Main Product Storefront Section */}
      <main id="store-products" className="sf-main">
        
        {/* Category Filters Bar */}
        <div className="sf-products-head">
          <div>
            <h3 style={{ fontSize: 24, fontWeight: 800, color: '#0f172a', margin: 0 }}>
              🛍️ আমাদের পণ্যসমূহ ({filteredProducts.length} টি)
            </h3>
            <p style={{ margin: '4px 0 0', fontSize: 13, color: '#64748b' }}>
              {productsLoading ? 'পণ্য তালিকা লোড হচ্ছে...' : `মোট ${products.length} টি পণ্যের মধ্যে প্রদর্শন করা হচ্ছে`}
            </p>
          </div>

          {/* Category Badges */}
          <div className="sf-cat-list">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`sf-cat-pill ${selectedCategory === cat ? 'active' : ''}`}
                style={{
                  padding: '8px 16px',
                  borderRadius: 50,
                  fontSize: 13,
                  fontWeight: 600,
                  border: '1px solid',
                  borderColor: selectedCategory === cat ? '#2563eb' : '#cbd5e1',
                  background: selectedCategory === cat ? '#2563eb' : '#fff',
                  color: selectedCategory === cat ? '#fff' : '#475569',
                  cursor: 'pointer',
                }}
              >
                {cat === 'all' ? `সব পণ্য (${products.length})` : cat}
              </button>
            ))}
          </div>
        </div>

        {/* Product Cards Grid */}
        {productsLoading ? (
          <div className="sf-products-grid">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
              <div key={n} style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 16, overflow: 'hidden' }}>
                <div className="sf-skeleton sf-product-img-wrap" style={{ borderRadius: 0 }} />
                <div className="sf-product-body" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div className="sf-skeleton" style={{ height: 16, width: '75%' }} />
                  <div className="sf-skeleton" style={{ height: 12, width: '50%' }} />
                  <div className="sf-skeleton" style={{ height: 34, width: '100%', marginTop: 6 }} />
                </div>
              </div>
            ))}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '60px 20px', background: '#fff', borderRadius: 20, border: '1px solid #e2e8f0', animation: 'sfCardPop 0.4s ease both' }}>
            <span style={{ fontSize: 48, display: 'inline-block' }} className="animate-float">📦</span>
            <h4 style={{ marginTop: 12, fontSize: 18, color: '#334155' }}>কোনো পণ্য পাওয়া যায়নি</h4>
            <p style={{ color: '#94a3b8', fontSize: 14, marginTop: 4 }}>সার্চ পরিবর্তন করুন অথবা নতুন পণ্যের জন্য কিছুক্ষণ পর চেষ্টা করুন</p>
          </div>
        ) : (
          <div key={selectedCategory} className="sf-products-grid">
            {filteredProducts.map((product, idx) => {
              const inStock = product.stockQty > 0;
              const cartItem = cart.find((i) => i.productId === product._id);

              return (
                <div
                  key={product._id}
                  className="sf-product-card"
                  style={{ animationDelay: `${Math.min(idx * 45, 450)}ms` }}
                >
                  {/* Category Badge */}
                  <span
                    className="sf-product-cat-badge"
                    style={{
                      position: 'absolute',
                      top: 12,
                      left: 12,
                      background: 'rgba(15, 23, 42, 0.75)',
                      backdropFilter: 'blur(4px)',
                      color: '#fff',
                      padding: '4px 10px',
                      borderRadius: 50,
                      fontSize: 11,
                      fontWeight: 600,
                      zIndex: 2,
                    }}
                  >
                    {product.category || 'সাধারণ'}
                  </span>

                  <div>
                    {/* Image */}
                    <div className="sf-product-img-wrap">
                      {product.imageUrl ? (
                        <img
                          src={product.imageUrl}
                          alt={product.name}
                          className="sf-product-img"
                        />
                      ) : (
                        <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 54, background: 'linear-gradient(135deg, #f8fafc 0%, #e2e8f0 100%)' }}>
                          🛒
                        </div>
                      )}
                    </div>

                    {/* Content */}
                    <div className="sf-product-body">
                      <h4 className="sf-product-title">
                        {product.name}
                      </h4>

                      {product.description && (
                        <p className="sf-product-desc">
                          {product.description}
                        </p>
                      )}

                      <div className="sf-product-price-row">
                        <div>
                          <span className="sf-product-price">
                            ৳{product.sellPrice}
                          </span>
                          <span className="sf-product-unit" style={{ fontSize: 12, color: '#94a3b8', marginLeft: 4 }}>/ {product.unit || 'পিস'}</span>
                        </div>

                        <span
                          className="sf-stock-badge"
                          style={{
                            fontSize: 11,
                            fontWeight: 700,
                            padding: '3px 8px',
                            borderRadius: 6,
                            background: inStock ? '#dcfce7' : '#fee2e2',
                            color: inStock ? '#16a34a' : '#dc2626',
                          }}
                        >
                          {inStock ? `স্টকে আছে (${product.stockQty})` : 'স্টক শেষ'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Add to Cart Button */}
                  <div className="sf-product-footer">
                    {cartItem ? (
                      <div className="sf-qty-bar" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: '#f1f5f9', borderRadius: 10, padding: 4 }}>
                        <button
                          onClick={() => updateQty(product._id, -1)}
                          style={{ width: 32, height: 32, borderRadius: 8, border: 'none', background: '#fff', color: '#0f172a', fontWeight: 800, cursor: 'pointer', boxShadow: '0 1px 2px rgba(0,0,0,0.1)' }}
                        >
                          -
                        </button>
                        <span style={{ fontWeight: 800, fontSize: 14 }}>{cartItem.qty} {product.unit || 'পিস'}</span>
                        <button
                          onClick={() => updateQty(product._id, 1)}
                          style={{ width: 32, height: 32, borderRadius: 8, border: 'none', background: '#2563eb', color: '#fff', fontWeight: 800, cursor: 'pointer' }}
                        >
                          +
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => addToCart(product)}
                        disabled={!inStock}
                        className="sf-add-btn"
                        style={{
                          width: '100%',
                          padding: '10px',
                          borderRadius: 10,
                          border: 'none',
                          background: inStock ? '#2563eb' : '#cbd5e1',
                          color: '#fff',
                          fontWeight: 700,
                          fontSize: 14,
                          cursor: inStock ? 'pointer' : 'not-allowed',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: 6,
                        }}
                      >
                        <span>{inStock ? '🛒 কার্টে যোগ করুন' : 'স্টক শেষ'}</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Floating Added-to-Cart Toast */}
      {addedToast && (
        <div className="sf-toast-pill" role="status">
          {addedToast}
        </div>
      )}

      {/* Floating Quick Cart Button (appears when items are in cart & drawer closed) */}
      {totalItemsCount > 0 && !isCartOpen && !isCheckoutOpen && !orderSuccess && (
        <button type="button" className="sf-fab-cart" onClick={() => setIsCartOpen(true)}>
          <span>🛒 {totalItemsCount} টি</span>
          <span>•</span>
          <span>৳{cartTotal}</span>
        </button>
      )}

      {/* 5. Cart Drawer Modal */}
      {isCartOpen && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 200, display: 'flex', justifyContent: 'flex-end' }}>
          {/* Backdrop */}
          <div
            onClick={() => setIsCartOpen(false)}
            className="sf-backdrop-fade"
            style={{ position: 'absolute', inset: 0, background: 'rgba(15, 23, 42, 0.6)', backdropFilter: 'blur(4px)' }}
          />

          {/* Drawer Panel */}
          <div className="sf-drawer-right sf-cart-panel">
            {/* Drawer Header */}
            <div style={{ padding: '20px', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#0f172a', color: '#fff' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ fontSize: 24 }}>🛒</span>
                <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>আপনার শপিং কার্ট ({totalItemsCount})</h3>
              </div>
              <button
                onClick={() => setIsCartOpen(false)}
                style={{ background: 'transparent', border: 'none', color: '#94a3b8', fontSize: 22, cursor: 'pointer' }}
              >
                ✕
              </button>
            </div>

            {/* Cart Items List */}
            <div style={{ flex: 1, overflowY: 'auto', padding: 20 }}>
              {cart.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '60px 20px', color: '#94a3b8' }}>
                  <span style={{ fontSize: 50 }}>🛒</span>
                  <p style={{ marginTop: 12, fontSize: 16, fontWeight: 600 }}>আপনার কার্ট বর্তমানে খালি</p>
                  <p style={{ fontSize: 13, color: '#cbd5e1' }}>পণ্য পছন্দ করে "কার্টে যোগ করুন" এ চাপ দিন</p>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  {cart.map((item) => (
                    <div key={item.productId} style={{ display: 'flex', gap: 12, alignItems: 'center', background: '#f8fafc', padding: 12, borderRadius: 12, border: '1px solid #e2e8f0' }}>
                      {item.imageUrl ? (
                        <img src={item.imageUrl} alt={item.name} style={{ width: 50, height: 50, objectFit: 'cover', borderRadius: 8 }} />
                      ) : (
                        <div style={{ width: 50, height: 50, background: '#e2e8f0', borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22 }}>📦</div>
                      )}
                      <div style={{ flex: 1 }}>
                        <h4 style={{ margin: 0, fontSize: 14, fontWeight: 700, color: '#0f172a' }}>{item.name}</h4>
                        <div style={{ fontSize: 12, color: '#16a34a', fontWeight: 700, marginTop: 2 }}>
                          ৳{item.price} × {item.qty} = ৳{item.price * item.qty}
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <button onClick={() => updateQty(item.productId, -1)} style={{ width: 26, height: 26, borderRadius: 6, border: '1px solid #cbd5e1', background: '#fff', cursor: 'pointer' }}>-</button>
                        <span style={{ fontSize: 13, fontWeight: 700 }}>{item.qty}</span>
                        <button onClick={() => updateQty(item.productId, 1)} style={{ width: 26, height: 26, borderRadius: 6, border: '1px solid #cbd5e1', background: '#fff', cursor: 'pointer' }}>+</button>
                      </div>
                      <button onClick={() => removeFromCart(item.productId)} style={{ border: 'none', background: 'transparent', color: '#ef4444', cursor: 'pointer', padding: 4, fontSize: 16 }}>🗑</button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Drawer Footer & Checkout Button */}
            {cart.length > 0 && (
              <div className="sf-cart-footer" style={{ padding: 20, borderTop: '1px solid #e2e8f0', background: '#f8fafc' }}>
                <div style={{ fontSize: 13, color: '#64748b', display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                  <span>পণ্য সাবটোটাল:</span> <span>৳{cartSubtotal}</span>
                </div>
                <div style={{ fontSize: 13, color: '#64748b', display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
                  <span>ডেলিভারি চার্জ (জাহাঙ্গীরনগর/বোয়ালমারী):</span> <span>৳{deliveryFee}</span>
                </div>
                <div style={{ fontSize: 18, fontWeight: 900, color: '#0f172a', display: 'flex', justifyContent: 'space-between', borderTop: '1px solid #cbd5e1', paddingTop: 10, marginBottom: 16 }}>
                  <span>সর্বমোট:</span> <span style={{ color: '#2563eb' }}>৳{cartTotal}</span>
                </div>

                <button
                  onClick={() => {
                    setIsCartOpen(false);
                    setIsCheckoutOpen(true);
                  }}
                  style={{
                    width: '100%',
                    background: '#2563eb',
                    color: '#fff',
                    border: 'none',
                    padding: '14px',
                    borderRadius: 12,
                    fontSize: 16,
                    fontWeight: 800,
                    cursor: 'pointer',
                    boxShadow: '0 4px 12px rgba(37,99,235,0.3)',
                  }}
                >
                  ক্যাশ অন ডেলিভারিতে চেকআউট করুন 🚀
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 6. Checkout Modal */}
      {isCheckoutOpen && (
        <div className="sf-modal-wrap">
          <div onClick={() => setIsCheckoutOpen(false)} style={{ position: 'absolute', inset: 0, background: 'rgba(15, 23, 42, 0.7)', backdropFilter: 'blur(4px)' }} />

          <div className="animate-modal sf-checkout-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #e2e8f0', paddingBottom: 12, marginBottom: 16 }}>
              <h3 style={{ margin: 0, fontSize: 20, fontWeight: 800, color: '#0f172a' }}>
                🚚 অর্ডার নিশ্চিতকরণ (Checkout)
              </h3>
              <button onClick={() => setIsCheckoutOpen(false)} style={{ background: 'transparent', border: 'none', fontSize: 20, cursor: 'pointer' }}>✕</button>
            </div>

            <form onSubmit={handlePlaceOrder}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 700, marginBottom: 6, color: '#334155' }}>
                    আপনার নাম *
                  </label>
                  <input
                    type="text"
                    required
                    value={checkoutForm.customerName}
                    onChange={(e) => setCheckoutForm({ ...checkoutForm, customerName: e.target.value })}
                    placeholder="আপনার পুরো নাম লিখুন"
                    style={{ width: '100%', padding: '10px 14px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 14 }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 700, marginBottom: 6, color: '#334155' }}>
                    মোবাইল নম্বর *
                  </label>
                  <input
                    type="tel"
                    required
                    value={checkoutForm.customerPhone}
                    onChange={(e) => setCheckoutForm({ ...checkoutForm, customerPhone: e.target.value })}
                    placeholder="017XXXXXXXX"
                    style={{ width: '100%', padding: '10px 14px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 14 }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 700, marginBottom: 6, color: '#334155' }}>
                    ডেলিভারি এলাকা *
                  </label>
                  <select
                    value={checkoutForm.area}
                    onChange={(e) => setCheckoutForm({ ...checkoutForm, area: e.target.value })}
                    style={{ width: '100%', padding: '10px 14px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 14, background: '#fff' }}
                  >
                    <option value="jahangirnagar_boalmari">🏠 জাহাঙ্গীরনগর / বোয়ালমারী (হোম ডেলিভারি - ২০ টাকা)</option>
                    <option value="other">🚚 অন্যান্য এলাকা (হোম ডেলিভারি - ২০ টাকা)</option>
                  </select>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 700, marginBottom: 6, color: '#334155' }}>
                    সম্পূর্ণ ঠিকানা / হল / বাসা নম্বর *
                  </label>
                  <textarea
                    required
                    rows={2}
                    value={checkoutForm.deliveryAddress}
                    onChange={(e) => setCheckoutForm({ ...checkoutForm, deliveryAddress: e.target.value })}
                    placeholder="যেমন: আল বেরুনী হল, রুম ২০২ / রোড ৫, বাসা ১০..."
                    style={{ width: '100%', padding: '10px 14px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 14 }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 700, marginBottom: 6, color: '#334155' }}>
                    পেমেন্ট অপশন
                  </label>
                  <div style={{ background: '#f0fdf4', border: '1px solid #86efac', padding: 12, borderRadius: 10, display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span style={{ fontSize: 22 }}>💵</span>
                    <div>
                      <div style={{ fontWeight: 800, fontSize: 14, color: '#166534' }}>Cash on Delivery (ক্যাশ অন ডেলিভারি)</div>
                      <div style={{ fontSize: 12, color: '#15803d' }}>পণ্য হাতে পেয়ে টাকা পরিশোধ করুন</div>
                    </div>
                  </div>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 700, marginBottom: 6, color: '#334155' }}>
                    অতিরিক্ত নোট (ঐচ্ছিক)
                  </label>
                  <input
                    type="text"
                    value={checkoutForm.note}
                    onChange={(e) => setCheckoutForm({ ...checkoutForm, note: e.target.value })}
                    placeholder="জরুরি কোনো নির্দেশ থাকলে লিখুন"
                    style={{ width: '100%', padding: '8px 12px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }}
                  />
                </div>

                {/* Summary Box */}
                <div style={{ background: '#f8fafc', padding: 14, borderRadius: 12, border: '1px solid #e2e8f0', marginTop: 6 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: '#64748b' }}>
                    <span>পণ্যের দাম:</span> <span>৳{cartSubtotal}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: '#64748b', marginTop: 4 }}>
                    <span>ডেলিভারি চার্জ:</span> <span>৳{deliveryFee}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 16, fontWeight: 900, color: '#0f172a', borderTop: '1px solid #cbd5e1', paddingTop: 8, marginTop: 8 }}>
                    <span>সর্বমোট টাকা:</span> <span style={{ color: '#2563eb' }}>৳{cartTotal}</span>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  style={{
                    width: '100%',
                    background: '#16a34a',
                    color: '#fff',
                    border: 'none',
                    padding: '14px',
                    borderRadius: 12,
                    fontSize: 16,
                    fontWeight: 800,
                    cursor: submitting ? 'not-allowed' : 'pointer',
                    marginTop: 8,
                    boxShadow: '0 4px 12px rgba(22,163,74,0.3)',
                  }}
                >
                  {submitting ? 'অর্ডার প্রসেস হচ্ছে...' : 'অর্ডার নিশ্চিত করুন (Confirm Order)'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 7. Order Success Confirmation Modal */}
      {orderSuccess && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 220, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <div style={{ position: 'absolute', inset: 0, background: 'rgba(15, 23, 42, 0.8)', backdropFilter: 'blur(6px)' }} />

          <div
            className="animate-modal"
            style={{
              position: 'relative',
              background: '#fff',
              borderRadius: 24,
              maxWidth: 450,
              width: '100%',
              padding: 32,
              textAlign: 'center',
              boxShadow: '0 24px 48px rgba(0,0,0,0.3)',
              zIndex: 2,
              overflow: 'hidden',
            }}
          >
            {/* Celebratory Confetti Burst */}
            {[
              { left: '10%', bg: '#22c55e', delay: '0s' },
              { left: '22%', bg: '#3b82f6', delay: '0.25s' },
              { left: '35%', bg: '#f59e0b', delay: '0.1s' },
              { left: '48%', bg: '#ec4899', delay: '0.35s' },
              { left: '62%', bg: '#06b6d4', delay: '0.15s' },
              { left: '74%', bg: '#8b5cf6', delay: '0.4s' },
              { left: '86%', bg: '#16a34a', delay: '0.05s' },
            ].map((c, i) => (
              <span
                key={i}
                className="sf-confetti"
                style={{ left: c.left, background: c.bg, animationDelay: c.delay }}
                aria-hidden="true"
              />
            ))}

            <div style={{ width: 76, height: 76, background: '#dcfce7', color: '#16a34a', borderRadius: 50, display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px', position: 'relative', zIndex: 1 }}>
              <svg width="38" height="38" viewBox="0 0 38 38" fill="none" aria-hidden="true">
                <path
                  className="sf-check-path"
                  d="M9 20L16 27L29 12"
                  stroke="#16a34a"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>

            <h3 style={{ margin: 0, fontSize: 24, fontWeight: 900, color: '#0f172a' }}>
              অর্ডার সফলভাবে সম্পন্ন হয়েছে!
            </h3>
            <p style={{ color: '#64748b', fontSize: 14, marginTop: 8 }}>
              ধন্যবাদ <b>{orderSuccess.customerName}</b>, আপনার অর্ডারটি আমরা গ্রহণ করেছি।
            </p>

            <div style={{ background: '#f1f5f9', padding: 16, borderRadius: 16, margin: '20px 0', textAlign: 'left', fontSize: 14, lineHeight: 1.6 }}>
              <div><b>অর্ডার নম্বর:</b> #{orderSuccess.orderNumber}</div>
              <div><b>সর্বমোট টাকা:</b> <span style={{ color: '#16a34a', fontWeight: 800 }}>৳{orderSuccess.totalAmount}</span> (Cash on Delivery)</div>
              <div><b>ডেলিভারি এলাকা:</b> জাহাঙ্গীরনগর / বোয়ালমারী</div>
              <div><b>মোবাইল:</b> {orderSuccess.customerPhone}</div>
            </div>

            <button
              onClick={() => setOrderSuccess(null)}
              style={{
                width: '100%',
                background: '#2563eb',
                color: '#fff',
                border: 'none',
                padding: '12px 24px',
                borderRadius: 12,
                fontSize: 15,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              ঠিক আছে
            </button>
          </div>
        </div>
      )}

      {/* 8. Footer */}
      <footer className="sf-footer" style={{ background: '#0f172a', color: '#94a3b8', padding: '40px 20px', textAlign: 'center', borderTop: '1px solid #1e293b', marginTop: 80 }}>
        <div style={{ maxWidth: 1200, margin: '0 auto' }}>
          <h4 style={{ color: '#fff', fontSize: 18, margin: 0 }}>🏪 রাফিদ জেনারেল স্টোর</h4>
          <p style={{ margin: '8px 0 0', fontSize: 13, color: '#64748b' }}>আপনার নিত্যপ্রয়োজনীয় সব কেনাকাটায় আপনার বিশ্বস্ত সঙ্গী</p>
          <p style={{ margin: '16px 0 0', fontSize: 12, color: '#475569' }}>
            © {new Date().getFullYear()} রাফিদ জেনারেল স্টোর। সর্বস্বত্ব সংরক্ষিত। হেল্পলাইন: 01743476235
          </p>
        </div>
      </footer>
    </div>
  );
}
