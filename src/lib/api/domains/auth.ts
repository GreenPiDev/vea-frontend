// Auth domain hooks. Auth doesn't fit the generic CRUD factory, so these are
// hand-written mutations/query on top of the same get/post primitives.
import { Paths } from '../paths';
import { get, post } from '../client';
import { useMutation, useQuery, type UseQueryOptions } from '@tanstack/react-query';

export interface ApiUser {
  id: string;
  email: string;
  /** Display name, "firstName lastName". */
  name: string | null;
  firstName: string | null;
  lastName: string | null;
  phone: string | null;
  role: 'VISITOR' | 'SELLER' | 'GALLERY_ADMIN' | 'SUPERADMIN';
  /** Set for ADMIN (which org's shared exhibition pool they manage) and for
   * ARTIST (which org's curator invited them) — null otherwise. */
  organizationId: string | null;
  /** Same scope as organizationId; the nested object so the org's display
   * name is available without a second request (e.g. auto-filling an
   * invited artist's "Kurum Adı" field). */
  organization: { id: string; name: string } | null;
  createdAt: string;
  hasPassword: boolean;
  /** The password was assigned by us — the panel asks for a new one. */
  passwordTemporary: boolean;
}

export interface SignedIn {
  accessToken: string;
  user: ApiUser;
}

export interface CodeSent {
  status: string;
  /** Only from a local vea-api with AUTH_ECHO_CODES=true; never in production. */
  devCode?: string;
}

export interface SignInContext {
  remember: boolean;
  deviceId?: string;
}

export interface RegisterPayload {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  password: string;
  kvkkAccepted: boolean;
  agreementAccepted: boolean;
  accuracyConfirmed: boolean;
}

// The sign-in form shows its errors inline, next to what caused them.
const SILENT = { silentToast: true };

function useAuthPost<TPayload, TResult>(path: string) {
  return useMutation({
    mutationFn: (payload: TPayload) => post<TResult>({ path, payload }),
    meta: SILENT,
  });
}

export const useLogin = () =>
  useAuthPost<{ email: string; password: string } & SignInContext, SignedIn>(Paths.AuthLogin);
export const useRegister = () => useAuthPost<RegisterPayload, CodeSent & { registrationId: string }>(Paths.AuthRegister);
export const useVerifyRegistration = () =>
  useAuthPost<{ registrationId: string; code: string } & SignInContext, SignedIn>(Paths.AuthRegisterVerify);
export const useRequestCode = () => useAuthPost<{ email: string }, CodeSent>(Paths.AuthRequestCode);
export const useVerifyCode = () =>
  useAuthPost<{ email: string; code: string } & SignInContext, SignedIn>(Paths.AuthVerifyCode);
export const useForgotPassword = () => useAuthPost<{ email: string }, CodeSent>(Paths.AuthForgotPassword);
export const useResetPassword = () =>
  useAuthPost<{ email: string; code: string; password: string } & SignInContext, SignedIn>(Paths.AuthResetPassword);

export function useCurrentUser(options?: Omit<UseQueryOptions<ApiUser>, 'queryKey' | 'queryFn'>) {
  return useQuery<ApiUser>({
    queryKey: [Paths.AuthMe],
    queryFn: () => get<ApiUser>({ path: Paths.AuthMe }),
    staleTime: 60_000,
    retry: false,
    ...options,
  });
}
