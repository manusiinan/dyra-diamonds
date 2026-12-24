import express from 'express';
import cors from 'cors';
import auth from './routes/auth.js';
import products from './routes/products.js';
import categories from './routes/categories.js';
import orders from './routes/orders.js';
import admin from './routes/admin.js';
import payments from './routes/payments.js';

const app = express();
app.use(cors());
app.use(express.json({ limit: '15mb' }));
app.get('/api/health', (req, res) => res.json({ ok: true, app: 'Dyra Diamonds API', version: '3.0.0' }));
app.use('/api/auth', auth);
app.use('/api/products', products);
app.use('/api/categories', categories);
app.use('/api/orders', orders);
app.use('/api/admin', admin);
app.use('/api/payments', payments);
app.use((req, res) => res.status(404).json({ message: 'Not found' }));
app.use((err, req, res, next) => {
  console.error(err);
  if (err.code === 11000) return res.status(400).json({ message: 'Duplicate value (email or name already exists)' });
  res.status(err.status || 500).json({ message: err.message || 'Server error' });
});
export default app;
