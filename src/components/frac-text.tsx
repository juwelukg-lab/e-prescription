import { Fragment } from "react";

/**
 * Renders text with every simple fraction ("১/৪", "1/2") drawn stacked: numerator over a
 * line over denominator. Dates and other multi-slash runs ("12/05/2026") are left as written.
 * The stored text is unchanged ("১/৪"), so search, editing and history stay plain text.
 */
export function FracText({ text }: { text: string }) {
  const parts = text.split(/([0-9০-৯/]+)/);
  return (
    <>
      {parts.map((p, i) => {
        const m = p.match(/^([0-9০-৯]+)\/([0-9০-৯]+)$/);
        if (!m) return <Fragment key={i}>{p}</Fragment>;
        return (
          <span key={i} className="frac" role="math" aria-label={`${m[1]}/${m[2]}`}>
            <span className="frac-n">{m[1]}</span>
            <span className="frac-d">{m[2]}</span>
          </span>
        );
      })}
    </>
  );
}
