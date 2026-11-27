import type { Metadata } from 'next';
import { AccountView } from '@/components/AccountView';
import { SimpleFrame } from '@/components/SimpleFrame';

export const metadata: Metadata = { title: 'Your account · Our Date Nights' };

export default function AccountPage() {
  return (
    <SimpleFrame>
      <AccountView />
    </SimpleFrame>
  );
}
