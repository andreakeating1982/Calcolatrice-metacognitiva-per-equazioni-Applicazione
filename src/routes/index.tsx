import { createFileRoute } from '@tanstack/react-router';
import { EquationClone } from '@/components/EquationClone';

export const Route = createFileRoute('/')({
  head: () => ({ meta: [
    { title: 'Calcolatrice metacognitiva per equazioni' },
    { name: 'description', content: 'Un percorso accessibile, passo dopo passo, per risolvere equazioni.' },
  ] }),
  component: EquationClone,
});

