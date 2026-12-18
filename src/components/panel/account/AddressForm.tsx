import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useAddressMutations, type ApiAddress } from '../../../lib/api/domains/account';
import type { ApiUser } from '../../../lib/api/domains/auth';
import { nationalNumberError, toE164, toPhoneValue } from '../../../lib/phone';
import TextField from '../../common/FormField';
import PhoneField from '../../common/PhoneField';

interface AddressFormProps {
  /** Missing = a new address, with the recipient prefilled from the account. */
  address?: ApiAddress;
  user?: ApiUser;
  onDone: () => void;
}

export default function AddressForm({ address, user, onDone }: AddressFormProps) {
  const { t } = useTranslation();
  const { create, update } = useAddressMutations();
  const [values, setValues] = useState({
    title: address?.title ?? '',
    name: address?.name ?? user?.firstName ?? '',
    surname: address?.surname ?? user?.lastName ?? '',
    address: address?.address ?? '',
    city: address?.city ?? '',
    zipCode: address?.zipCode ?? '',
    country: address?.country ?? 'Türkiye',
  });
  const [phone, setPhone] = useState(() => toPhoneValue(address?.phone ?? user?.phone));
  const [isDefault, setIsDefault] = useState(address?.isDefault ?? false);
  const [showErrors, setShowErrors] = useState(false);
  type Field = keyof typeof values;

  function errorOf(field: Field): string | null {
    const value = values[field].trim();
    if (field === 'zipCode') return value && !/^[A-Za-z0-9 -]{3,10}$/.test(value) ? 'buyNowErrorZipCode' : null;
    if (!value) return 'buyNowErrorRequired';
    return field === 'address' && value.length < 5 ? 'buyNowErrorLength' : null;
  }
  const phoneError = nationalNumberError(phone.digits, phone.countryCode);
  const busy = create.isPending || update.isPending;

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setShowErrors(true);
    if (phoneError || (Object.keys(values) as Field[]).some(errorOf)) return;
    const payload: Partial<ApiAddress> = {
      ...(Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v.trim()])) as typeof values),
      zipCode: values.zipCode.trim() || null,
      phone: toE164(phone.countryCode, phone.digits),
      isDefault,
    };
    if (address) update.mutate({ id: address.id, updates: payload }, { onSuccess: onDone });
    else create.mutate(payload, { onSuccess: onDone });
  }

  const field = (name: Field, label: string, autoComplete: string, maxLength: number, className?: string) => (
    <TextField
      label={t(label)}
      value={values[name]}
      onChange={(value) => setValues((v) => ({ ...v, [name]: value }))}
      errorKey={showErrors ? errorOf(name) : null}
      autoComplete={autoComplete}
      maxLength={maxLength}
      className={className}
    />
  );

  return (
    <form onSubmit={handleSubmit} noValidate className="grid max-h-[70vh] grid-cols-2 gap-3 overflow-y-auto p-1">
      {field('title', 'addressTitleLabel', 'off', 40, 'col-span-2')}
      {field('name', 'buyNowName', 'given-name', 60)}
      {field('surname', 'buyNowSurname', 'family-name', 60)}
      <PhoneField
        label={t('buyNowPhone')}
        value={phone}
        onChange={setPhone}
        errorKey={showErrors ? phoneError : null}
        className="col-span-2"
      />
      {field('address', 'buyNowAddress', 'street-address', 300, 'col-span-2')}
      {field('city', 'buyNowCity', 'address-level2', 60)}
      {field('zipCode', 'buyNowZipCode', 'postal-code', 10)}
      {field('country', 'buyNowCountry', 'country-name', 60, 'col-span-2')}
      {!address?.isDefault && (
        <label className="col-span-2 flex items-center gap-2 text-sm text-brand-800">
          <input
            type="checkbox"
            checked={isDefault}
            onChange={(e) => setIsDefault(e.target.checked)}
            className="h-4 w-4 accent-brand-800"
          />
          {t('addressMakeDefault')}
        </label>
      )}
      <button
        type="submit"
        disabled={busy}
        className="col-span-2 rounded-lg bg-brand-900 px-4 py-2.5 text-base font-medium text-brand-50 hover:bg-brand-800 disabled:opacity-50"
      >
        {t('commonSave')}
      </button>
    </form>
  );
}
