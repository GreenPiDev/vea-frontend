import { describe, expect, it } from 'vitest';
import { ApiError } from './api/client';
import { authErrorKey, newPasswordError } from './authForms';

describe('newPasswordError', () => {
  it('wants 8+ characters with a letter and a digit', () => {
    expect(newPasswordError('Dogru1234')).toBeNull();
    expect(newPasswordError('şifreğğ1')).toBeNull();
    expect(newPasswordError('kisa1')).toBe('authErrorPasswordLength');
    expect(newPasswordError('sadeceharf')).toBe('authErrorPasswordContent');
    expect(newPasswordError('1234567890')).toBe('authErrorPasswordContent');
  });
});

describe('authErrorKey', () => {
  it("reads vea-api's code, then the status", () => {
    expect(authErrorKey(new ApiError(409, { code: 'EMAIL_TAKEN' }))).toBe('authErrorEmailTaken');
    expect(authErrorKey(new ApiError(429, { message: 'ThrottlerException' }))).toBe('authErrorTooMany');
    expect(authErrorKey(new TypeError('network'))).toBe('toastMutationError');
  });
});
