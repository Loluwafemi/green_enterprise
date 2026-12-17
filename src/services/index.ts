import type { AdminApi } from './contracts';
import { mockApi } from './mock';

// TODO(stage-8): Replace mock with live adapter in services/live and honour VITE_USE_MOCKS=false
export const api: AdminApi = mockApi;
