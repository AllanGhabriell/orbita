# AGENTS — instruções permanentes do Órbita

Leia antes de editar. A autorização explícita do proprietário delimita a intervenção; discutir, analisar ou simular não autoriza alteração ou publicação.

## Entrada obrigatória
- [Índice de manutenção](docs/indice.md): escolha documentos e testes pertinentes.
- [Princípios](docs/principios.md), [preferências do proprietário](docs/preferencias-do-proprietario.md) e [manutenção](docs/manutencao.md).
- [Contratos transversais](docs/regras-de-negocio.md), [arquitetura](docs/arquitetura.md) e documentação da funcionalidade afetada. Para interface, leia [design](docs/design.md). Para avaliação, leia [Orientador](docs/orientador.md).

## Restrições essenciais
- **Início protegido:** não adicionar, retirar, reorganizar ou modificar layout, atalhos, componentes ou comportamento sem autorização explícita. Início é execução/consulta, não configuração. É a referência visual.
- Finalidade acadêmica e constância sustentável; disponibilidade é tempo livre, não obrigação. Não confundir previsão, dado ausente, zero e execução real.
- Preserve IDs, dados, vínculos, avaliações definitivas, snapshots, acessibilidade, sincronização e funcionalidades fora do escopo. Retificação é evento separado, não reescrita do original.
- Não expor pesos, fórmulas, critérios, tolerâncias ou seleção de intervenções do Orientador na interface. Citações verificáveis, sem atribuição inventada. Não gravar segredos ou dados pessoais neste repositório público.
- Entrega autorizada na main, sem sobrescrever alterações concorrentes; publicação e CI são verificações distintas. Nunca inventar testes, deploy, dados ou requisitos.

## Autoridade e manutenção da documentação
Decisões explícitas do proprietário delimitam o pedido. AGENTS estabelece governança; princípios e contratos vigentes definem intenção; documentos por função detalham comportamento; código/testes evidenciam a implementação. Divergências exigem investigação, não adoção automática do código ou de texto antigo. Histórico não é especificação ativa.
Atualize a fonte temática quando uma regra mudar; substitua a regra superada, registre mudança em CHANGELOG e referencie em vez de copiar. Não criar nova seção por versão em documentos vigentes. Preserve evidências antigas no histórico. Consulte [índice](docs/indice.md) e [histórico](docs/historico/README.md).

## Antes de finalizar
Analisar dependências, implementar apenas escopo aprovado, testar funcionalmente e regressões pertinentes, corrigir e retestar, atualizar documentação, release/cache quando aplicável, integrar à main e verificar publicação quando possível. Informar testes realmente executados, pendências e decisões assumidas. Alterações exclusivamente documentais não exigem mudar a versão executável; validar links, conteúdo e diff.
