import { cvLines, safeUrl, str, type CvItem } from '@/lib/ho-so-cv';

export function CvLine({ item }: { item: CvItem }) {
  const l = cvLines(item), url = safeUrl(item.url);
  return (
    <div className="min-w-0 flex-1 text-sm">
      <div className="break-words font-medium">{url ? <a href={url} target="_blank" rel="noopener noreferrer" className="link">{l.name} ↗</a> : l.name}</div>
      {l.sub && <div className="break-words">{l.sub}</div>}
      {l.time && <div className="text-xs muted">{l.time}</div>}
      {str(item.description) && <p className="mt-1 whitespace-pre-line break-words">{str(item.description)}</p>}
    </div>
  );
}
