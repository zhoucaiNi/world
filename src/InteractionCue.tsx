/** A compact input cue shared by contextual world interactions. */
export default function InteractionCue({ control, action }: { control: string; action: string }) {
  return <><kbd className="interaction-key">{control}</kbd><span>{action}</span></>;
}
