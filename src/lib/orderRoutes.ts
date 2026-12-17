import type { ApiUser } from './api/domains/auth';

// Where the order screens live in each role's panel. Buyer side ("Siparişlerim")
// exists for every buyer role; seller side ("Satışlarım" / "Satışlar") for the
// artist and the gallery admin. Detail pages hang under the list path.

type Role = ApiUser['role'] | undefined;

/** The buyer's "Siparişlerim" list. */
export function myOrdersPath(role: Role): string {
  switch (role) {
    case 'SELLER':
      return '/dashboard/artist/orders';
    case 'GALLERY_ADMIN':
      return '/dashboard/organization/orders';
    default:
      return '/dashboard/buyer/orders';
  }
}

/** The artist's "Satışlarım" / the gallery's "Satışlar"; null for roles without one. */
export function salesPath(role: Role): string | null {
  switch (role) {
    case 'SELLER':
      return '/dashboard/artist/sales';
    case 'GALLERY_ADMIN':
      return '/dashboard/organization/sales';
    default:
      return null;
  }
}

export function orderListPath(role: Role, side: 'buyer' | 'seller'): string {
  return (side === 'seller' ? salesPath(role) : null) ?? myOrdersPath(role);
}

export function orderDetailPath(role: Role, side: 'buyer' | 'seller', orderId: string): string {
  return `${orderListPath(role, side)}/${encodeURIComponent(orderId)}`;
}
