# VITALLICE V2 (ambiente de validação)
Protótipo entregue pela equipe em 24/12/2026, adaptado em branch independente. O sistema clássico continua em /; a nova interface está em /processofacil/vitallice/.

## Executar
`npm ci`, `npm run dev`. Abra o endereço /processofacil/vitallice/ mostrado pelo Vite.
A senha e a sessão são do Firebase Auth existente. Informe o código de empresa.
O piloto limita o acesso a administradores da empresa e exige as regras V2 revisadas e publicadas no projeto processofacil-3f688. Não há modo local nem conta anônima.
Para servir a compilação use `npm run build` e `npm run preview`.

## Isolamento e publicação
Backup integral da V1: branch backup/processofacil-v1-2026-12-25 (5beb14ad). A V2 é publicada no mesmo GitHub Pages, em /processofacil/vitallice/, sem substituir a entrada clássica / até a validação de acesso e dados. O workflow de main também mantém o HTML compilado da V2 como fallback para Pages servido a partir da branch. A branch vitallice-v2 continua gerando somente artefato.
As coleções V2 são `vitalliceV2/{empresa}/{coleção}/{id}`, separadas das coleções existentes. Fotos: `vitalliceV2/{empresa}/images/{id}`.
As regras adicionam apenas esses caminhos e são um protótipo para revisão/teste no emulador antes de publicar. Não foram aplicadas ao Firebase remoto. Use os arquivos de regras existentes como base e confira as regras ativas antes de aplicar.
Cada registro contém envelope id/upd/payload/updatedBy/updatedAt. As transações evitam sobrescrever versões concorrentes. Os selos novos usam ID determinístico.
O conteúdo original, dados e fotos do cliente não são publicados no código. O backup privado precisa ser carregado na tela Configurações > Importar backup JSON. A importação é aditiva e mantém registros existentes. O backup inclui as 19 fichas recebidas (inclusive aliases duplicados), em desenvolvimento, e fotos enviadas ao Storage. Cadastros de pessoal/presença e produção não foram incluídos.
A interface, fluxos e cálculos originais são mantidos nesta primeira etapa. Ainda não há integração/migração automática com o esquema clássico, aprovação de ficha histórica, congelamento de OP, leitor conectado testado nem permissões individuais para operadores. A validação funcional dos módulos e regras em emulador é necessária antes de uso real.
