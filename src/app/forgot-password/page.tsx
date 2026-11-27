import type { Metadata } from 'next';
import { AuthShell } from '@/components/auth/AuthShell';
import { ForgotPasswordForm } from '@/components/auth/forms';

export const metadata: Metadata = { title: 'Reset your password · Our Date Nights' };

export default function ForgotPasswordPage() {
  return (
    <AuthShell title="Reset your password" intro={<p>We’ll email you a link to choose a new one.</p>}>
      <ForgotPasswordForm />
    </AuthShell>
  );
}
