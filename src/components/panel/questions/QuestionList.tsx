import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  useMyQuestions,
  useReceivedQuestions,
  useSetQuestionHidden,
  useWithdrawQuestion,
  type ApiQuestion,
} from '../../../lib/api/domains/questions';
import { useAuth } from '../../../lib/auth/AuthContext';
import { usePagedListState } from '../../../lib/usePagedListState';
import ConfirmModal from '../../common/ConfirmModal';
import type { GenericTableColumn } from '../../common/GenericTable';
import PagedList from '../../common/PagedList';
import { formatDateTime } from '../orgDetailFormat';
import AnswerQuestionModal from './AnswerQuestionModal';

type QuestionFilters = { state?: 'waiting' | 'answered' };

const actionClass =
  'cursor-pointer whitespace-nowrap rounded-md border border-brand-300 bg-white px-2.5 py-1 text-xs font-medium text-brand-700 transition-colors hover:bg-brand-100 hover:text-brand-900 disabled:opacity-50';

/** "Sorularım" — what this user asked, in every buyer role's panel. */
export function MyQuestionList() {
  const { t } = useTranslation();
  const list = usePagedListState<QuestionFilters>({});
  const query = useMyQuestions(list.params);
  const withdraw = useWithdrawQuestion();
  const [withdrawing, setWithdrawing] = useState<ApiQuestion | null>(null);

  return (
    <>
      <QuestionTable
        list={list}
        query={query}
        emptyMessage={t('myQuestionsEmpty')}
        renderActions={(row) =>
          row.answeredAt ? null : (
            <button type="button" className={actionClass} onClick={() => setWithdrawing(row)}>
              {t('questionWithdraw')}
            </button>
          )
        }
      />
      {withdrawing && (
        <ConfirmModal
          message={t('questionWithdrawConfirm')}
          confirmLabel={t('questionWithdraw')}
          tone="danger"
          isSubmitting={withdraw.isPending}
          onCancel={() => setWithdrawing(null)}
          onConfirm={() => withdraw.mutate(withdrawing.id, { onSettled: () => setWithdrawing(null) })}
        />
      )}
    </>
  );
}

/** "Gelen Sorular" — the artist's own works / every work of the gallery. Waiting ones are tinted. */
export function ReceivedQuestionList() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const isGallery = user?.role === 'GALLERY_ADMIN';
  const list = usePagedListState<QuestionFilters>({});
  const query = useReceivedQuestions(list.params);
  const setHidden = useSetQuestionHidden();
  const [answering, setAnswering] = useState<ApiQuestion | null>(null);

  const askerColumn: GenericTableColumn<ApiQuestion> = {
    key: 'asker',
    header: t('questionColAsker'),
    render: (row) => (
      <span className="block max-w-48 truncate text-brand-800" title={row.asker?.email}>
        {row.asker?.name || row.asker?.email}
      </span>
    ),
  };

  return (
    <>
      <QuestionTable
        list={list}
        query={query}
        emptyMessage={t('receivedQuestionsEmpty')}
        extraColumns={isGallery ? [askerColumn] : []}
        getRowClassName={(row) => (row.answeredAt ? '' : 'bg-amber-50')}
        renderActions={(row) => (
          <div className="flex flex-wrap justify-end gap-1.5">
            <button type="button" className={actionClass} onClick={() => setAnswering(row)}>
              {t(row.answeredAt ? 'questionAnswerEdit' : 'questionAnswer')}
            </button>
            {isGallery && (
              <button
                type="button"
                className={actionClass}
                disabled={setHidden.isPending}
                onClick={() => setHidden.mutate({ id: row.id, hidden: !row.hidden })}
              >
                {t(row.hidden ? 'questionShow' : 'questionHide')}
              </button>
            )}
          </div>
        )}
      />
      {answering && <AnswerQuestionModal question={answering} onClose={() => setAnswering(null)} />}
    </>
  );
}

interface QuestionTableProps {
  list: ReturnType<typeof usePagedListState<QuestionFilters>>;
  query: ReturnType<typeof useMyQuestions>;
  emptyMessage: string;
  renderActions: GenericTableColumn<ApiQuestion>['render'];
  extraColumns?: GenericTableColumn<ApiQuestion>[];
  getRowClassName?: (row: ApiQuestion) => string;
}

function QuestionTable({
  list,
  query,
  emptyMessage,
  renderActions,
  extraColumns = [],
  getRowClassName,
}: QuestionTableProps) {
  const { t, i18n } = useTranslation();
  const columns: GenericTableColumn<ApiQuestion>[] = [
    {
      key: 'artwork',
      header: t('orderColArtwork'),
      render: ({ artwork }) => (
        <div className="flex items-center gap-3">
          <img src={artwork.imageUrl} alt="" loading="lazy" className="h-12 w-12 shrink-0 rounded object-cover" />
          <div className="min-w-0">
            <p className="max-w-48 truncate font-medium text-brand-900" title={artwork.title}>
              {artwork.title}
            </p>
            <p className="max-w-48 truncate text-xs text-brand-600">{artwork.artistName}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'question',
      header: t('questionColText'),
      render: (row) => (
        <div className="min-w-0 max-w-xl text-left md:min-w-64">
          <p className="whitespace-pre-line break-words font-medium text-brand-900">{row.question}</p>
          {row.answer && (
            <p className="mt-1 whitespace-pre-line break-words border-l-2 border-brand-300 pl-2 text-brand-700">
              {row.answer}
            </p>
          )}
        </div>
      ),
    },
    ...extraColumns,
    {
      key: 'date',
      header: t('orderColDate'),
      render: (row) => (
        <span className="whitespace-nowrap text-brand-700">{formatDateTime(row.createdAt, i18n.language)}</span>
      ),
    },
    {
      key: 'state',
      header: t('orderColStatus'),
      render: (row) => {
        const [key, tone] = row.hidden
          ? ['questionStateHidden', 'bg-brand-200 text-brand-800']
          : row.answeredAt
            ? ['questionStateAnswered', 'bg-green-100 text-green-900']
            : ['questionStateWaiting', 'bg-amber-100 text-amber-900'];
        return <span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${tone}`}>{t(key)}</span>;
      },
    },
    { key: 'actions', header: t('orderColActions'), render: renderActions },
  ];

  return (
    <PagedList<ApiQuestion, QuestionFilters>
      list={list}
      query={query}
      searchPlaceholder={t('questionsSearchPlaceholder')}
      filters={[
        {
          key: 'state',
          label: t('orderColStatus'),
          options: [
            { value: 'waiting', label: t('questionStateWaiting') },
            { value: 'answered', label: t('questionStateAnswered') },
          ],
        },
      ]}
      columns={columns}
      getRowKey={(row) => row.id}
      emptyMessage={emptyMessage}
      getRowClassName={getRowClassName}
    />
  );
}
