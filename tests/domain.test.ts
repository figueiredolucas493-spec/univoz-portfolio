import assert from 'node:assert/strict';
import { test } from 'node:test';
import { legalTransition, submittedSchema } from '../src/domain';
import { filters, percent } from '../server/analytics';
import { csvCell } from '../server/report';

test('transições protegem o atendimento e a reabertura', () => {
  for (const role of ['student','teacher'] as const) {
    assert.equal(legalTransition(role,'received','handling'),false);
    assert.equal(legalTransition(role,'done','reopened'),true);
    assert.equal(legalTransition(role,'cancelled','reopened'),false);
  }
  assert.equal(legalTransition('local_admin','received','done'),false);
  assert.equal(legalTransition('central_admin','handling','done'),true);
});

test('submissão exige assunto, descrição e categoria', () => {
  assert.equal(submittedSchema.safeParse({}).success,false);
});

test('divisão por zero distingue ausência de dados de zero', () => {
  assert.equal(percent(0,0),null);
  assert.equal(percent(0,10),0);
  assert.equal(percent(60,100),60);
  assert.equal(percent(10,40),25);
});

test('limites de período validam dia bissexto, ordem e duração', () => {
  assert.equal(filters(new URL('http://localhost/?from=2024-02-29')).from,'2024-02-29');
  for (const query of ['from=2025-02-29','from=2026-03-01&to=2026-02-28','from=2024-01-01&to=2026-01-01']) {
    assert.throws(()=>filters(new URL('http://localhost/?'+query)));
  }
});

test('CSV usa células de texto e preserva as aspas do conteúdo', () => {
  assert.equal(csvCell('=1+1'),'"\'=1+1"');
  assert.equal(csvCell('  +1'),'"\'  +1"');
  assert.equal(csvCell('Grupo "A"'),'"Grupo ""A"""');
});
