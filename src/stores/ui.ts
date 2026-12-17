import { create } from 'zustand';

interface UiState {
  collapsed: boolean; drawerOpen: boolean; metricsView: 'cards' | 'graphs';
  toggleCollapsed(): void; setDrawer(open: boolean): void; setMetricsView(v: 'cards' | 'graphs'): void;
}
export const useUi = create<UiState>((set) => ({
  collapsed: false, drawerOpen: false, metricsView: 'cards',
  toggleCollapsed: () => set((s) => ({ collapsed: !s.collapsed })),
  setDrawer: (drawerOpen) => set({ drawerOpen }),
  setMetricsView: (metricsView) => set({ metricsView }),
}));
