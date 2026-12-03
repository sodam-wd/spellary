import type { ReactNode } from 'react';
// T30 experience: placeholder from T00.
export default function AppShell({ children }: { children: ReactNode }) {
  return <main>{children}</main>;
}
