import { ApiError } from './api/client';

/** Mirrors vea-api's NewPassword(): 8–64 characters, a letter and a digit. i18n key, or null when fine. */
export function newPasswordError(password: string): string | null {
  if (password.length < 8 || password.length > 64) return 'authErrorPasswordLength';
  return /\p{L}/u.test(password) && /\d/.test(password) ? null : 'authErrorPasswordContent';
}

export function apiErrorCode(error: unknown): string | undefined {
  if (!(error instanceof ApiError)) return undefined;
  const { body } = error;
  return typeof body === 'object' && body && 'code' in body ? String(body.code) : undefined;
}

/** Seconds vea-api says to wait, when it does. */
export function retryAfterSeconds(error: unknown): number | undefined {
  if (!(error instanceof ApiError)) return undefined;
  const { body } = error;
  const value = typeof body === 'object' && body && 'retryAfter' in body ? Number(body.retryAfter) : NaN;
  return Number.isFinite(value) ? value : undefined;
}

// vea-api's AuthErrorCode → text.
const ERROR_KEYS: Record<string, string> = {
  ACCOUNT_DEACTIVATED: 'authAccountDeactivated',
  ACCOUNT_LOCKED: 'authErrorLocked',
  CODE_COOLDOWN: 'authErrorCooldown',
  CODE_LIMIT: 'authErrorCodeLimit',
  EMAIL_TAKEN: 'authErrorEmailTaken',
  INVALID_CODE: 'authErrorInvalidCode',
  INVALID_CREDENTIALS: 'authErrorInvalidCredentials',
  MAIL_FAILED: 'authRequestCodeError',
  NO_ACCOUNT: 'authErrorNoAccount',
  NO_PASSWORD: 'authErrorNoPassword',
  REGISTRATION_EXPIRED: 'authErrorRegistrationExpired',
  WRONG_PASSWORD: 'authErrorWrongPassword',
};

export function authErrorKey(error: unknown): string {
  const code = apiErrorCode(error);
  if (code && ERROR_KEYS[code]) return ERROR_KEYS[code];
  const status = error instanceof ApiError ? error.status : undefined;
  if (status === 429) return 'authErrorTooMany';
  if (status === 400) return 'authErrorInvalidForm';
  return 'toastMutationError';
}
