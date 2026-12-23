/**
 * useRouteTitle — keeps document.title in step with the current route.
 * Writes to the static <title> in index.html rather than rendering a React
 * <title>, which would leave two in the document.
 */
import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { experienceBySlug } from '../config/experienceConfig';

const SITE_NAME = 'arczpng';

// Keep in step with <title> in index.html, which crawlers see before JS runs
export const DEFAULT_TITLE = `${SITE_NAME} | Three.js and shader experiments`;

const PAGE_NAMES = {
  '/homepage': 'Experiments',
  '/signup': 'Sign up',
  '/tests': 'Shader tests',
};

const pageName = (path) => {
  if (path === '/admin' || path.startsWith('/admin/')) return 'Admin';

  const slug = path.match(/^\/experience\/([^/]+)$/)?.[1];
  return slug ? experienceBySlug[slug]?.name : PAGE_NAMES[path];
};

export const titleForPath = (pathname) => {
  const name = pageName(pathname.replace(/(.)\/+$/, '$1'));
  return name ? `${name} | ${SITE_NAME}` : DEFAULT_TITLE;
};

export function useRouteTitle() {
  const { pathname } = useLocation();

  useEffect(() => {
    document.title = titleForPath(pathname);
  }, [pathname]);
}
