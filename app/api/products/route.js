import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { Product, StockLog, Sale } from '@/lib/models';
import { getSessionUserId } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  await connectDB();
  const products = await Product.find().sort({ createdAt: -1 }).lean();
  const sales = await Sale.find().lean();

  const soldMap = {};
  for (const s of sales) {
    if (s.items && Array.isArray(s.items)) {
      for (const item of s.items) {
        if (item.productId) {
          const pid = String(item.productId);
          soldMap[pid] = (soldMap[pid] || 0) + (Number(item.qty) || 1);
        }
      }
    }
  }

  const productsWithSales = products.map((p) => ({
    ...p,
    soldCount: soldMap[String(p._id)] || 0,
  }));

  return NextResponse.json({ products: productsWithSales });
}

export async function POST(req) {
  if (!getSessionUserId()) return NextResponse.json({ error: 'না' }, { status: 401 });
  await connectDB();
  const body = await req.json();
  
  if (!body.name || !body.name.trim()) {
    return NextResponse.json({ error: 'পণ্যের নাম আবশ্যক' }, { status: 400 });
  }

  // Case-insensitive duplicate check
  const allProducts = await Product.find().lean();
  const exists = allProducts.some(p => p.name.trim().toLowerCase() === body.name.trim().toLowerCase());
  if (exists) {
    return NextResponse.json({ error: 'এই পণ্যটি ইতিমধ্যে যুক্ত করা আছে!' }, { status: 400 });
  }

  const isExistingStock = Boolean(body.isExistingStock);
  const paidFromCash = isExistingStock ? false : (body.paidFromCash !== false);

  const p = await Product.create({
    name: body.name.trim(),
    category: body.category || 'সাধারণ',
    unit: body.unit || 'পিস',
    buyPrice: Number(body.buyPrice) || 0,
    sellPrice: Number(body.sellPrice) || 0,
    stockQty: Number(body.stockQty) || 0,
    lowStockAt: Number(body.lowStockAt) || 5,
    imageUrl: body.imageUrl || '',
    description: body.description || '',
    purchaseType: body.purchaseType || 'piece',
    packetUnit: body.packetUnit || 'কার্টন',
    piecesPerPacket: Number(body.piecesPerPacket) || 1,
    packetBuyPrice: Number(body.packetBuyPrice) || 0,
    packetSellPrice: Number(body.packetSellPrice) || 0,
    isExistingStock,
    paidFromCash,
  });
  if (p.stockQty > 0) {
    await StockLog.create({
      productId: p._id,
      productName: p.name,
      qtyAdded: p.stockQty,
      buyPrice: p.buyPrice,
      isExistingStock,
      paidFromCash,
      source: isExistingStock ? 'existing_stock' : 'new_purchase',
    });
  }
  return NextResponse.json({ product: p }, { status: 201 });
}

export async function PUT(req) {
  if (!getSessionUserId()) return NextResponse.json({ error: 'না' }, { status: 401 });
  await connectDB();
  const body = await req.json();
  const oldProduct = await Product.findById(body.id);
  const isExistingStock = Boolean(body.isExistingStock);
  const paidFromCash = isExistingStock ? false : (body.paidFromCash !== false);

  const p = await Product.findByIdAndUpdate(
    body.id,
    {
      name: body.name,
      category: body.category,
      unit: body.unit,
      buyPrice: Number(body.buyPrice) || 0,
      sellPrice: Number(body.sellPrice) || 0,
      stockQty: Number(body.stockQty) || 0,
      lowStockAt: Number(body.lowStockAt) || 5,
      imageUrl: body.imageUrl || '',
      description: body.description || '',
      purchaseType: body.purchaseType || 'piece',
      packetUnit: body.packetUnit || 'কার্টন',
      piecesPerPacket: Number(body.piecesPerPacket) || 1,
      packetBuyPrice: Number(body.packetBuyPrice) || 0,
      packetSellPrice: Number(body.packetSellPrice) || 0,
      isExistingStock,
      paidFromCash,
    },
    { new: true }
  );
  if (oldProduct && p) {
    const diff = p.stockQty - oldProduct.stockQty;
    if (diff > 0) {
      await StockLog.create({
        productId: p._id,
        productName: p.name,
        qtyAdded: diff,
        buyPrice: p.buyPrice,
        isExistingStock,
        paidFromCash,
        source: isExistingStock ? 'existing_stock' : 'new_purchase',
      });
    }
  }
  return NextResponse.json({ product: p });
}

export async function PATCH(req) {
  if (!getSessionUserId()) return NextResponse.json({ error: 'না' }, { status: 401 });
  await connectDB();
  const body = await req.json();
  const { id, imageUrl } = body || {};
  if (!id) {
    return NextResponse.json({ error: 'পণ্যের আইডি প্রয়োজন' }, { status: 400 });
  }
  const updated = await Product.findByIdAndUpdate(
    id,
    { imageUrl: typeof imageUrl === 'string' ? imageUrl.trim() : '' },
    { new: true }
  );
  if (!updated) {
    return NextResponse.json({ error: 'পণ্য পাওয়া যায়নি' }, { status: 404 });
  }
  return NextResponse.json({ product: updated });
}

export async function DELETE(req) {
  if (!getSessionUserId()) return NextResponse.json({ error: 'না' }, { status: 401 });
  const { searchParams } = new URL(req.url);
  const id = searchParams.get('id');
  await connectDB();
  await Product.findByIdAndDelete(id);
  return NextResponse.json({ ok: true });
}
