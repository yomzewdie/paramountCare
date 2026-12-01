import { createContext } from 'react';

/**
 * True inside a navigator that shows a native header (the onboarding stack).
 * The header already covers the top safe area (status bar / Dynamic Island),
 * so Screen must not add the top inset again — on a recent iPhone that was
 * ~59pt of blank space above every step's title.
 */
export const NativeHeaderContext = createContext(false);
