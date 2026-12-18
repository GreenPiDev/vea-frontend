import { useId, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../lib/auth/AuthContext';
import { apiErrorCode } from '../../lib/authForms';
import { QUESTION_MAX, QUESTION_MIN, useArtworkQuestions, useAskQuestion } from '../../lib/api/domains/questions';
import Login from '../auth/Login';
import { CheckIcon } from '../layout/icons';
import { formatDate } from '../panel/orgDetailFormat';

const FIRST_COUNT = 3;
/** vea-api's page size limit. */
const ALL_COUNT = 100;

interface ArtworkQuestionsProps {
  artworkId: string;
  /** Off on a sold or the visitor's own work: the answers stay, the form doesn't. */
  canAsk: boolean;
  /** The form (or, signed out, the sign-in before it) is open — owned by the card, which shows one sign-in at a time. */
  asking: boolean;
  onAskingChange: (asking: boolean) => void;
}

/**
 * "Soru ve cevaplar" on the artwork card: what others asked and were answered,
 * and the visitor's own question. Give it `key={artworkId}`.
 */
export default function ArtworkQuestions({ artworkId, canAsk, asking, onAskingChange }: ArtworkQuestionsProps) {
  const { t, i18n } = useTranslation();
  const { isAuthenticated } = useAuth();
  const fieldId = useId();
  const [showAll, setShowAll] = useState(false);
  const [text, setText] = useState('');
  const [sent, setSent] = useState(false);
  const { data } = useArtworkQuestions(artworkId, showAll ? ALL_COUNT : FIRST_COUNT);
  const ask = useAskQuestion();

  const questions = data?.items ?? [];
  if (!canAsk && questions.length === 0) return null;

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const question = text.trim();
    if (question.length < QUESTION_MIN || ask.isPending) return;
    ask.mutate(
      { artworkId, question },
      {
        onSuccess: () => {
          setText('');
          setSent(true);
          onAskingChange(false);
        },
      },
    );
  }

  return (
    <section className="border-t border-brand-200/70 pt-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-500">
          {t('questionsTitle')}
          {data && data.total > 0 && <span className="tabular-nums"> ({data.total})</span>}
        </h3>
        {canAsk && !asking && (
          <button
            type="button"
            onClick={() => {
              setSent(false);
              onAskingChange(true);
            }}
            className="cursor-pointer rounded-md border border-brand-300 bg-white px-3 py-1.5 text-sm font-medium text-brand-800 transition-colors hover:bg-brand-100"
          >
            {t('questionAsk')}
          </button>
        )}
      </div>

      {sent && (
        <p role="status" className="mt-3 flex items-start gap-2 text-sm text-brand-800">
          <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
          {t('questionSent')}
        </p>
      )}

      {canAsk && asking && !isAuthenticated && (
        <div className="mt-3 rounded-xl border border-brand-200 bg-white p-4">
          <p className="mb-3 text-base text-brand-700">{t('questionLoginPrompt')}</p>
          <Login autoFocusEmail={false} />
        </div>
      )}

      {canAsk && asking && isAuthenticated && (
        <form onSubmit={handleSubmit} className="mt-3 flex flex-col gap-2">
          <label htmlFor={fieldId} className="text-sm font-medium text-brand-800">
            {t('questionLabel')}
          </label>
          <textarea
            id={fieldId}
            autoFocus
            rows={3}
            maxLength={QUESTION_MAX}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={t('questionPlaceholder')}
            className="w-full rounded-lg border border-brand-300 bg-white px-3 py-2.5 text-base text-brand-950 outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-200"
          />
          <p className="text-xs text-brand-600">{t('questionPublicHint')}</p>
          {ask.isError && (
            <p role="alert" className="text-sm text-red-600">
              {t(apiErrorCode(ask.error) === 'QUESTION_LIMIT' ? 'questionLimit' : 'toastMutationError')}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => onAskingChange(false)}
              className="cursor-pointer rounded-lg border border-brand-300 bg-white px-4 py-2 text-sm font-medium text-brand-700 hover:bg-brand-50"
            >
              {t('commonCancel')}
            </button>
            <button
              type="submit"
              disabled={text.trim().length < QUESTION_MIN || ask.isPending}
              className="cursor-pointer rounded-lg bg-brand-900 px-4 py-2 text-sm font-medium text-brand-50 hover:bg-brand-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {t('questionSubmit')}
            </button>
          </div>
        </form>
      )}

      {data && questions.length === 0 && !asking && !sent && (
        <p className="mt-3 text-sm text-brand-600">{t('questionsEmptyCard')}</p>
      )}

      {questions.length > 0 && (
        <ul className="mt-3 flex flex-col divide-y divide-brand-200/70">
          {questions.map((item) => (
            <li key={item.id} className="py-3 first:pt-0">
              <p className="whitespace-pre-line break-words font-medium text-brand-900">{item.question}</p>
              <p className="mt-1.5 whitespace-pre-line break-words border-l-2 border-brand-300 pl-3 text-brand-700">
                {item.answer}
              </p>
              <p className="mt-1.5 text-xs text-brand-500">{formatDate(item.answeredAt, i18n.language)}</p>
            </li>
          ))}
        </ul>
      )}

      {data && !showAll && data.total > questions.length && (
        <button
          type="button"
          onClick={() => setShowAll(true)}
          className="mt-1 cursor-pointer text-sm font-medium text-brand-700 underline underline-offset-2 hover:text-brand-950"
        >
          {t('questionsShowAll', { count: data.total })}
        </button>
      )}
    </section>
  );
}
