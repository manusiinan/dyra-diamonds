// Import real products/prices/images from the current Shopify website.
// Usage: npm run import:shopify
// Wholesale price defaults to 25% less than retail; admin can edit after.
import dotenv from 'dotenv';
import { connectDB } from './config/db.js';
import Product from './models/Product.js';
import Category from './models/Category.js';

dotenv.config();
await connectDB();
const url = process.env.SHOPIFY_PRODUCTS_URL || 'https://dyrajewellery.myshopify.com/products.json?limit=250';
const res = await fetch(url);
if (!res.ok) { console.error('Shopify fetch failed', res.status); process.exit(1); }
const { products = [] } = await res.json();
let count = 0;
for (const p of products) {
  const price = Number(p.variants?.[0]?.price || 0);
  const low = (p.title + ' ' + (p.product_type || '')).toLowerCase();
  const category = low.includes('necklace') || low.includes('pendant') ? 'Pendants'
    : low.includes('earring') ? 'Earrings'
    : low.includes('bracelet') ? 'Bracelets' : 'Rings';
  await Category.updateOne({ name: category }, { $setOnInsert: { name: category } }, { upsert: true });
  await Product.updateOne({ shopifyId: String(p.id) }, { $set: {
    shopifyId: String(p.id), slug: p.handle, name: p.title, category,
    collection: p.product_type || '',
    description: String(p.body_html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(),
    images: (p.images || []).map(i => i.src),
    retailPrice: price,
    wholesalePrice: Math.round(price * 0.75 * 100) / 100,
    moq: 2, stock: 10, featured: price >= 2900,
    active: price > 0, // price 0 on Shopify = hidden until admin sets a price
  } }, { upsert: true });
  count++;
}
console.log(`Imported ${count} products from Shopify`);
process.exit();
