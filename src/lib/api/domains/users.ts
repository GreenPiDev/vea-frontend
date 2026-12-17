// User administration (vea-api src/user-admin): the SUPERADMIN's list of every
// account, and the gallery admin's read-only list of customers.
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Paths } from '../paths';
import { patch } from '../client';
import { useApiGetPaged } from '../factory';
import type { ListQueryParams } from '../paged';
import type { ApiUser } from './auth';

export interface ApiUserRow {
  id: string;
  email: string;
  /** Account name/phone, else the latest delivery address's. */
  name: string | null;
  phone: string | null;
  role: ApiUser['role'];
  createdAt: string;
  /** Non-null = the account can't sign in. */
  deactivatedAt: string | null;
  offerCount: number;
  purchaseCount: number;
  refundCount: number;
  /** Latest offer or purchase; null = never. */
  lastActivityAt: string | null;
}

export type UserFilters = {
  role?: ApiUser['role'];
  status?: 'active' | 'inactive';
};

export type CustomerFilters = {
  status?: 'active' | 'inactive';
  activity?: 'purchased' | 'refunded' | 'offer-only';
};

export function useAllUsers(params: ListQueryParams) {
  return useApiGetPaged<ApiUserRow>(Paths.Users, [Paths.Users, 'all'], params);
}

export function useCustomers(params: ListQueryParams) {
  return useApiGetPaged<ApiUserRow>(Paths.Customers, [Paths.Users, 'customers'], params);
}

export function useSetUserActive() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, active }: { userId: string; active: boolean }) =>
      patch<{ id: string; deactivatedAt: string | null }>({
        path: `${Paths.Users}/${userId}/active`,
        payload: { active },
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [Paths.Users] }),
    meta: { successKey: 'toastUserStatusSuccess', errorKey: 'toastUserStatusError' },
  });
}
