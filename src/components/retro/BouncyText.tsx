const LIFT = [0, -2, 1, -1, 2, -1.5, 0.5];
const TILT = [-3, 2, -1, 3, -2, 1, -2.5];

/** Hand-lettered title-card bounce: each letter sits slightly off the baseline. */
export function BouncyText({ text, className }: { text: string; className?: string }) {
  let n = 0;
  return (
    <span className={className}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {text.split(" ").map((word, w) => (
          <span key={w}>
            {w > 0 && " "}
            <span className="inline-block whitespace-nowrap">
              {Array.from(word).map((ch, i) => {
                const k = n++;
                return (
                  <span
                    key={i}
                    className="inline-block"
                    style={{
                      transform: `translateY(${LIFT[k % LIFT.length]}px) rotate(${TILT[k % TILT.length]}deg)`,
                    }}
                  >
                    {ch}
                  </span>
                );
              })}
            </span>
          </span>
        ))}
      </span>
    </span>
  );
}
