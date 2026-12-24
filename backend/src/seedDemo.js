// Demo data seed for testing Dashboard charts (Day / Week / Month), orders, customers, wholesalers.
// Safe to run multiple times (uses upserts on email and orderNumber).
import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import { connectDB } from './config/db.js';
import User from './models/User.js';
import Product from './models/Product.js';
import Order from './models/Order.js';
import { deliveryFeeFor, round2 } from './utils/pricing.js';

dotenv.config();
await connectDB();

const products = await Product.find({ active: true, retailPrice: { $gt: 0 } }).sort({ retailPrice: 1 });
if (!products.length) {
  console.error('No active products found. Run `npm run seed` first.');
  process.exit(1);
}

const passHash = await bcrypt.hash('demo1234', 10);

const demoUsers = [
  { name: 'Aisha Al Mansoori', email: 'aisha@demo.dyra', role: 'customer', phone: '+971 50 112 3344', address: 'Villa 14, Jumeirah 2', emirate: 'Dubai' },
  { name: 'Sara Khalid', email: 'sara@demo.dyra', role: 'customer', phone: '+971 55 234 5566', address: 'Apt 1204, Marina Walk', emirate: 'Dubai' },
  { name: 'Fatima Hassan', email: 'fatima@demo.dyra', role: 'customer', phone: '+971 52 987 1122', address: 'Al Majaz Corniche Tower', emirate: 'Sharjah' },
  { name: 'Noor Al Suwaidi', email: 'noor@demo.dyra', role: 'customer', phone: '+971 56 445 7788', address: 'Saadiyat Beach Residence', emirate: 'Abu Dhabi' },
  { name: 'Omar Al Rashid', email: 'omar@demo.dyra', role: 'wholesaler', company: 'Al Rashid Jewellers LLC', phone: '+971 50 777 8899', address: 'Gold Souk, Deira', emirate: 'Dubai' },
  { name: 'Zainab Jewels', email: 'trade@zainabjewels.demo', role: 'wholesaler', company: 'Zainab Fine Jewellery', phone: '+971 54 333 2211', address: 'Al Wahda Mall Commercial', emirate: 'Abu Dhabi' },
];

const userMap = {};
for (const u of demoUsers) {
  const doc = await User.findOneAndUpdate(
    { email: u.email },
    { $set: { ...u, password: passHash, active: true } },
    { upsert: true, new: true }
  );
  userMap[u.email] = doc;
}

// Lower stock on 2 products so Low Stock Alerts panel shows real items for testing
await Product.updateOne({ _id: products[0]._id }, { $set: { stock: 3 } });
if (products[2]) await Product.updateOne({ _id: products[2]._id }, { $set: { stock: 4 } });

const daysAgo = (d, hour = 14) => {
  const dt = new Date();
  dt.setDate(dt.getDate() - d);
  dt.setHours(hour, 15, 0, 0);
  return dt;
};

const pick = (i) => products[i % products.length];

