import type { SpecialtyCoverage as Coverage } from '@/lib/admin-api';

/**
 * Each specialty the applicant selected, as recorded at submission: the
 * package forms given, or — distinct from anything incomplete — that the
 * package wasn't available (and why), so it's never mistaken for a completed
 * requirement. During UAT an unavailable package doesn't stop onboarding.
 */
export function SpecialtyCoverage({ coverage }: { coverage: Coverage[] }) {
  if (coverage.length === 0) return null;
  return (
    <div className="space-y-2" aria-label="Specialty forms">
      <p className="text-xs font-semibold text-slate-500">Specialty forms</p>
      <ul className="space-y-1.5">
        {coverage.map((c) => (
          <li key={c.specialty} className="text-sm">
            <span className="font-medium text-slate-800">{c.label}</span>
            {c.status === 'assigned' ? (
              <span className="text-slate-600"> — {c.forms.map((f) => f.title).join(', ')}</span>
            ) : (
              <span className="text-amber-700"> — not available{c.reasonLabel ? `: ${c.reasonLabel}` : ''} (no forms assigned)</span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
