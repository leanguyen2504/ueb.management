import { CV_SECTIONS, cvItems, cvSkills, type Cv } from '@/lib/ho-so-cv';
import { CvLine } from './CvList';

// Hồ sơ nghề nghiệp của đồng nghiệp, chỉ đọc. Chưa có mục nào thì không hiện.
export function CvCard({ data }: { data: Cv | null }) {
  if (!data) return null;
  const secs = CV_SECTIONS.map((s) => ({ ...s, items: cvItems(data.cv, s.key) })).filter((s) => s.items.length);
  const skills = cvSkills(data.cv);
  if (!secs.length && !skills.length) return null;
  return (
    <section className="card space-y-5">
      {secs.map((s) => (
        <div key={s.key}>
          <h2 className="mb-2 font-semibold">{s.title}</h2>
          <ul className="space-y-3">{s.items.map((it, i) => <li key={i} className="flex"><CvLine item={it} /></li>)}</ul>
        </div>
      ))}
      {skills.length > 0 && <div><h2 className="mb-2 font-semibold">Kỹ năng</h2><ul className="flex flex-wrap gap-2">{skills.map((k) => <li key={k} className="chip">{k}</li>)}</ul></div>}
    </section>
  );
}
