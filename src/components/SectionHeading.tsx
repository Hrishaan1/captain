interface SectionHeadingProps {
  number: string;
  eyebrow: string;
  title: string;
  id?: string;
}

export function SectionHeading({ number, eyebrow, title, id }: SectionHeadingProps) {
  return (
    <div className="section-head">
      <span className="section-head__num" aria-hidden="true">
        {number}
      </span>
      <div className="section-head__text">
        <span className="eyebrow">{eyebrow}</span>
        <h2 id={id}>{title}</h2>
      </div>
      <span className="section-head__rule" aria-hidden="true" />
    </div>
  );
}
