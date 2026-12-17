// The gallery's bank accounts, one per currency (vea-api src/bank-accounts/) —
// shown to buyers paying by bank transfer. Gallery admins edit them in
// "Banka Bilgileri".
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { put, remove } from '../client';
import { useApiGetList } from '../factory';
import { Paths } from '../paths';

export interface ApiBankAccount {
  id: string;
  currency: string;
  bankName: string;
  accountHolder: string;
  iban: string;
  updatedAt: string;
}

export interface BankAccountPayload {
  bankName: string;
  accountHolder: string;
  iban: string;
}

const KEY = [Paths.BankAccountsMine];

export function useMyBankAccounts() {
  return useApiGetList<ApiBankAccount>(Paths.BankAccountsMine, KEY);
}

export function useSaveBankAccount() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ currency, ...payload }: BankAccountPayload & { currency: string }) =>
      put<ApiBankAccount>({ path: `${Paths.BankAccountsMine}/${currency}`, payload }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: KEY }),
    meta: { successKey: 'toastBankAccountSaved', errorKey: 'toastBankAccountError' },
  });
}

export function useRemoveBankAccount() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (currency: string) => remove<void>({ path: `${Paths.BankAccountsMine}/${currency}` }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: KEY }),
    meta: { successKey: 'toastBankAccountRemoved', errorKey: 'toastBankAccountError' },
  });
}