const specs = [
  // Today & last 7 days (Day chart)
  { no: 'DYRA-DEMO-001', days: 0, user: 'aisha@demo.dyra', items: [[0, 1]], status: 'pending', method: 'cod', pay: 'unpaid' },
  { no: 'DYRA-DEMO-002', days: 0, user: 'omar@demo.dyra', items: [[1, 2]], status: 'confirmed', method: 'online', pay: 'unpaid' },
  { no: 'DYRA-DEMO-003', days: 1, user: 'sara@demo.dyra', items: [[3, 1]], status: 'processing', method: 'cod', pay: 'unpaid' },
  { no: 'DYRA-DEMO-004', days: 2, user: 'fatima@demo.dyra', items: [[2, 1], [4, 1]], status: 'shipped', method: 'online', pay: 'paid' },
  { no: 'DYRA-DEMO-005', days: 3, user: 'noor@demo.dyra', items: [[5, 1]], status: 'delivered', method: 'cod', pay: 'paid' },
  { no: 'DYRA-DEMO-006', days: 4, user: 'trade@zainabjewels.demo', items: [[0, 3]], status: 'delivered', method: 'online', pay: 'paid' },
  { no: 'DYRA-DEMO-007', days: 5, user: 'aisha@demo.dyra', items: [[6, 1]], status: 'cancelled', method: 'cod', pay: 'unpaid' },
  { no: 'DYRA-DEMO-008', days: 6, user: 'sara@demo.dyra', items: [[1, 1]], status: 'delivered', method: 'cod', pay: 'paid' },
  // Previous weeks (Week chart)
  { no: 'DYRA-DEMO-009', days: 10, user: 'omar@demo.dyra', items: [[2, 2], [3, 2]], status: 'delivered', method: 'online', pay: 'paid' },
  { no: 'DYRA-DEMO-010', days: 16, user: 'fatima@demo.dyra', items: [[4, 1]], status: 'delivered', method: 'cod', pay: 'paid' },
  { no: 'DYRA-DEMO-011', days: 23, user: 'noor@demo.dyra', items: [[7, 1]], status: 'shipped', method: 'online', pay: 'paid' },
  { no: 'DYRA-DEMO-012', days: 30, user: 'trade@zainabjewels.demo', items: [[4, 2]], status: 'delivered', method: 'online', pay: 'paid' },
  { no: 'DYRA-DEMO-013', days: 38, user: 'aisha@demo.dyra', items: [[8, 1]], status: 'delivered', method: 'cod', pay: 'paid' },
  { no: 'DYRA-DEMO-014', days: 45, user: 'sara@demo.dyra', items: [[0, 1], [1, 1]], status: 'delivered', method: 'cod', pay: 'paid' },
  // Previous months (Month chart)
  { no: 'DYRA-DEMO-015', days: 65, user: 'omar@demo.dyra', items: [[1, 3]], status: 'delivered', method: 'online', pay: 'paid' },
  { no: 'DYRA-DEMO-016', days: 95, user: 'fatima@demo.dyra', items: [[5, 1]], status: 'delivered', method: 'cod', pay: 'paid' },
  { no: 'DYRA-DEMO-017', days: 125, user: 'noor@demo.dyra', items: [[2, 1]], status: 'delivered', method: 'online', pay: 'paid' },
  { no: 'DYRA-DEMO-018', days: 155, user: 'trade@zainabjewels.demo', items: [[3, 2]], status: 'delivered', method: 'online', pay: 'paid' },
];

for (const s of specs) {
  const u = userMap[s.user];
  const isWs = u.role === 'wholesaler';
  const items = s.items.map(([idx, qty]) => {
    const p = pick(idx);
    const price = isWs ? p.wholesalePrice : p.retailPrice;
    return { product: p._id, name: p.name, image: p.images?.[0] || '', qty, price };
  });
  const subtotal = round2(items.reduce((sum, i) => sum + i.price * i.qty, 0));
  const deliveryFee = deliveryFeeFor(subtotal);
  const total = round2(subtotal + deliveryFee);
  const createdAt = daysAgo(s.days);

  await Order.collection.updateOne(
    { orderNumber: s.no },
    {
      $set: {
        orderNumber: s.no,
        user: u._id,
        customerType: u.role,
        items,
        subtotal,
        deliveryFee,
        total,
        currency: 'AED',
        status: s.status,
        paymentMethod: s.method,
        paymentStatus: s.pay,
        paymentProvider: s.method === 'online' ? 'placeholder' : '',
        paymentReference: s.method === 'online' ? `REF-${s.no}` : '',
        customer: {
          name: u.name,
          email: u.email,
          phone: u.phone,
          address: u.address,
          emirate: u.emirate,
          notes: s.status === 'pending' ? 'Please call before delivery.' : '',
        },
        adminNotified: true,
        createdAt,
        updatedAt: createdAt,
      },
    },
    { upsert: true }
  );
}

console.log(`Demo seed done: ${demoUsers.length} demo accounts (password: demo1234), ${specs.length} orders across 6 months.`);
console.log('Customer login: aisha@demo.dyra / demo1234');
console.log('Wholesaler login: omar@demo.dyra / demo1234');
process.exit(0);
