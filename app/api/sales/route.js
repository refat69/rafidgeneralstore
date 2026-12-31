import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { Product, Sale, Bkash, Baki, Customer, StockLog } from '@/lib/models';
import { getSessionUserId } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(req) {
  if (!getSessionUserId()) return NextResponse.json({ error: 'না' }, { status: 401 });
  await connectDB();
  const sales = await Sale.find().sort({ date: -1 }).limit(500).lean();
  return NextResponse.json({ sales });
}

export async function POST(req) {
  if (!getSessionUserId()) return NextResponse.json({ error: 'না' }, { status: 401 });
  await connectDB();
  const body = await req.json();
  const {
    items,
    discount = 0,
    paidAmount,
    paymentMethod = 'cash',
    customerName = '',
    customerPhone = '',
    dueDate = '',
    note = '',
  } = body;

  if (!items || items.length === 0) {
    return NextResponse.json({ error: 'অন্তত একটি পণ্য দিন' }, { status: 400 });
  }

  // Pre-validate required Baki fields BEFORE reducing stock or creating records!
  const previewTotal = items.reduce((acc, it) => acc + (Number(it.qty) || 1) * (Number(it.price) || 0), 0);
  const disc = Number(discount) || 0;
  const previewGrandTotal = Math.max(0, previewTotal - disc);
  const paid = Number(paidAmount) || 0;
  const previewDue = Math.max(0, previewGrandTotal - paid);

  const cleanName = String(customerName || '').trim();
  const cleanPhone = String(customerPhone || '').trim();
  const parsedDueDate = dueDate ? new Date(dueDate) : null;
  const validDueDate = parsedDueDate && !isNaN(parsedDueDate.getTime()) ? parsedDueDate : null;

  if (previewDue > 0) {
    if (!cleanName || !cleanPhone || !validDueDate) {
      return NextResponse.json(
        { error: 'বাকি থাকলে গ্রাহকের নাম, মোবাইল নম্বর এবং কবে দিবে (তারিখ) অবশ্যই দিতে হবে!' },
        { status: 400 }
      );
    }
  }

  const saleItems = [];
  let total = 0;

  for (const it of items) {
    let product;
    const qty = Number(it.qty) || 1;
    const price = Number(it.price) || 0;

    if (it.isNewProduct) {
      const initialStock = it.stock !== undefined ? Number(it.stock) : qty;
      // Auto-add new product to database
      product = await Product.create({
        name: it.name,
        category: 'সাধারণ',
        unit: 'পিস',
        buyPrice: Number(it.buyPrice) || 0,
        sellPrice: price,
        stockQty: initialStock,
        lowStockAt: 5
      });
      // Log stock added
      await StockLog.create({
        productId: product._id,
        productName: product.name,
        qtyAdded: initialStock,
        buyPrice: product.buyPrice,
      });
    } else {
      product = await Product.findById(it.productId);
      if (!product) return NextResponse.json({ error: 'পণ্য পাওয়া যায়নি' }, { status: 400 });
      if (qty > product.stockQty) {
        return NextResponse.json({ error: `"${product.name}" এর স্টক পর্যাপ্ত নয় (আছে ${product.stockQty})` }, { status: 400 });
      }
    }

    const lineTotal = qty * price;
    total += lineTotal;
    saleItems.push({
      productId: product._id,
      name: product.name,
      qty,
      price,
      buyPrice: product.buyPrice || 0,
      total: lineTotal
    });

    // reduce stock
    await Product.findByIdAndUpdate(product._id, { $inc: { stockQty: -qty } });
  }

  const grandTotal = Math.max(0, total - disc);
  const due = Math.max(0, grandTotal - paid);

  // Create Baki entry first if due > 0 (also keeps linked bakiId on Sale)
  let bakiId = '';
  if (due > 0) {
    const dueStr = validDueDate ? validDueDate.toLocaleDateString('bn-BD') : '';
    const bakiDoc = await Baki.create({
      customerName: cleanName || 'অজানা গ্রাহক',
      customerPhone: cleanPhone,
      dueDate: validDueDate,
      amount: due,
      note: dueStr ? `বিক্রয় থেকে বাকি • কবে দিবে: ${dueStr}` : 'বিক্রয় থেকে বাকি',
    });
    bakiId = String(bakiDoc._id);
  }

  const sale = await Sale.create({
    items: saleItems,
    totalAmount: grandTotal,
    discount: disc,
    paidAmount: paid,
    dueAmount: due,
    paymentMethod,
    customerName: cleanName,
    customerPhone: cleanPhone,
    dueDate: due > 0 ? validDueDate : null,
    bakiId,
    note,
  });

  // Auto-add customer to Customer table if name is provided
  if (cleanName) {
    const existing = await Customer.findOne({ name: cleanName });
    if (!existing) {
      await Customer.create({
        name: cleanName,
        phone: cleanPhone,
      });
    } else if (cleanPhone && !existing.phone) {
      existing.phone = cleanPhone;
      await existing.save();
    }
  }

  // bKash ledger if paid via bkash
  if (paymentMethod === 'bkash' && paid > 0) {
    await Bkash.create({ type: 'income', description: `বিক্রয় - ${cleanName || 'ক্যাশ'}`, amount: paid, ref: 'sale' });
  }
  if (paymentMethod === 'both' && paid > 0) {
    await Bkash.create({ type: 'income', description: `বিক্রয় (আংশিক) - ${cleanName || 'ক্যাশ'}`, amount: paid, ref: 'sale' });
  }

  return NextResponse.json({ sale }, { status: 201 });
}

export async function DELETE(req) {
  if (!getSessionUserId()) return NextResponse.json({ error: 'অনুমতি নেই' }, { status: 401 });
  await connectDB();
  const { searchParams } = new URL(req.url);
  const id = searchParams.get('id');

  if (!id) return NextResponse.json({ error: 'আইডি আবশ্যক' }, { status: 400 });

  const sale = await Sale.findById(id);
  if (!sale) return NextResponse.json({ error: 'বিক্রির তথ্য পাওয়া যায়নি' }, { status: 404 });

  // Restore stock if product exists
  if (sale.items && sale.items.length > 0) {
    for (const item of sale.items) {
      if (item.productId) {
        await Product.findByIdAndUpdate(item.productId, { $inc: { stockQty: item.qty } });
      }
    }
  }

  if (sale.bakiId) {
    try {
      await Baki.findByIdAndDelete(sale.bakiId);
    } catch (_) {}
  }

  await Sale.findByIdAndDelete(id);
  return NextResponse.json({ message: 'বিক্রির তথ্য মুছে ফেলা হয়েছে' });
}

