import { useId, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { ANSWER_MAX, useAnswerQuestion, type ApiQuestion } from '../../../lib/api/domains/questions';

/** Answer a question, or correct the answer already on the artwork card. */
export default function AnswerQuestionModal({ question, onClose }: { question: ApiQuestion; onClose: () => void }) {
  const { t } = useTranslation();
  const id = useId();
  const answerQuestion = useAnswerQuestion();
  const [answer, setAnswer] = useState(question.answer ?? '');
  const trimmed = answer.trim();
  const canSubmit = trimmed !== '' && trimmed !== question.answer && !answerQuestion.isPending;

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (canSubmit) answerQuestion.mutate({ id: question.id, answer: trimmed }, { onSuccess: onClose });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <form
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSubmit}
        className="max-h-full w-full max-w-lg overflow-y-auto rounded-lg bg-white p-5 shadow-lg"
      >
        <h3 className="text-base font-semibold text-brand-900">{question.artwork.title}</h3>
        <p className="mt-2 whitespace-pre-line break-words text-sm text-brand-800">{question.question}</p>
        <label htmlFor={id} className="mt-4 block text-sm font-medium text-brand-900">
          {t('questionAnswerLabel')}
        </label>
        <textarea
          id={id}
          autoFocus
          rows={5}
          maxLength={ANSWER_MAX}
          value={answer}
          onChange={(e) => setAnswer(e.target.value)}
          className="mt-2 w-full rounded-md border border-brand-300 px-3 py-2 text-sm text-brand-900 focus:border-brand-600 focus:outline-none"
        />
        <p className="mt-1 text-xs text-brand-600">{t('questionAnswerHint')}</p>
        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-brand-300 px-3 py-1.5 text-sm text-brand-700 hover:bg-brand-100"
          >
            {t('commonCancel')}
          </button>
          <button
            type="submit"
            disabled={!canSubmit}
            className="rounded-md bg-brand-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-800 disabled:opacity-50"
          >
            {t('questionAnswerSubmit')}
          </button>
        </div>
      </form>
    </div>
  );
}
