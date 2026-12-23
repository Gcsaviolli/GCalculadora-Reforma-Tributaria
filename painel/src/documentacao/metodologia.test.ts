import { expect, it } from 'vitest';
import { metodologia } from './metodologia';

it('docs/METODOLOGIA.md mostra as contas que o motor faz', async () => {
  const texto = metodologia();
  expect(texto).not.toMatch(/undefined|NaN/);
  await expect(texto).toMatchFileSnapshot('../../../docs/METODOLOGIA.md');
});
