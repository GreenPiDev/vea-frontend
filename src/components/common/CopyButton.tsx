import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { copyToClipboard } from '../../lib/copyToClipboard';
import { CopyIcon } from '../layout/icons';

/** Small icon button that copies `value`; `what` names it in the label and the toast. */
export default function CopyButton({ value, what }: { value: string; what: string }) {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      onClick={() => {
        void copyToClipboard(value).then((ok) =>
          ok ? toast.success(t('transferCopied', { what })) : toast.error(t('copyFailed')),
        );
      }}
      aria-label={t('transferCopy', { what })}
      className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-brand-500 hover:bg-brand-100 hover:text-brand-900"
    >
      <CopyIcon className="h-4 w-4" />
    </button>
  );
}
