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

## Entrega 2 — revisão operacional (01/01/2027)
- Revisões aprovadas em documentos separados, operações recebem ID estável, OP nova em rascunho, liberação transacional com a última revisão aprovada. Fichas antigas não são aprovadas automaticamente. OPs antigas e snapshots existentes permanecem intactos. Cancelamento exige motivo e bloqueia ordens com produção ou consumo; peças acabadas podem ser confirmadas separadamente em OPs com selos de costura. Impressão compactada sem cortar conteúdo (sequências longas podem exigir mais de uma página).
- Cronômetro persistente no Firebase: início, pausa, retomada, ciclo, entrada manual, exclusão justificada e aplicação explícita na ficha. O relógio em execução continua contando mesmo com a aba fechada, até pausa; a ficha não se altera até a aplicação. A revisão anterior continua disponível.
- Estorno transacional de apontamentos, com motivo, autor e possibilidade de nova leitura do selo. Mantém histórico de estornos. Correção da confirmação final de peças ainda requer fluxo específico.
- Capacidade por máquina: carga remanescente de OPs liberadas, quantidade de máquinas cadastrada, jornada e eficiência, horizonte em dias, gargalos, informação de tempos faltantes. Reutiliza o relatório de mão de obra. Não é um escalonador por turno, disponibilidade individual ou habilidade. Layout físico independente para o produto ou célula.
- Estoque: saídas com OP e lote, custo unitário registrado, proteção transacional de saldo para novos movimentos; saldo inicial derivado do histórico sincronizado, divergências bloqueadas. Necessidades e reserva projetada por material, sem bloqueio de reserva física. Correções por contrapartida, sem apagar movimento; não há gestão de saldo por lote nem fechamento de custo real.
- Qualidade: inspeções com peças examinadas, defeitos, retrabalho e ação por OP. Não altera automaticamente o prêmio. A fórmula do prêmio e denominadores continuam sujeitos a validação da empresa.
- Importação Excel da matriz VITALLICE conhecida (17 produtos, 323 operações com tempos padrão válidos; 9 linhas com referência/operação mas sem tempo/sequência válida ignoradas). Prévia, confirmação e modo padrão sem sobrescrever. XLSX usa ExcelJS já adotado no sistema. Backup JSON baixável, metadados e histórico; não copia binários de imagens/modelos. Importação de movimentos novos para materiais já existentes fica bloqueada para evitar saldo divergente.
- Auditoria de novas operações administrativas, incluindo aprovação, liberação, criação, estoque e estorno. A proteção contra edição de revisão/auditoria existe no adaptador cliente, não é imutabilidade garantida pelas regras do Firestore. O acesso permanece restrito a administradores da empresa; permissões por papel exigem migrar o payload JSON textual para campos validáveis por regras e testes de emulador.
- Realidade aumentada V2: pré-visualização local, conversão GLB/OBJ/FBX/STL usando módulo existente e vínculo por produto. Regras próprias para modelos incluídas nos arquivos de Storage, **não publicadas no Firebase**. Para envio persistente, publique as regras após revisão e teste. CORS e dispositivo também precisam ser validados na implantação.
- Sem alteração de registros reais, sem exclusão de dados da V1, sem mudança de fórmula de prêmio. Testes automatizados de lógica e build local; renderização simulada das 19 rotas, não substitui teste de ponta a ponta autenticado no Firebase.

### Pendências para concluir o checklist integral
Testes autenticados e concorrentes com Firebase (inclusive regras), permissões por módulo, garantia de histórico imutável no servidor, reserva física e custo real por OP, disponibilidade/qualificações no balanceamento, regras de prêmio e qualidade interligadas, correção da confirmação de acabamento, backup de anexos e migração assistida de registros legados, teste de AR após publicar Storage.
