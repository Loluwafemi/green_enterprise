import clsx from 'clsx';
import { BarChart3, LayoutGrid } from 'lucide-react';
import { useUi } from '@/stores/ui';

/** One shared choice, so Overview, Feed metrics and Commercial stay in the same view. */
export function ViewToggle() {
  const { metricsView, setMetricsView } = useUi();
  return (
    <div role="group" aria-label="Metrics view" className="inline-flex rounded-full bg-surface-low p-1 shadow-inset">
      {([['cards', 'Cards', LayoutGrid], ['graphs', 'Graphs', BarChart3]] as const).map(([v, label, Icon]) => (
        <button key={v} aria-pressed={metricsView === v} onClick={() => setMetricsView(v)}
          className={clsx('inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-normal transition', metricsView === v ? 'bg-gradient-to-br from-primary to-primary-container text-white' : 'text-on-surface')}>
          <Icon size={16} aria-hidden />{label}
        </button>))}
    </div>
  );
}
