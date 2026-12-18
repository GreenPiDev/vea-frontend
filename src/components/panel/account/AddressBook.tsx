import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAddresses, useAddressMutations, type ApiAddress } from '../../../lib/api/domains/account';
import { useAuth } from '../../../lib/auth/AuthContext';
import { formatAddress } from '../../../lib/orderDisplay';
import { formatPhoneForDisplay } from '../../../lib/phone';
import ConfirmModal from '../../common/ConfirmModal';
import GenericAddEditPanel from '../../common/GenericAddEditPanel';
import ProfileCard from '../ProfileCard';
import AddressForm from './AddressForm';

const action = 'cursor-pointer text-sm font-medium text-brand-100 underline underline-offset-2 hover:text-white';

export default function AddressBook() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { data: addresses, isError } = useAddresses();
  const { update, remove } = useAddressMutations();
  const [editing, setEditing] = useState<ApiAddress | 'new' | null>(null);
  const [removing, setRemoving] = useState<ApiAddress | null>(null);

  return (
    <ProfileCard title={t('addressBookTitle')}>
      <p className="text-sm text-brand-100">{t('addressBookIntro')}</p>
      {isError && <p className="text-sm text-red-300">{t('toastMutationError')}</p>}
      {addresses?.length === 0 && <p className="text-sm text-brand-200">{t('addressBookEmpty')}</p>}
      <ul className="grid gap-3 md:grid-cols-2">
        {addresses?.map((a) => (
          <li key={a.id} className="flex flex-col gap-2 border border-white/15 p-4">
            <p className="flex items-center gap-2 font-medium text-white">
              {a.title}
              {a.isDefault && (
                <span className="rounded bg-brand-200 px-1.5 py-0.5 text-xs text-brand-900">{t('addressDefault')}</span>
              )}
            </p>
            <p className="whitespace-pre-line break-words text-sm text-brand-100">
              {formatAddress({
                ...a,
                contactName: `${a.name} ${a.surname}`,
                zipCode: a.zipCode ?? undefined,
              })}
              {'\n'}
              {formatPhoneForDisplay(a.phone)}
            </p>
            <div className="mt-auto flex flex-wrap gap-4 pt-1">
              <button type="button" className={action} onClick={() => setEditing(a)}>
                {t('addressEdit')}
              </button>
              {!a.isDefault && (
                <button
                  type="button"
                  className={action}
                  disabled={update.isPending}
                  onClick={() => update.mutate({ id: a.id, updates: { isDefault: true } })}
                >
                  {t('addressMakeDefault')}
                </button>
              )}
              <button type="button" className={action} onClick={() => setRemoving(a)}>
                {t('addressRemove')}
              </button>
            </div>
          </li>
        ))}
      </ul>
      <button
        type="button"
        onClick={() => setEditing('new')}
        className="self-start rounded-md bg-brand-700 px-3 py-2 text-sm font-medium text-white hover:bg-brand-800"
      >
        {t('addressAdd')}
      </button>

      {editing && (
        <GenericAddEditPanel
          title={t(editing === 'new' ? 'addressAdd' : 'addressEdit')}
          onClose={() => setEditing(null)}
        >
          <AddressForm
            address={editing === 'new' ? undefined : editing}
            user={user}
            onDone={() => setEditing(null)}
          />
        </GenericAddEditPanel>
      )}
      {removing && (
        <ConfirmModal
          message={t('addressRemoveConfirm', { title: removing.title })}
          confirmLabel={t('addressRemove')}
          tone="danger"
          isSubmitting={remove.isPending}
          onCancel={() => setRemoving(null)}
          onConfirm={() => remove.mutate(removing.id, { onSuccess: () => setRemoving(null) })}
        />
      )}
    </ProfileCard>
  );
}
