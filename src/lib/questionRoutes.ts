import type { ApiUser } from './api/domains/auth';

type Role = ApiUser['role'] | undefined;

/** Where a question notification leads: the asker's "Sorularım" or the answering side's "Gelen Sorular". */
export function questionsPath(role: Role, side: 'asker' | 'answerer'): string {
  const panel = role === 'SELLER' ? 'artist' : role === 'GALLERY_ADMIN' ? 'organization' : 'buyer';
  // A buyer has no "Gelen Sorular".
  const section = side === 'answerer' && panel !== 'buyer' ? 'questions' : 'my-questions';
  return `/dashboard/${panel}/${section}`;
}
