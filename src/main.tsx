import React from 'react';
import ReactDOM from 'react-dom/client';
import { RouterProvider } from 'react-router-dom';
import { MutationCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { FeedbackHost } from './components/feedback/FeedbackHost';
import { toast } from './stores/feedback';
import { router } from './app/router';
import './index.css';

const queryClient = new QueryClient({
  mutationCache: new MutationCache({ onError: (e) => toast.error(e instanceof Error ? e.message : 'Something went wrong. Please try again.') }),
  defaultOptions: { queries: { staleTime: 30_000, retry: 1 } } });

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}><RouterProvider router={router} /><FeedbackHost /></QueryClientProvider>
  </React.StrictMode>,
);
