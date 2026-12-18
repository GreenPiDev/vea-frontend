import { useTranslation } from 'react-i18next';
import { invoiceFields, type InvoiceField, type InvoiceFormValues } from '../../lib/invoiceForm';
import TextField from '../common/FormField';

interface InvoiceFieldsProps {
  values: InvoiceFormValues;
  onChange: (values: InvoiceFormValues) => void;
  errors: Partial<Record<InvoiceField, string>>;
  disabled: boolean;
}

const LABELS: Record<InvoiceField, string> = {
  title: 'invoiceCompanyTitle',
  taxOffice: 'invoiceTaxOffice',
  taxNumber: 'invoiceTaxNumber',
  address: 'invoiceAddress',
  city: 'buyNowCity',
  zipCode: 'buyNowZipCode',
  country: 'buyNowCountry',
};
const MAX_LENGTH: Record<InvoiceField, number> = {
  title: 200,
  taxOffice: 100,
  taxNumber: 11,
  address: 300,
  city: 60,
  zipCode: 10,
  country: 60,
};

/** Individual/company invoice, at the delivery address unless unticked. */
export default function InvoiceFields({ values, onChange, errors, disabled }: InvoiceFieldsProps) {
  const { t } = useTranslation();
  return (
    <div className="mt-3 flex flex-col gap-4">
      <div className="flex flex-wrap gap-x-6 gap-y-2">
        {(['INDIVIDUAL', 'CORPORATE'] as const).map((type) => (
          <label key={type} className="flex cursor-pointer items-center gap-2 text-brand-900">
            <input
              type="radio"
              name="invoice-type"
              checked={values.type === type}
              onChange={() => onChange({ ...values, type })}
              disabled={disabled}
              className="accent-brand-800"
            />
            {t(type === 'INDIVIDUAL' ? 'invoiceIndividual' : 'invoiceCorporate')}
          </label>
        ))}
      </div>
      <label className="flex cursor-pointer items-center gap-2 text-sm text-brand-800">
        <input
          type="checkbox"
          checked={values.sameAsDelivery}
          onChange={(e) => onChange({ ...values, sameAsDelivery: e.target.checked })}
          disabled={disabled}
          className="h-4 w-4 accent-brand-800"
        />
        {t('invoiceSameAddress')}
      </label>
      <div className="grid grid-cols-1 gap-4 empty:hidden @md:grid-cols-2">
        {invoiceFields(values).map((field) => (
          <TextField
            key={field}
            label={t(field === 'title' && values.type === 'INDIVIDUAL' ? 'invoicePersonName' : LABELS[field])}
            value={values[field]}
            onChange={(value) =>
              onChange({ ...values, [field]: field === 'taxNumber' ? value.replace(/\D/g, '') : value })
            }
            errorKey={errors[field]}
            inputMode={field === 'taxNumber' ? 'numeric' : undefined}
            maxLength={MAX_LENGTH[field]}
            disabled={disabled}
            className={field === 'title' || field === 'address' ? '@md:col-span-2' : undefined}
          />
        ))}
      </div>
    </div>
  );
}
