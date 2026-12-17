import { Card } from './Card';

export function StatTile({ label, value, note }: { label: string; value: string | number; note?: string }) {
  return (
    <Card>
      <p className="text-sm text-on-variant">{label}</p>
      <p className="mt-2 break-words font-display text-4xl font-light">{value}</p>
      {note && <p className="mt-2 text-sm text-on-variant">{note}</p>}
    </Card>
  );
}
