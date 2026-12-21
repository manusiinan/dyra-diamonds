import mongoose from 'mongoose';
const itemSchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  name: String, image: String,
  qty: { type: Number, required: true, min: 1 },
  price: { type: Number, required: true, min: 0 },
}, { _id: false });
const orderSchema = new mongoose.Schema({
  orderNumber: { type: String, unique: true, index: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  customerType: { type: String, enum: ['customer','wholesaler'], required: true },
  items: [itemSchema],
  subtotal: { type: Number, required: true, min: 0 },
  deliveryFee: { type: Number, required: true, min: 0 },
  total: { type: Number, required: true, min: 0 },
  currency: { type: String, default: 'AED' },
  status: { type: String, enum: ['pending','confirmed','processing','shipped','delivered','cancelled'], default: 'pending' },
  paymentMethod: { type: String, enum: ['cod','online'], default: 'cod' },
  paymentStatus: { type: String, enum: ['unpaid','paid','failed','refunded'], default: 'unpaid' },
  paymentProvider: { type: String, default: '' },
  paymentReference: { type: String, default: '' },
  customer: { name: String, email: String, phone: String, address: String, emirate: String, notes: String },
  adminNotified: { type: Boolean, default: false },
}, { timestamps: true });
export default mongoose.model('Order', orderSchema);
