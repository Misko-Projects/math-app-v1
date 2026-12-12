import { createContext } from 'react';

/**
 * Check stays off until the answer changes (#34): after a wrong try the host holds every widget's
 * "check" button disabled until the child works on the item again, so the same wrong answer is
 * not sent twice at once. `WidgetHost` provides it; `CheckButton` reads it. Its own file, so the
 * host does not pull the kit's controls into the shell.
 */
export const CheckLockContext = createContext(false);

/** The class every "check" button carries: input on it does not count as changing the answer. */
export const CHECK_CLASS = 'ni-check';
