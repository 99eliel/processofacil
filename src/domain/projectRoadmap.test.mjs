import test from 'node:test'
import assert from 'node:assert/strict'
import { PROJECT_ROADMAP } from './projectRoadmap.ts'

test('Ficha Técnica precede POP; Funcionários e Carga também estão ativos', () => {
  assert.deepEqual(PROJECT_ROADMAP.slice(0, 2).map(stage => stage.id), ['ficha-tecnica', 'pop'])
  assert.deepEqual(PROJECT_ROADMAP.filter(stage => stage.status === 'atual').map(stage => stage.id), ['ficha-tecnica', 'pop', 'ordens-producao', 'funcionarios', 'carga', 'realidade-aumentada'])
  assert.equal(PROJECT_ROADMAP.find(stage => stage.id === 'funcionarios')?.title, 'Máquinas e Funcionários')
  assert.equal(PROJECT_ROADMAP.find(stage => stage.id === 'oficinas')?.status, 'proxima')
  assert.equal(PROJECT_ROADMAP.length, 11)
  assert.equal(new Set(PROJECT_ROADMAP.map(stage => stage.id)).size, PROJECT_ROADMAP.length)
})
