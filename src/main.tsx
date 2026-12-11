import { useState } from 'react';
import { createPortal } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { createRouter, RouterProvider } from '@tanstack/react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import './index.css';
import { routeTree } from './routeTree.gen';

const router = createRouter({ routeTree });

function AppToastContainer() {
  if (typeof document === 'undefined') return null;
  return createPortal(<ToastContainer position="bottom-right" />, document.body);
}

function App() {
  const [client] = useState(() => new QueryClient());
  return (
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
      <AppToastContainer />
    </QueryClientProvider>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
