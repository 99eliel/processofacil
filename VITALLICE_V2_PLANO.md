# Processo Fácil V2 — plano aprovado (01/01/2027)

Escopo: todos os 39 itens do checklist foram autorizados para desenvolvimento. A autorização não define os critérios de negócio que ainda dependem da empresa. A V1 permanece preservada; nenhuma migração destrutiva ou alteração em dados reais foi feita.

## Entrega 1 — consistência da base
- Nova OP: numeração automática por empresa, transação com contador `cfg/sequencia-op`, geração de todos os itens do pedido em uma transação, cópia da ficha vigente diretamente da leitura do servidor. OP antiga sem snapshot continua com indicação explícita de tempo histórico indisponível.
- Quantidade inteira positiva; número, produto e quantidade de OP existente protegidos contra edição; remoção de registros vinculados protegida. A regra completa de revisão aprovada, liberação de rascunho, cancelamento e estorno ainda precisa de fluxo próprio.
- Apontamento por OP serializado na transação do registro; proteção contra mistura de selos/manual e excesso manual; selos devem ter sido emitidos e corresponder a operações elegíveis. Registros legados misturados exigem conciliação. Conclusão exige saldo final atendido; selos somente de costura não representam conclusão de peça se houver outras operações, devendo ser definido o apontamento final independente.
- Cronometragem: leituras decimais, cálculo em tempo real, amostras descartadas visíveis, tolerância de acréscimo independente do descarte, limites inclusivos, limite de descarte zero não exclui leituras. Não recalcula tempos importados. Metadados do último cálculo aplicado são mantidos na ficha.
- PCP: carga restante por operação, sem previsão fictícia quando não há capacidade ou os tempos estão incompletos. Relatório por operadora usa capacidade efetiva da jornada. Balanceamento mantém o restante da lógica anterior, ainda sujeito a padronização.
- Cadastro da ficha: referência não duplicada, sequência única e tempo não negativo; duplicação sem token de atualização.
- Importação direta Excel desabilitada provisoriamente (funções ausentes no protótipo); JSON segue disponível. Preferências locais isoladas por empresa.
- Testes unitários V2 em `src/domain/vitallice-industrial.test.mjs`; teste de renderização simulada de 13 rotas e build local. Falta validar concorrência com Firebase real e regras em produção.

## Próximas entregas — não concluídas
1. Ficha aprovada e revisões imutáveis, identidade operacional estável, POP e cronômetro persistente, ciclos com autor e motivo de descarte.
2. OP em rascunho/liberação, impressão e leitura, confirmação de finalização e estorno transacional; migração assistida de OPs antigas e conciliação de apontamentos.
3. Capacidade por máquina e colaboradora, habilidades, disponibilidade, gargalos e balanceamento coerente; layout físico por célula e por produto.
4. Materiais, estoque/reserva/consumo e qualidade, custo real, apuração de prêmio validada pela VITALLICE (não alterar fórmula de prêmio sem confirmação).
5. Papéis por empresa com regras Firebase testadas, auditoria, importação Excel validada, backup completo e restauração, interface/identidade visual e realidade aumentada.

## Regras a validar com a fábrica
Aprovação de ficha e de tempos, mínimo de ciclos e ritmo, jornada líquida e eficiência, etapa final de peça e apontamento de acabamento independente de selos de costura, critérios de estoque e prêmio. Preservar configurações atuais até confirmação.
