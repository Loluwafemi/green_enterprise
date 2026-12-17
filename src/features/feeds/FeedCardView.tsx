import type { ReactNode } from 'react';
import { Pin } from 'lucide-react';
import type { FeedCard } from '@/domain/schemas';
import { audienceLabel, CATEGORY_LABEL } from '@/domain/feeds';
import { Badge, statusTone, type Tone } from '@/components/ui/Badge';

const CAT_TONE: Record<FeedCard['category'], Tone> = { marketing: 'info', tips: 'ok', sponsored: 'warn', general: 'neutral' };
export const when = (d: string) => new Date(d).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

type View = Pick<FeedCard, 'category' | 'title' | 'body' | 'audience' | 'status' | 'pinned' | 'scheduledAt' | 'mediaUrl'> & { ad?: FeedCard['ad'] };

/** Shared by the card grid and the composer's live preview. */
export function FeedCardView({ card, menu }: { card: View; menu?: ReactNode }) {
  return (
    <article className="relative flex h-full flex-col gap-4 rounded-xl bg-surface-lowest p-6 shadow-soft">
      {card.pinned && <span className="absolute -top-3 left-6 inline-flex items-center gap-1 rounded-full bg-gradient-to-br from-primary to-primary-container px-3 py-1 text-xs font-normal text-white"><Pin size={12} aria-hidden />Pinned</span>}
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-wrap gap-2"><Badge tone={CAT_TONE[card.category]}>{CATEGORY_LABEL[card.category]}</Badge><Badge tone={statusTone(card.status)}>{card.status}</Badge></div>
        {menu}
      </div>
      {card.mediaUrl && <img src={card.mediaUrl} alt="" className="h-36 w-full rounded-xl object-cover" />}
      <div className="min-w-0 flex-1">
        <h3 className="break-words text-xl">{card.title || 'Untitled broadcast'}</h3>
        <p className="mt-2 line-clamp-4 break-words text-sm text-on-variant">{card.body || 'Your message appears here.'}</p>
      </div>
      {card.ad && <p className="text-xs font-normal text-tertiary-variant">Sponsored by {card.ad.advertiser}</p>}
      <p className="text-xs text-on-variant"><span className="font-normal text-on-surface">{audienceLabel(card.audience)}</span>{card.scheduledAt ? ` · ${when(card.scheduledAt)}` : ''}</p>
    </article>
  );
}
