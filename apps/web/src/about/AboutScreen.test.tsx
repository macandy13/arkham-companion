// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { initI18n } from '../i18n';
import { AboutScreen } from './AboutScreen';
import type { BuildInfo, CommitSha, PullRequestNumber } from './buildInfo';

/** A build whose values the tests below that spread it don't check, except where they replace them. */
const liveBuild: BuildInfo = {
  version: '0.1.80',
  commit: 'ec57dad0123456789abcdef0123456789abcdef0' as CommitSha,
  builtAt: new Date('2026-12-26T10:31:00Z'),
  deployment: { kind: 'live' },
};

function renderAbout(build: BuildInfo) {
  render(
    <MemoryRouter initialEntries={['/about']}>
      <AboutScreen build={build} />
    </MemoryRouter>,
  );
}

/** The value written after a term of the build's list. */
function valueOf(term: string): HTMLElement {
  const dt = within(screen.getByRole('region', { name: 'This version' })).getByText(term);
  return dt.nextElementSibling as HTMLElement;
}

describe('AboutScreen', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(cleanup);

  it('names the version, the commit it links to, when it was built and the live app', () => {
    renderAbout({
      version: '0.1.80',
      commit: 'ec57dad0123456789abcdef0123456789abcdef0' as CommitSha,
      builtAt: new Date('2026-12-26T10:31:00Z'),
      deployment: { kind: 'live' },
    });

    expect(valueOf('Version').textContent).toBe('0.1.80');
    const commit = within(valueOf('Build')).getByRole('link', { name: 'ec57dad' });
    expect(commit.getAttribute('href')).toBe(
      'https://github.com/macandy13/arkham-companion/commit/ec57dad0123456789abcdef0123456789abcdef0',
    );
    expect(valueOf('Built').querySelector('time')?.getAttribute('dateTime')).toBe(
      '2026-12-26T10:31:00.000Z',
    );
    expect(valueOf('Deployment').textContent).toBe('Live app');
  });

  it('links a preview to its pull request', () => {
    renderAbout({
      ...liveBuild,
      deployment: { kind: 'preview', pullRequest: 2520 as PullRequestNumber },
    });

    const pullRequest = within(valueOf('Deployment')).getByRole('link', {
      name: 'Preview of pull request #2520',
    });
    expect(pullRequest.getAttribute('href')).toBe(
      'https://github.com/macandy13/arkham-companion/pull/2520',
    );
  });

  it('names a local build without a commit', () => {
    renderAbout({ ...liveBuild, commit: undefined, deployment: { kind: 'local' } });

    expect(valueOf('Build').textContent).toBe('Unknown');
    expect(valueOf('Deployment').textContent).toBe('Local build');
  });

  it('says the app is an unofficial fan project and credits the publisher', () => {
    renderAbout(liveBuild);

    const notice = screen.getByRole('region', { name: 'Fan project' });
    expect(notice.textContent).toContain('unofficial fan project');
    expect(notice.textContent).toContain('© Fantasy Flight Games');
  });
});
