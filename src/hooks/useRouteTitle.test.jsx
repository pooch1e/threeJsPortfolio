/**
 * useRouteTitle tests — path-to-title mapping, agreement with the static
 * title in index.html, and updates on client-side navigation.
 */
import { readFileSync } from 'node:fs';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Link, MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { DEFAULT_TITLE, titleForPath, useRouteTitle } from './useRouteTitle';

function Page() {
  useRouteTitle();
  return <Link to="/experience/rects">go</Link>;
}

describe('titleForPath', () => {
  it.each([
    ['/', DEFAULT_TITLE],
    ['/homepage', 'Experiments | arczpng'],
    ['/homepage/', 'Experiments | arczpng'],
    ['/experience/rects', 'Ryoji | arczpng'],
    ['/experience/nope', DEFAULT_TITLE],
    ['/admin/users/1', 'Admin | arczpng'],
    ['/unknown', DEFAULT_TITLE],
  ])('%s -> %s', (path, title) => {
    expect(titleForPath(path)).toBe(title);
  });

  it('matches the static title in index.html', () => {
    expect(readFileSync('index.html', 'utf8')).toContain(`<title>${DEFAULT_TITLE}</title>`);
  });
});

describe('useRouteTitle', () => {
  it('updates the title on navigation', async () => {
    render(
      <MemoryRouter initialEntries={['/homepage']}>
        <Page />
      </MemoryRouter>,
    );
    expect(document.title).toBe('Experiments | arczpng');

    await userEvent.click(screen.getByText('go'));
    expect(document.title).toBe('Ryoji | arczpng');
  });
});
