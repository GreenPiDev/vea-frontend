import { useTranslation } from 'react-i18next';

/**
 * KVKK aydınlatma metni, opened from the sign-up form in a new tab. The text
 * itself has to come from the company's lawyer; until it does, the page says
 * so. When it's in: bump CONSENT_VERSION in vea-api's auth.service.ts.
 */
export default function LegalKvkk() {
  const { t } = useTranslation();
  return (
    <main className="h-full overflow-y-auto bg-brand-50 px-6 py-12">
      <article className="mx-auto max-w-2xl">
        <h1 className="text-2xl font-semibold text-brand-950">{t('legalKvkkTitle')}</h1>
        <p className="mt-4 text-base text-brand-800">{t('legalTextPending')}</p>
      </article>
    </main>
  );
}
