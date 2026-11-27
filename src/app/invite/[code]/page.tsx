import type { Metadata } from 'next';
import { Suspense } from 'react';
import { SimpleFrame } from '@/components/SimpleFrame';
import { InviteView } from '@/components/InviteView';

export const metadata: Metadata = { title: 'You’re invited · Our Date Nights' };

export default function InvitePage() {
  return (
    <SimpleFrame back={false}>
      <Suspense fallback={<p className="simple-loading">Opening your invite…</p>}>
        <InviteView />
      </Suspense>
    </SimpleFrame>
  );
}
