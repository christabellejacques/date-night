import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AuthShell } from '@/components/auth/AuthShell';
import { RegisterForm } from '@/components/auth/forms';

export const metadata: Metadata = { title: 'Create an account · Our Date Nights' };

export default function RegisterPage() {
  return (
    <AuthShell
      title="Create your account"
      intro={<p>Each of you gets your own login. Once you’re in, you can start your list or join your partner’s.</p>}
    >
      <Suspense>
        <RegisterForm />
      </Suspense>
    </AuthShell>
  );
}
