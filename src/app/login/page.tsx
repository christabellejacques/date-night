import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AuthShell } from '@/components/auth/AuthShell';
import { LoginForm } from '@/components/auth/forms';

export const metadata: Metadata = { title: 'Log in · Our Date Nights' };

export default function LoginPage() {
  return (
    <AuthShell title="Welcome back">
      <Suspense>
        <LoginForm />
      </Suspense>
    </AuthShell>
  );
}
