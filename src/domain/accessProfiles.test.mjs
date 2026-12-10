import test from 'node:test'
import assert from 'node:assert/strict'
import {normalizeProfiles,validCompanyCode,validMemberUid} from './accessProfiles.ts'
test('perfis e identificadores são validados',()=>{assert.deepEqual(normalizeProfiles(['admin','admin','invalido','consulta']),['admin','consulta']);assert.equal(validCompanyCode('cliente-1'),true);assert.equal(validCompanyCode('../principal'),false);assert.equal(validMemberUid('a/b'),false);assert.equal(validMemberUid('uid-1'),true)})
