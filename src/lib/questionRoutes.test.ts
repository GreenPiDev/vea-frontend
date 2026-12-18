import { describe, expect, it } from 'vitest';
import { questionsPath } from './questionRoutes';

describe('questionsPath', () => {
  it('opens the list on the right side of the role’s panel', () => {
    expect(questionsPath('VISITOR', 'asker')).toBe('/dashboard/buyer/my-questions');
    expect(questionsPath('SELLER', 'asker')).toBe('/dashboard/artist/my-questions');
    expect(questionsPath('SELLER', 'answerer')).toBe('/dashboard/artist/questions');
    expect(questionsPath('GALLERY_ADMIN', 'answerer')).toBe('/dashboard/organization/questions');
  });

  it('never sends a buyer to a page they don’t have', () => {
    expect(questionsPath('VISITOR', 'answerer')).toBe('/dashboard/buyer/my-questions');
  });
});
