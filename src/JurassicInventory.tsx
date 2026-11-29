import { useState } from "react";

type Props = {
  owned: boolean;
  on: boolean;
  nearby: boolean;
  open: boolean;
  touch: boolean;
  onOpenChange: (open: boolean) => void;
  onToggle: () => void;
  onPickup: () => void;
};

function FlashlightIcon() {
  return <svg viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="m6 11 8 2 9-2v10l-9-2-8 2V11Z" fill="currentColor" opacity=".26"/><path d="m6 11 8 2 9-2v10l-9-2-8 2V11Zm8 2v6m9-6h3v6h-3M8 14v4" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round"/></svg>;
}

function PackIcon() {
  return <svg viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="M11 11V9a5 5 0 0 1 10 0v2m-12 2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v11a2 2 0 0 1-2 2H11a2 2 0 0 1-2-2V13Zm3 7h8v6h-8v-6Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"/></svg>;
}

export default function JurassicInventory({ owned, on, nearby, open, touch, onOpenChange, onToggle, onPickup }: Props) {
  const [helperOpen, setHelperOpen] = useState(true);
  const instruction = !owned
    ? nearby ? "Pick up the flashlight." : "Look around for things to collect."
    : on ? "The flashlight follows where you look." : "Turn on the flashlight from your inventory.";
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
      {helperOpen && <div className="ranger-body"><p aria-live="polite">{instruction}</p><span className="ranger-tip">{touch ? "Tap Inventory to see what you have." : "Press I to open your inventory."}</span></div>}
    </aside>
    <section className="gear-hud" aria-label="Inventory" onKeyDown={stopKeys} onKeyUp={(e) => e.stopPropagation()}>
      {open && <div className="gear-panel" id="jurassic-inventory">
        <div className="gear-panel-heading"><h2>Inventory</h2><span className="gear-count">{owned ? "1 item" : "Empty"}</span></div>
        {owned ? <>
          <div className="gear-item">
            <span className="gear-item-icon"><FlashlightIcon /></span>
            <div className="gear-item-copy"><strong>Flashlight</strong><span>{on ? "On" : "Off"}</span></div>
          </div>
          <button type="button" className="gear-action" aria-pressed={on} onClick={onToggle}>Turn {on ? "off" : "on"}{!touch && <kbd>L</kbd>}</button>
        </> : <p className="gear-empty-tip">Nothing here yet. Pick up items as you explore.</p>}
      </div>}
      <button type="button" className={`gear-launcher${open ? " is-open" : ""}`} aria-label="Inventory" aria-expanded={open} aria-controls="jurassic-inventory" onClick={() => onOpenChange(!open)}>
        <span className="gear-launcher-icon"><PackIcon /></span><span><strong>Inventory</strong></span><span className="gear-launcher-count">{owned ? "1" : "0"}</span>{!touch && <kbd>I</kbd>}
      </button>
    </section>
    {nearby && !owned && <button type="button" className="flashlight-pickup" onClick={onPickup}><span className="pickup-icon"><FlashlightIcon /></span><span><strong>Pick up flashlight</strong></span>{!touch && <kbd>P</kbd>}</button>}
  </>;
}
