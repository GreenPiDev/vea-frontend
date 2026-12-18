// Questions about an artwork — mirrors vea-api's src/questions/. Visitors see
// the answered ones on the artwork card (never who asked); the asker follows
// their own in "Sorularım", the artist / gallery admin answers in "Gelen Sorular".
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { patch, post, remove } from '../client';
import { useApiGetPaged, type ToastKey } from '../factory';
import type { ListQueryParams } from '../paged';
import { Paths } from '../paths';

export interface PublicQuestion {
  id: string;
  question: string;
  answer: string;
  answeredAt: string;
}

export interface ApiQuestion {
  id: string;
  question: string;
  answer: string | null;
  answeredAt: string | null;
  createdAt: string;
  /** A gallery admin took it off the artwork card. */
  hidden: boolean;
  artwork: { id: string; title: string; imageUrl: string; artistName: string };
  /** "Gelen Sorular" of a gallery admin only. */
  asker?: { name: string | null; email: string };
}

/** vea-api's limits (questions.dto.ts). */
export const QUESTION_MIN = 5;
export const QUESTION_MAX = 1000;
export const ANSWER_MAX = 2000;

const KEY = [Paths.Questions];

export function useArtworkQuestions(artworkId: string, pageSize: number) {
  return useApiGetPaged<PublicQuestion>(`${Paths.Artworks}/${artworkId}/questions`, [...KEY, 'artwork', artworkId], {
    page: 1,
    pageSize,
  });
}

export function useMyQuestions(params: ListQueryParams) {
  return useApiGetPaged<ApiQuestion>(`${Paths.Questions}/mine`, [...KEY, 'mine'], params);
}

export function useReceivedQuestions(params: ListQueryParams) {
  return useApiGetPaged<ApiQuestion>(`${Paths.Questions}/received`, [...KEY, 'received'], params);
}

// Every mutation refreshes every question list on screen.
function useQuestionMutation<TVars>(
  mutationFn: (vars: TVars) => Promise<unknown>,
  meta: { successKey: ToastKey; errorKey: ToastKey } | { silentToast: true },
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: KEY }),
    meta,
  });
}

/** No toast: the form itself says how it went. */
export function useAskQuestion() {
  return useQuestionMutation(
    ({ artworkId, question }: { artworkId: string; question: string }) =>
      post({ path: `${Paths.Artworks}/${artworkId}/questions`, payload: { question } }),
    { silentToast: true },
  );
}

export function useAnswerQuestion() {
  return useQuestionMutation(
    ({ id, answer }: { id: string; answer: string }) =>
      patch({ path: `${Paths.Questions}/${id}/answer`, payload: { answer } }),
    { successKey: 'toastQuestionAnswerSuccess', errorKey: 'toastQuestionAnswerError' },
  );
}

export function useSetQuestionHidden() {
  return useQuestionMutation(
    ({ id, hidden }: { id: string; hidden: boolean }) =>
      patch({ path: `${Paths.Questions}/${id}/visibility`, payload: { hidden } }),
    {
      successKey: (vars) =>
        (vars as { hidden: boolean }).hidden ? 'toastQuestionHidden' : 'toastQuestionShown',
      errorKey: 'toastMutationError',
    },
  );
}

export function useWithdrawQuestion() {
  return useQuestionMutation((id: string) => remove({ path: `${Paths.Questions}/${id}` }), {
    successKey: 'toastQuestionWithdrawn',
    errorKey: 'toastMutationError',
  });
}
