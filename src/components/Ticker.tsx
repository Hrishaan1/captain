interface TickerProps {
  items: string[];
}

/** The fixed lower-third ticker. Items scroll continuously and repeat seamlessly. */
export function Ticker({ items }: TickerProps) {
  const safeItems = items.length > 0 ? items : ['CAPTAIN DRAFT CENTRAL'];
  const duration = Math.max(30, Math.min(95, safeItems.length * 4.4));

  return (
    <aside className="ticker" aria-label="Live draft ticker">
      <div className="ticker__bug">
        <span className="ticker__pulse" aria-hidden="true" />
        LIVE
      </div>
      <div className="ticker__viewport">
        <div className="ticker__track" style={{ animationDuration: `${duration}s` }}>
          {[0, 1].map((copy) => (
            <div
              className="ticker__group"
              key={copy}
              aria-hidden={copy === 1 ? 'true' : undefined}
            >
              {safeItems.map((item, index) => (
                <span className="ticker__item" key={`${copy}-${index}`}>
                  <span className="ticker__diamond" aria-hidden="true">
                    ◆
                  </span>
                  {item}
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>
    </aside>
  );
}
