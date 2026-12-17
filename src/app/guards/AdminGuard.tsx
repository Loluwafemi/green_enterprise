import type { ReactNode } from 'react';

// TODO(stage-8): Replace mock with live admin session and permissions from green-auth
export const useAdminSession = () => ({ isAdmin: true, name: 'Ada Okafor', email: 'ada.okafor@example.com' });

export function AdminGuard({ children }: { children: ReactNode }) {
  const { isAdmin } = useAdminSession();
  if (!isAdmin) return <p className="p-8">You need an admin account to view this area.</p>;
  return <>{children}</>;
}
