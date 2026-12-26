import { createContext, useContext } from 'react';

export type PoseAuthState = 'loading' | 'guest' | 'signed_in';

/**
 * Auth status provided by the root layout so workspace controls can distinguish
 * guests from signed-in users (and pending session checks) without calling router hooks.
 */
export const PoseAuthContext = createContext<PoseAuthState>('guest');

export function usePoseAuthState(): PoseAuthState {
  return useContext(PoseAuthContext);
}
