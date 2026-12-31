# Testes e matriz de regressão

Node.js 22+; Chromium/Chrome para testes de navegador. Workflow .github/workflows/pages.yml instala puppeteer-core@24. Em ambiente preparado:

```sh
node --check stage4.js
npm install --no-save --no-package-lock puppeteer-core@24
node --test tests/*.test.mjs
```

Usar node --check nos scripts efetivamente alterados. Asserção simulada não substitui Chromium nem login/sync real. Arquivos citados abaixo estão em tests/ e terminam .test.mjs.

| Escopo | Testes prioritários |
|---|---|
| Boot/cache | release-cache, browser-all-sections-boot, browser-planning-boot |
| Navegação | browser-date-hold, browser-navigation-568, browser-area-sections, browser-smart-date |
| Agenda/diário | stage2, stage6, stage10, browser-schedule, browser-journal, browser-home-journal, browser-diary-book |
| Estudos/pastas | stage3, study-real, study-folders, folder-integration, browser-study-folders, browser-folder-integration, browser-folder-context, browser-study-queue, browser-study-idle-summary |
| Cronômetro/retificação | stage7, browser-timer, study-correction, correction-integration, browser-study-correction, session-history, browser-study-idle-summary |
| Perfil/estatísticas | browser-ai-report, profile-chart, browser-profile, browser-area-sections |
| Orientador | stage4, mentor-live, mentor-longitudinal, boss-personality, browser-boss-personality, browser-backstage-images, backstage (inclui repertório diário, raros, continuidade, memória legada e datas especiais) |
| Texto acadêmico | academic-text, browser-academic-text, stage8, stage10, browser-reminder-selection, release-preflight, release-cache |
| Mural | stage8, browser-reminder-anchor, browser-reminder-images, browser-reminder-conversion-date, browser-mural-shortcuts, browser-reminder-edit-scroll |
| Organizar/menus | stage11, browser-organize, browser-compact-menus |
| Mobile/tema | mobile-adaptive, mobile-layout, browser-mobile-adaptive, browser-mobile-light, browser-light-theme |
| Dados/conta | stage5, sync-devices, auth-redirect, browser-sync-indicator |
| Sons | interaction-sounds, browser-timer |

## Casos obrigatórios conforme escopo
Dados vazios, zero e ausência; dias fechados, recarga/offline, primeiro acesso, tema claro/escuro, viewport estreita, toque e teclado; corrida/merge quando pertinente. Para retificação, testar consumidores integrados e primeira/subsequente alteração. Para boot, atraso de módulo e cache incompatível; para datas, hoje/passado/futuro e preferências exclusivas.

Não presumir sucesso pelo nome de teste. CI e Pages independentes. Para documentação apenas, validar links, estrutura, preservação de blobs históricos e diff sem código; não alegar suíte funcional executada.

Histórico global: `undo-history.test.mjs` valida criação, exclusão, anexos, conversão, reversão múltipla, falha de persistência, marcadores de auditoria e bloqueios. Ainda validar atalhos/edição nativa, aviso móvel exclusivo de exclusão efetiva (sem aviso em criação, edição, arquivamento ou conversão), arraste, todas as telas e sincronização real em Chromium/dispositivos.

- 6.22: `backstage.test.mjs` cobre o Dia do Anime, 78 mensagens, recorrência anual, preferências, histórico e preservação da narrativa anterior; teste específico de calendário sem alterações operacionais.

- 6.23: `backstage.test.mjs` verifica os 190 registros, seis atos, nomes, cues, janelas de 60 s, markup, histórico integral e isolamento acadêmico. A reprodução audiovisual real, autoplay, toque e legibilidade precisam de validação em navegador.

- 6.24: `backstage.test.mjs` cobre limites dos seis capítulos, desbloqueio progressivo, ritmo proporcional, três seletores de áudio e pacote, seis interações, retenção do histórico e isolamento. Verificação real de áudio, toque e IndexedDB no navegador ainda necessária.

- 6.25: regressão do especial cobre ausência de importação/volume, mapeamento das três faixas hospedadas, reprodução sob demanda, pausa e liberação com áudio simulado. Cabeçalhos dos três arquivos identificam M4A (ftyp M4A); extensões corrigidas sem recodificação. A decodificação e reprodução real em navegador dependem da verificação de publicação.

- 6.26: regressão do especial cobre limites das cinco passagens musicais, leitura proporcional em seis velocidades, ausência de reinício na mesma faixa, retenção em espera e pausa/liberação com áudio simulado. Reprodução e volume gradual reais exigem navegador/aparelho.

- 6.27: testes simulados da migração restrita à beta, título BLEACH exato sem distinção de caixa, opção comum sem destaque somente após novo desbloqueio, revogação da autorização provisória, histórico de outros episódios e persistência do novo progresso; validar criação pelo mural e recarga em navegador.

- browser-undo-finish cobre Ctrl+Z, clique e toque, conclusão manual e cronometrada, pausa, tempo, ciclo, desfazer e refazer em Chromium. backstage simula 120 dias, recargas, teto móvel, continuidade e Natal com o limite atingido.
