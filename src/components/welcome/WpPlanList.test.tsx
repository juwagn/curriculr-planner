import { beforeEach, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { WpPlanList } from './WpPlanList';
import { createDemoDoc, DEMO_DOC_ID } from '@/lib/demo';
import { storage } from '@/lib/storage';
import { useAuthStore } from '@/stores/auth';
import { useWpSyncStore } from '@/stores/wpSync';

vi.mock('@/lib/wp-sync', () => ({ pushDoc: vi.fn(), fetchDoc: vi.fn(), fetchDocList: vi.fn() }));
import { fetchDoc, fetchDocList, type FetchDocResult } from '@/lib/wp-sync';

beforeEach(() => {
  localStorage.clear();
  useAuthStore.setState({ status: 'authenticated', token: 'tok', claims: { sub: 'u', name: 'N', groups: [], exp: 9999999999 }, expiresAt: 9999999999, baseUrl: 'https://wp.test' });
  useWpSyncStore.getState().setConfig({ enabled: true, baseUrl: 'https://wp.test', links: {} });
});

it('drops a plan that arrives after the list was left', async () => {
  vi.mocked(fetchDocList).mockResolvedValue({ items: [{ sj: 'sj', name: 'Plan', stage: 'entwurf', version: 1, updatedAt: '', authorName: '' }] });
  let answer: (r: FetchDocResult) => void = () => {};
  vi.mocked(fetchDoc).mockReturnValue(new Promise((resolve) => { answer = resolve; }));
  const onLoaded = vi.fn();
  const { unmount } = render(<WpPlanList onLoaded={onLoaded} />);
  await userEvent.click(await screen.findByRole('button', { name: 'Plan von WordPress laden' }));
  unmount();
  await act(async () => answer({ exists: true, doc: createDemoDoc(), version: 1, stage: 'entwurf' }));
  expect(onLoaded).not.toHaveBeenCalled();
  expect(storage.getRawDoc(DEMO_DOC_ID)).toBeNull();
  expect(useWpSyncStore.getState().syncState).toBe('idle');
});
