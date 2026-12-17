import { useTranslation } from 'react-i18next';
import type { ApiUserRow } from '../../../lib/api/domains/users';
import type { ApiUser } from '../../../lib/api/domains/auth';
import { formatPhoneForDisplay } from '../../../lib/phone';
import type { GenericTableColumn } from '../../common/GenericTable';

export const USER_ROLE_LABEL_KEYS: Record<ApiUser['role'], string> = {
  VISITOR: 'userRoleVisitor',
  SELLER: 'userRoleSeller',
  GALLERY_ADMIN: 'userRoleGalleryAdmin',
  SUPERADMIN: 'userRoleSuperAdmin',
};

// Columns shared by the user and customer lists.
export function useUserColumns(): GenericTableColumn<ApiUserRow>[] {
  const { t, i18n } = useTranslation();
  const date = (iso: string | null) =>
    iso ? new Date(iso).toLocaleDateString(i18n.language, { dateStyle: 'medium' }) : '—';

  return [
    {
      key: 'user',
      header: t('userColUser'),
      render: (user) => (
        <>
          <p className="font-medium text-brand-900">{user.name ?? user.email}</p>
          {user.name && <p className="text-xs text-brand-500">{user.email}</p>}
          {user.phone && <p className="text-xs text-brand-500">{formatPhoneForDisplay(user.phone)}</p>}
        </>
      ),
    },
    {
      key: 'role',
      header: t('userColRole'),
      render: (user) => <span className="text-brand-700">{t(USER_ROLE_LABEL_KEYS[user.role])}</span>,
    },
    {
      key: 'activity',
      header: t('userColActivity'),
      render: (user) => (
        <span className="text-brand-700">
          {t('userActivitySummary', {
            offers: user.offerCount,
            purchases: user.purchaseCount,
            refunds: user.refundCount,
          })}
        </span>
      ),
    },
    {
      key: 'lastActivity',
      header: t('userColLastActivity'),
      render: (user) => <span className="whitespace-nowrap text-brand-700">{date(user.lastActivityAt)}</span>,
    },
    {
      key: 'createdAt',
      header: t('userColCreatedAt'),
      render: (user) => <span className="whitespace-nowrap text-brand-700">{date(user.createdAt)}</span>,
    },
    {
      key: 'status',
      header: t('userColStatus'),
      render: (user) => (
        <span
          className={`rounded-full px-2 py-0.5 text-xs font-medium ${
            user.deactivatedAt ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'
          }`}
        >
          {t(user.deactivatedAt ? 'userStatusInactive' : 'userStatusActive')}
        </span>
      ),
    },
  ];
}
