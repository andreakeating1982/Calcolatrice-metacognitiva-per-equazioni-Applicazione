import * as Select from '@radix-ui/react-select';
import { ChevronDown } from 'lucide-react';

export type ChoiceMenuFallbackProps = {
  id: string;
  testId: string;
  title: string;
  shownLabel: string;
  options: ReadonlyArray<{ value: string; label: string }>;
  value: string;
  onChange: (value: string) => void;
  disabled: boolean;
  describedBy?: string;
};

// Solo nei browser che non permettono di impaginare il popup nativo.
// Radix gestisce focus, frecce, lettori di schermo, tocco e chiusura esterna.
// Un valore vuoto (voce «seleziona») è rappresentato da «none»: Radix non accetta stringhe vuote.
export default function ChoiceMenuFallback({ id, testId, title, shownLabel, options, value, onChange, disabled, describedBy }: ChoiceMenuFallbackProps) {
  return (
    <Select.Root value={value || 'none'} disabled={disabled} onValueChange={key => onChange(key === 'none' ? '' : key)}>
      <Select.Trigger className="clone-action-main" id={id} data-testid={testId} aria-label={title} aria-describedby={describedBy}>
        <ChevronDown size={16} aria-hidden="true" /><span>{shownLabel}</span>
      </Select.Trigger>
      <Select.Portal>
        <Select.Content className="clone-mode-menu" aria-label={title} position="popper" side="bottom" align="center" sideOffset={2} collisionPadding={6} sticky="always">
          <Select.Viewport>
            {options.map(option => (
              <Select.Item key={option.value} value={option.value || 'none'} className="clone-mode-option">
                <Select.ItemText>{option.label}</Select.ItemText>
              </Select.Item>
            ))}
          </Select.Viewport>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  );
}
