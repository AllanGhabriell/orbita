# Limitações e pendências

Registro de limitações documentadas, não afirmação de que todos os bugs antigos continuam presentes.

- Notificações e áudio dependem de permissões do navegador/SO; não é possível forçar banner sobre outro aplicativo. Novos avisos com navegador fechado exigem backend Web Push/VAPID e agendamento ainda não implementados na base documentada.
- Importação de áudio: entrada até 40 MB conforme formato suportado, recorte de 5 segundos, WAV PCM mono 11.025 Hz/16 bit, arquivo comprimido salvo até 120 KB; preservar anterior em erro.
- Armazenamento local não é backup definitivo; limite original do documento 5 MB. Remover conteúdo de snapshots protegidos ou exclusão remota exige projeto e testes autorizados.
- Avaliação determinística não comprova intenção, aprendizagem, saúde ou veracidade de motivos textuais; histórico antigo pode carecer de contexto.
- Feedback por composição de e-mail não confirma envio; ausência de infraestrutura não autoriza inventar confirmação.
- Homologação com conta real, dois dispositivos, permissões/áudio e aparelho físico depende de acesso e verificação específica.
- Retificação: versões 5.95–5.98 trataram projeção, timestamps e submit; relato anterior de valores antigos deve ser investigado na consulta exata caso reapareça. Não classificar como resolvido sem teste integrado.
- Na base 6.00, documentação anterior registrava testes isolados de calendário/cache e teste de navegador adicionado; execução integral e publicação não foram confirmadas nesta revisão documental.

- Verificação comparativa em Chromium headless (desktop e viewport móvel), base 6.35 e correção 6.36: os testes amplos `browser-all-sections-boot` (aba de compromisso), `browser-mobile-adaptive` (menu de reordenação do Início) e `mobile-layout` (identificador de cache fixado em versão antiga) falharam em ambas. As 13 verificações direcionadas de lembretes, texto acadêmico, atalhos, cache e detecção móvel passaram após a correção. Não houve alteração funcional nessas áreas externas nem validação de conta real.

Para novo problema, registrar ambiente/versão, reprodução, esperado/observado, dependências, evidência, estado e teste de encerramento. Não acumular correções resolvidas aqui; mover ao changelog.
