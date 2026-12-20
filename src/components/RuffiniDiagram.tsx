import React from 'react';
import {
  renderRuffiniSvgHtml,
  ruffiniAriaLabel,
  ruffiniCaptions,
  type RuffiniStepSchema,
} from '@/lib/ruffiniSchema';

function scrollRuffiniWithKeyboard(event: React.KeyboardEvent<HTMLDivElement>) {
  const node = event.currentTarget;
  if (node.scrollWidth <= node.clientWidth + 1) return;
  if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
    event.preventDefault();
    node.scrollBy({
      left: (event.key === 'ArrowRight' ? 1 : -1) * Math.max(120, node.clientWidth * 0.8),
      behavior: 'auto',
    });
  } else if (event.key === 'Home' || event.key === 'End') {
    event.preventDefault();
    node.scrollTo({ left: event.key === 'End' ? node.scrollWidth : 0, behavior: 'auto' });
  }
}

export function RuffiniDiagram({
  schema,
  mode,
  index,
}: {
  schema: RuffiniStepSchema;
  mode: 'active' | 'completed';
  index: number;
}) {
  const svgHtml = renderRuffiniSvgHtml(schema, mode);
  if (mode === 'completed') {
    return (
      <div
        className="clone-ruffini-completed"
        data-testid="schema-ruffini-completato"
        aria-label={ruffiniAriaLabel(schema, 'completed')}
      >
        <div
          className="clone-ruffini-svg-wrap"
          dangerouslySetInnerHTML={{ __html: svgHtml }}
        />
      </div>
    );
  }
  const captions = ruffiniCaptions(schema);
  return (
    <div className="clone-ruffini-card" data-testid="schema-ruffini-box" data-ruffini-phase={schema.phase}>
      <span className="clone-ruffini-title">SCHEMA DI RUFFINI · <span className="clone-ruffini-factor">{schema.factorLabel}</span></span>
      <div
        className="clone-ruffini-scroll"
        role="region"
        tabIndex={0}
        aria-label={`Tabella di Ruffini del box ${index}. ${ruffiniAriaLabel(schema, 'active')} Se necessario scorri con le frecce della tastiera`}
        onKeyDown={scrollRuffiniWithKeyboard}
      >
        <div
          className="clone-ruffini-svg-wrap"
          dangerouslySetInnerHTML={{ __html: svgHtml }}
        />
      </div>
      <div className="clone-ruffini-captions">
        {captions.map((line, idx) => (
          <p key={idx}>{captions.length > 1 ? `${idx + 1}. ${line}` : line}</p>
        ))}
      </div>
    </div>
  );
}
