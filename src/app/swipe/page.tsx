import type { Metadata } from 'next';
import { SwipeView } from '@/components/SwipeView';

export const metadata: Metadata = { title: 'Both say yes · Our Date Nights' };

export default function SwipePage() {
  return <SwipeView />;
}
