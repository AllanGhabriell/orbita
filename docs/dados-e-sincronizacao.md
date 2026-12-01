# Dados, sincronização e segurança

- state.planner, studies, evolution, timing e reminders compõem documento local; C.save() persiste e aciona sync; IndexedDB espelho/recuperação, não substitui backup. Supabase: orbita_documents.content JSONB, RPC orbita_commit, revisão e RLS. Documento original limitado a 5 MB.
- Merge por identidade, ocorrência e base confirmada por conta; sem base conhecida, ausência não implica exclusão. Conflitos explícitos legíveis, nuvem escolha inicial, seleção coletiva sem perda de detalhes. Preferências visuais, data consultada e reminderUi são locais quando previstas; conteúdo compartilhado comparado separadamente.
- Preservar snapshots definitivos, IDs, registros e vínculos. planner.registryArchive é arquivo de consulta; erasedEntries guarda evidência mínima sem título. Não redigir snapshots já protegidos sem projeto de migração. Retificação por evolution.events, merge por identidade e projeção atual; notas históricas intactas.
- Pastas e ciclos: merge preserva progresso concorrente e mantém ciclo solto se pasta removida. Diário merge por data; histórico narrativo local não sincronizado; quoteLedger/eventos/recompensas reais usam chaves estáveis.
- Não gravar segredos, dados pessoais, tokens ou informações privadas no Git. Cliente público não é fronteira de segurança; segredo real exige backend privado autorizado. Não mudar banco, permissões, RLS ou SQL sem necessidade e autorização.
- Backup/exportação antes de operações de risco; limpeza local não equivale a exclusão de nuvem. Não declarar sync real validado por testes simulados.
- Instalação: [CONFIGURAR_SUPABASE](../CONFIGURAR_SUPABASE.md). Testes: sync-devices, auth-redirect, folder-integration, correction-integration, browser-sync-indicator.
