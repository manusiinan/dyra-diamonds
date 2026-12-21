import test from 'node:test';
import assert from 'node:assert/strict';
import { deliveryFeeFor, priceForRole, shapeProduct } from '../src/utils/pricing.js';
import { validateProductInput } from '../src/utils/validate.js';

const product = { name: 'Ring', retailPrice: 1000, wholesalePrice: 750, moq: 2 };

test('delivery AED 30, free above AED 1000', () => {
  assert.equal(deliveryFeeFor(999), 30);
  assert.equal(deliveryFeeFor(1000), 0);
  assert.equal(deliveryFeeFor(5000), 0);
});
test('role pricing', () => {
  assert.equal(priceForRole(product, 'customer'), 1000);
  assert.equal(priceForRole(product, 'wholesaler'), 750);
  assert.equal(priceForRole(product, undefined), 1000);
});
test('wholesale price never leaks to public/customer', () => {
  for (const role of [undefined, null, 'customer']) {
    const shaped = shapeProduct(product, role);
    assert.equal('wholesalePrice' in shaped, false);
    assert.equal('moq' in shaped, false);
  }
  assert.equal(shapeProduct(product, 'wholesaler').wholesalePrice, 750);
  assert.equal(shapeProduct(product, 'admin').moq, 2);
});
test('product validation', () => {
  assert.match(validateProductInput({}), /name/i);
  assert.match(validateProductInput({ name: 'x', category: 'Rings', retailPrice: 100, wholesalePrice: 200 }), /Wholesale/);
  assert.equal(validateProductInput({ name: 'x', category: 'Rings', retailPrice: 100, wholesalePrice: 75 }), null);
});
