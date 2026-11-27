import type { Metadata } from 'next';
import { SimpleFrame } from '@/components/SimpleFrame';
import { WelcomeView } from '@/components/WelcomeView';

export const metadata: Metadata = { title: 'Welcome · Our Date Nights' };

export default function WelcomePage() {
  return (
    <SimpleFrame back={false}>
      <WelcomeView />
    </SimpleFrame>
  );
}
