import { useEffect, useState, type ComponentType } from 'react';
import { ChevronDown } from 'lucide-react';
import type { ChoiceMenuFallbackProps } from './ChoiceMenuFallback';

export type ChoiceOption = { value: string; label: string };
type Props = {
  id: string;
  testId: string;
  /** Nome del menù: etichetta per i lettori di schermo e, di norma, testo del pulsante. */
  title: string;
  /** Testo mostrato sul pulsante (di norma il titolo; può riportare la scelta fatta). */
  shownLabel?: string;
  options: ReadonlyArray<ChoiceOption>;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  describedBy?: string;
};

/** Menù a tendina con l'aspetto dei pulsanti dell'app. Il <select> nativo resta sempre l'elemento accessibile
 * (tastiera, lettori di schermo, tocco); nei browser che non permettono di impaginare il popup nativo
 * subentra un menù equivalente caricato su richiesta. */
export default function ChoiceMenu({ id, testId, title, shownLabel, options, value, onChange, disabled = false, describedBy }: Props) {
  const [Fallback, setFallback] = useState<ComponentType<ChoiceMenuFallbackProps> | null>(null);
  useEffect(() => {
    if (window.CSS?.supports('appearance: base-select') && window.CSS.supports('selector(::picker(select))')) return;
    let active = true;
    import('./ChoiceMenuFallback').then(({ default: Menu }) => { if (active) setFallback(() => Menu); })
      .catch(() => { /* Connessione interrotta: resta disponibile il select nativo. */ });
    return () => { active = false; };
  }, []);
  const label = shownLabel ?? title;
  if (Fallback) return <Fallback id={id} testId={testId} title={title} shownLabel={label} options={options} value={value} onChange={onChange} disabled={disabled} describedBy={describedBy} />;
  return <>
    <select id={id} data-testid={testId} className="clone-mode-select" aria-label={title} aria-describedby={describedBy}
      value={value} disabled={disabled} onChange={event => onChange(event.target.value)}>
      {options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
    </select>
    <span className="clone-action-main" aria-hidden="true"><ChevronDown size={16} aria-hidden="true" /><span>{label}</span></span>
  </>;
}
