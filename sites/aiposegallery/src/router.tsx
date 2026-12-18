import { createRouter } from '@tanstack/react-router';
import { routeTree } from './routeTree.gen';

export function getRouter() {
  // The guides publish trailing-slash canonical URLs (/guides/), so keep the slash a request arrives with instead of
  // letting the router redirect /guides/ to /guides. src/server.ts keeps every other page on its existing slashless
  // URL (a trailing slash still redirects, as the router did).
  return createRouter({ routeTree, scrollRestoration: true, defaultPreload: 'intent', trailingSlash: 'preserve' });
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
}
