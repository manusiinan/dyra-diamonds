// Seed admin + categories + bundled real Shopify products (offline-safe).
// Safe to run twice. Change the admin password before going live.
import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import fs from 'node:fs';
import { connectDB } from './config/db.js';
import User from './models/User.js';
import Product from './models/Product.js';
import Category from './models/Category.js';

dotenv.config();
await connectDB();
const adminEmail = process.env.SEED_ADMIN_EMAIL || 'admin@dyra.local';
const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'admin123';
await User.updateOne({ email: adminEmail }, { $set: {
  name: 'Dyra Admin', email: adminEmail,
  password: await bcrypt.hash(adminPassword, 10), role: 'admin', active: true,
} }, { upsert: true });

for (const [i, name] of ['Rings','Pendants','Earrings','Bracelets'].entries())
  await Category.updateOne({ name }, { $setOnInsert: { name, sortOrder: i } }, { upsert: true });

const products = JSON.parse(fs.readFileSync(new URL('./data/shopify-products.json', import.meta.url)));
for (const p of products)
  await Product.updateOne({ shopifyId: p.shopifyId }, { $set: p }, { upsert: true });

console.log(`Seed done: admin ${adminEmail} / ${adminPassword}, ${products.length} products`);
console.log('One product has AED 0 on Shopify and is hidden until admin sets its price.');
process.exit();
