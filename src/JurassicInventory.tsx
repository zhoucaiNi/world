import { useState } from "react";

type Props = {
  owned: boolean;
  on: boolean;
  nearby: boolean;
  open: boolean;
  touch: boolean;
  onOpenChange: (open: boolean) => void;
};

function PackIcon() {
  return <svg viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="M11 11V9a5 5 0 0 1 10 0v2m-12 2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v11a2 2 0 0 1-2 2H11a2 2 0 0 1-2-2V13Zm3 7h8v6h-8v-6Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"/></svg>;
}

export default function JurassicBag({ owned, on, nearby, open, touch, onOpenChange }: Props) {
  const [helperOpen, setHelperOpen] = useState(true);
  const instruction = !owned
    ? nearby ? "Pick up the flashlight." : "Find a flashlight near the entrance."
    : on ? "The flashlight follows where you look." : "Turn on the flashlight from your bag.";
  const stopKeys = (e: React.KeyboardEvent) => {
    e.stopPropagation();
    if (e.key === "Escape" && open) onOpenChange(false);
  };
  return <>
    <aside className={`ranger-helper${helperOpen ? "" : " is-collapsed"}`} aria-label="Ranger helper" onKeyDown={stopKeys} onKeyUp={(e) => e.stopPropagation()}>
      <div className="ranger-head">
        <div><strong>Field notes</strong></div>
        <button type="button" className="ranger-collapse" aria-label={helperOpen ? "Hide ranger notes" : "Show ranger notes"} aria-expanded={helperOpen} onClick={() => setHelperOpen(!helperOpen)}>{helperOpen ? "−" : "+"}</button>
      </div>
      {helperOpen && <div className="ranger-body"><p aria-live="polite">{instruction}</p>{!open && <span className="ranger-tip">{touch ? "Tap Bag to see what you have." : "Press I to open your bag."}</span>}</div>}
    </aside>
    <section className="gear-hud" aria-label="Bag" onKeyDown={stopKeys} onKeyUp={(e) => e.stopPropagation()}>
      <button type="button" className={`gear-launcher${open ? " is-open" : ""}`} aria-label="Bag" aria-expanded={open} aria-haspopup="dialog" aria-controls={open ? "jurassic-bag" : undefined} onClick={() => onOpenChange(!open)}>
        <span className="gear-launcher-icon"><PackIcon /></span><span><strong>Bag</strong></span>{!touch && <kbd>I</kbd>}
      </button>
    </section>

  </>;
}
