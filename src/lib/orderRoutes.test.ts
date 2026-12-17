import { describe, expect, it } from 'vitest';
import { myOrdersPath, orderDetailPath, orderListPath, salesPath } from './orderRoutes';

describe('orderRoutes', () => {
  it("puts each role's orders under its own panel", () => {
    expect(myOrdersPath('VISITOR')).toBe('/dashboard/buyer/orders');
    expect(myOrdersPath('SELLER')).toBe('/dashboard/artist/orders');
    expect(myOrdersPath('GALLERY_ADMIN')).toBe('/dashboard/organization/orders');
    expect(myOrdersPath(undefined)).toBe('/dashboard/buyer/orders');
  });

  it('has a sales list only for the artist and the gallery admin', () => {
    expect(salesPath('SELLER')).toBe('/dashboard/artist/sales');
    expect(salesPath('GALLERY_ADMIN')).toBe('/dashboard/organization/sales');
    expect(salesPath('VISITOR')).toBeNull();
    expect(orderListPath('VISITOR', 'seller')).toBe('/dashboard/buyer/orders');
  });

  it('builds detail paths under the list', () => {
    expect(orderDetailPath('GALLERY_ADMIN', 'seller', 'o1')).toBe('/dashboard/organization/sales/o1');
    expect(orderDetailPath('SELLER', 'buyer', 'o1')).toBe('/dashboard/artist/orders/o1');
  });
});
