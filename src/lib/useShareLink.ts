import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import { shareLink, type SharePayload } from './share';

/** shareLink + the toast that tells the visitor what happened (a finished/dismissed share sheet needs none). */
export function useShareLink() {
  const { t } = useTranslation();
  return useCallback(
    async (payload: SharePayload) => {
      const result = await shareLink(payload);
      if (result === 'copied') toast.success(t('shareLinkCopied'));
      else if (result === 'failed') toast.error(t('copyFailed'));
      return result;
    },
    [t],
  );
}
