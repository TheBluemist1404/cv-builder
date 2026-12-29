import { createFileRoute } from '@tanstack/react-router';
import StudioPage from '@/studio/StudioPage';

export const Route = createFileRoute('/studio')({ component: StudioPage });
