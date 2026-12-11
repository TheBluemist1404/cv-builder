import { createFileRoute } from '@tanstack/react-router';

import SharePreviewPage from '@/cv/share/SharePreviewPage';

export const Route = createFileRoute('/share/$token')({
  component: SharedCvRoute,
});

function SharedCvRoute() {
  const { token } = Route.useParams();
  return <SharePreviewPage token={token} isAuthenticated />;
}
