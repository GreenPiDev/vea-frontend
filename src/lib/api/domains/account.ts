// The signed-in user's own profile, password, sessions and address book — mirrors vea-api's src/account/.
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Paths } from '../paths';
import { patch, post } from '../client';
import { useApiGetList, useApiMutations } from '../factory';
import type { ApiUser } from './auth';

export interface ApiAddress {
  id: string;
  title: string;
  name: string;
  surname: string;
  phone: string;
  address: string;
  city: string;
  country: string;
  zipCode: string | null;
  /** Exactly one per user, and first in the list. */
  isDefault: boolean;
}

export function useUpdateProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: { firstName: string; lastName: string; phone: string }) =>
      patch<ApiUser>({ path: Paths.AccountProfile, payload }),
    onSuccess: (user) => queryClient.setQueryData([Paths.AuthMe], user),
    meta: { successKey: 'toastProfileSaved', errorKey: 'toastProfileError' },
  });
}

export function useChangePassword() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: { currentPassword?: string; newPassword: string }) =>
      post<void>({ path: Paths.AuthChangePassword, payload }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [Paths.AuthMe] }),
    // Success and failure are both shown by the form.
    meta: { silentToast: true },
  });
}

export function useLogoutOthers() {
  return useMutation({
    mutationFn: () => post<{ ended: number }>({ path: Paths.AuthLogoutOthers }),
    meta: { successKey: 'toastLogoutOthersSuccess', errorKey: 'toastMutationError' },
  });
}

export function useAddresses(enabled = true) {
  return useApiGetList<ApiAddress>(Paths.AccountAddresses, undefined, { enabled });
}

const saved = { successKey: 'toastAddressSaved', errorKey: 'toastAddressError' };

export function useAddressMutations() {
  const queryClient = useQueryClient();
  const mutations = useApiMutations<ApiAddress>(Paths.AccountAddresses, undefined, {
    create: saved,
    update: saved,
    remove: { successKey: 'toastAddressRemoved', errorKey: 'toastAddressError' },
  });
  /** From the purchase form: a side effect of buying, so no toast of its own. */
  const createQuietly = async (payload: Partial<ApiAddress>) => {
    await post<ApiAddress>({ path: Paths.AccountAddresses, payload });
    void queryClient.invalidateQueries({ queryKey: [Paths.AccountAddresses] });
  };
  return { ...mutations, createQuietly };
}
