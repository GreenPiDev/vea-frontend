import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  useAllUsers,
  useSetUserActive,
  type ApiUserRow,
  type UserFilters,
} from '../../../lib/api/domains/users';
import type { ApiUser } from '../../../lib/api/domains/auth';
import { usePagedListState } from '../../../lib/usePagedListState';
import ConfirmModal from '../../common/ConfirmModal';
import PagedList from '../../common/PagedList';
import Tooltip from '../../layout/Tooltip';
import { BanIcon, CheckIcon } from '../../layout/icons';
import { USER_ROLE_LABEL_KEYS, useUserColumns } from './useUserColumns';

// SUPERADMIN: every account, with deactivate / reactivate.
export default function AllUsersList() {
  const { t } = useTranslation();
  const list = usePagedListState<UserFilters>({});
  const query = useAllUsers(list.params);
  const columns = useUserColumns();
  const setActive = useSetUserActive();
  const [target, setTarget] = useState<ApiUserRow | null>(null);
  const activating = !!target?.deactivatedAt;

  return (
    <>
      <PagedList
        list={list}
        query={query}
        searchPlaceholder={t('userSearch')}
        filters={[
          {
            key: 'role',
            label: t('userColRole'),
            options: (Object.keys(USER_ROLE_LABEL_KEYS) as ApiUser['role'][]).map((role) => ({
              value: role,
              label: t(USER_ROLE_LABEL_KEYS[role]),
            })),
          },
          {
            key: 'status',
            label: t('userColStatus'),
            options: [
              { value: 'active', label: t('userStatusActive') },
              { value: 'inactive', label: t('userStatusInactive') },
            ],
          },
        ]}
        columns={[
          ...columns,
          {
            key: 'actions',
            header: t('userColActions'),
            // A superadmin account can't be changed (vea-api refuses too).
            render: (user) => {
              if (user.role === 'SUPERADMIN') return null;
              const label = t(user.deactivatedAt ? 'userActivate' : 'userDeactivate');
              return (
                <Tooltip label={label} placement="top">
                  <button
                    type="button"
                    onClick={() => setTarget(user)}
                    aria-label={label}
                    className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border transition-colors ${
                      user.deactivatedAt
                        ? 'border-brand-300 text-brand-700 hover:bg-brand-100 hover:text-brand-900'
                        : 'border-red-300 text-red-600 hover:bg-red-50 hover:text-red-800'
                    }`}
                  >
                    {user.deactivatedAt ? <CheckIcon className="h-4 w-4" /> : <BanIcon className="h-4 w-4" />}
                  </button>
                </Tooltip>
              );
            },
          },
        ]}
        getRowKey={(user) => user.id}
        emptyMessage={t('usersEmpty')}
      />

      {target && (
        <ConfirmModal
          message={t(activating ? 'userActivateConfirm' : 'userDeactivateConfirm', { email: target.email })}
          confirmLabel={t(activating ? 'userActivate' : 'userDeactivate')}
          tone={activating ? 'primary' : 'danger'}
          isSubmitting={setActive.isPending}
          onCancel={() => setTarget(null)}
          onConfirm={() =>
            setActive.mutate({ userId: target.id, active: activating }, { onSuccess: () => setTarget(null) })
          }
        />
      )}
    </>
  );
}
