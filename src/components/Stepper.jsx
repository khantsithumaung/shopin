const STEPS = ["Cart", "Checkout", "Confirmation"];

export default function Stepper({ current }) {
  return (
    <ol className="stepper" aria-label="Checkout progress">
      {STEPS.map((label, i) => {
        const n = i + 1;
        const state = n < current ? "done" : n === current ? "on" : "todo";
        return (
          <li key={label} className={`st st-${state}`} aria-current={state === "on" ? "step" : undefined}>
            <span className="st-dot">{state === "done" ? "✓" : n}</span>
            {label}
          </li>
        );
      })}
    </ol>
  );
}
