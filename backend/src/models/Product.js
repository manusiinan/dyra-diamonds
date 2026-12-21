import mongoose from 'mongoose';
const productSchema = new mongoose.Schema({
  shopifyId: { type: String, index: true, sparse: true },
  slug: { type: String, trim: true, index: true },
  name: { type: String, required: true, trim: true, maxlength: 200 },
  category: { type: String, required: true, trim: true, index: true },
  collection: { type: String, trim: true, default: '' },
  description: { type: String, default: '' },
  images: [{ type: String }],
  retailPrice: { type: Number, required: true, min: 0 },
  wholesalePrice: { type: Number, required: true, min: 0 },
  moq: { type: Number, default: 1, min: 1 },
  stock: { type: Number, default: 0, min: 0 },
  featured: { type: Boolean, default: false },
  tags: [{ type: String }],
  active: { type: Boolean, default: true },
}, { timestamps: true, suppressReservedKeysWarning: true });
export default mongoose.model('Product', productSchema);
