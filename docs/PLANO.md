# Xeque-Mate: plano 2

## Contexto

O plano 1 ([PLANO-1.md](PLANO-1.md)) fez o projeto voltar a rodar e fechou as falhas mais graves:
- banco recriável do zero;
- dependências em dia dentro dos majors;
- pontos à prova de repetição;
- convite, conta e páginas protegidas;
- conquistas;
- desempate suíço;
- lint zerado.

Ele consertou o que existia sem redesenhar nada, de propósito. Por isso muita coisa funciona, mas parece frágil.

O plano 2 é para **dois devs** trabalhando em paralelo. Primeiro vem uma base comum curta, que fixa os padrões que os dois vão seguir. Depois, cada um refaz uma área já nesse padrão. O design visual fica por último.

Este arquivo guarda o roteiro, o diagnóstico e as decisões. **As tarefas ficam nas issues do GitHub**, e o andamento no [Project](https://github.com/users/IgorCifer/projects/1), nas colunas *Backlog / Ready / In progress / Done*. Aqui só entram os links das issues, sem checkbox, para os dois não editarem as mesmas linhas.

As regras de trabalho e o fluxo de git estão no [CLAUDE.md](../CLAUDE.md).

---

## Decisões

**Tomadas**

- Tela responsiva, pensada primeiro para o celular: barra de navegação embaixo no celular e navegação lateral no desktop (28/09/2026).
- Torneios presenciais: o organizador cria, pareia e lança os resultados, e os jogadores acompanham. Além do suíço, entram outros formatos, como todos contra todos e eliminatória (28/09/2026).
- Os majors (Prisma 7, ESLint 10, lucide 1.x) sobem na base comum. O Prisma 7 vem depois dos testes de integração, e o lucide 1.x vai junto da troca do `react-icons`. A exceção é o react-chess-puzzle 2.x, que sobe na área dos desafios: atualizá-lo é reescrever os desafios, e fazer isso na base seria refazer a área duas vezes (28/09/2026).
- Tarefas em Issues e num Project do GitHub, com uma label por área. Uma issue sai de Backlog para Ready quando as dependências dela estão prontas (28/09/2026).
- A base comum é dividida entre os dois: a trilha A (dados e infra) fica com o Igor (@IgorCifer) e a trilha B (interface) com o Iago (@IagoFsv). A #8, de arquitetura, é dos dois (28/09/2026).
- Um PR por tarefa. O próprio autor faz o merge por **squash**, com o título do PR no padrão Conventional Commits, e o PR só entra com o CI passando. O repositório só aceita squash, usa o título do PR como título do commit e apaga a branch depois do merge (28/09/2026).
- Arquitetura (#8), registrada em [ARQUITETURA.md](ARQUITETURA.md) (29/09/2026). Revisada pelo Iago e mergeada no PR #22, sem alterações (01/10/2026).
  - **Dados:** leitura por uma Data Access Layer (DAL). A DAL tem funções públicas (`dal.ts`: recebem o `actor`, checam a permissão, devolvem DTOs) e internas (`internal.ts`: sem `actor`, aceitam um `tx` opcional e só são chamadas por outra DAL). Mutações por Server Actions finas. Rotas de API ficam só para o better-auth. É a abordagem que o guia de segurança de dados do Next 16 recomenda para projetos novos, e ela deixa a DAL testável sem simular requisições.
  - **Pastas:** código por área em `features/<area>/`, com as rotas de `app/` finas.
  - **Formulários:** `useActionState` com zod validando na action.
- Pontos e conquistas (`features/pontos`, `features/conquistas`) têm dono: o Igor, trilha A. As outras áreas chamam as funções internas deles e pedem mudanças por issue (29/09/2026).
- A #11 fica só com os helpers de DAL e Server Actions. O fluxo de exemplo virou uma issue própria, o **fluxo de referência**, que vem depois da #11, da #15 e da #16. Assim ele mostra a pilha inteira, com primitivos e toast, e é o arquivo que os dois copiam na Etapa 2 (29/09/2026).
- A classificação do torneio passa a ser **derivada das partidas**, sem os contadores em `Participante`. É o mesmo raciocínio que tirou o `User.wins`: os contadores precisam ser acertados em todo caminho que mexe em partidas, e o `rankTournament` já calcula tudo a partir delas. Saem o `deltaFromResultado` e o crédito do bye na criação da rodada, e o pareamento suíço usa a classificação derivada (29/09/2026).
- A exclusão de conta **anonimiza em vez de apagar** (29/09/2026):
  - o nome vira "Jogador removido", o e-mail vira um marcador único (o campo é único e obrigatório no better-auth) e a imagem sai;
  - sessões e contas são apagadas;
  - é uma action própria, no lugar do `deleteUser` do better-auth, que apaga a linha;
  - os resultados de todo mundo ficam preservados, e dado anonimizado fica fora do escopo da LGPD.
- Na eliminatória, uma partida empatada continua `DRAW`, e o organizador marca quem avançou no desempate jogado fora do app (armageddon, blitz). É um campo opcional na `Partida`, obrigatório só em empate de eliminatória (29/09/2026).
- Tokens de cor (#14): as cores do app ficam num `@theme` próprio no `globals.css`, separado das variáveis do shadcn, que os componentes de `components/ui` continuam usando. Os nomes são de papel com escala numérica (`brand`, `info`, `success`, `danger`, `alert`), em que o número maior é o tom mais escuro, e de papel simples para cores únicas (`warning`, `surface`, `surface-foreground`, `placeholder`). Os valores são os hex de antes, sem juntar tons parecidos, para o visual não mudar. Juntar tons e definir a paleta final fica para a Etapa 3. Cor nova entra como token, nunca como `[#...]` na classe (01/10/2026).
- Primitivos do shadcn (#15): os componentes novos usam o `cn` de `lib/utils.ts`, e não o pacote `cn` que o registry atual instala, para existir um `cn` só no projeto. Os primitivos que já existiam não são sobrescritos pelo `shadcn add`. O `ARQUITETURA.md` tem a tabela de quando usar cada um (01/10/2026).
- Feedback padrão (#16): o `Toaster` do sonner e o `ConfirmProvider` ficam no `app/layout.tsx`. Confirmação de ação destrutiva usa o `useConfirm()`, que abre o AlertDialog padrão e devolve `Promise<boolean>`, para a tela confirmar com um `await` sem montar o diálogo à mão. O **toast de conquista passa para o sonner** (`toast.custom`), com o mesmo visual: uma fila só de avisos, sem dois sistemas disputando o topo da tela, e o `AchievementProvider` sai da casca. O `useAchievements()` continua com a mesma assinatura, então as telas de torneios não mudam. A tela de excluir conta é o exemplo em uso; as outras trocam `alert`/`confirm`/`prompt` quando a área delas for refeita (01/10/2026).
- Casca responsiva (#18): o `AppShell` fica em `components/app-shell.tsx` e monta o `DailyActivityCheck`; o `Toaster` e o `ConfirmProvider` continuam no `app/layout.tsx`, como decidido na #16, e o `AchievementProvider` já tinha saído. A navegação tem os mesmos quatro itens de antes (Início, Torneios, Prática, Perfil): só ícones na barra de baixo do celular e ícone com nome na lateral a partir de `md`. Um item fica ativo na rota dele e nas subrotas (`/torneios/[id]` marca Torneios), e `/userSettings` marca Perfil; o `/ranking` não tem item e não marca nenhum. O conteúdo fica num container `max-w-5xl` centralizado. O cabeçalho mantém a altura de antes no desktop, porque a engrenagem do perfil é posicionada com `absolute` a partir do topo da página (03/10/2026).
- Donos da Etapa 2: **torneios com o Iago**; **desafios, treino, perfil, ranking e conta com o Igor**, que já é o dono de pontos e conquistas. A exclusão de conta com anonimização fica com o Igor, combinada com o Iago, porque mexe em dados de torneio (03/10/2026).
- Fluxo de referência (#21): **alterar perfil** (`/userSettings/change-profile`), na área do Igor, para o exemplo não entrar na área de torneios. A página de servidor lê pela DAL de `features/perfil`, a action valida com zod e revalida o `/profile`, e o formulário usa `Input`/`Label`/`Button`, `fieldErrors` e toast. A **troca de foto saiu**: só mostrava uma prévia e nunca salvava; upload de verdade entra na área de conta da Etapa 2 (03/10/2026).
- Tabuleiro dos desafios (#44): o `@react-chess-tools/react-chess-puzzle` sobe da 0.6 para a **2.1**, com o `react-chess-game` como dependência direta. A camada própria (`chess.js` + `react-chessboard`) fica como plano B, para o caso de a biblioteca travar algo de que precisamos. Motivos: a 2.1 é mantida (três versões em 2026), a API é compatível e ela já traz a regra de aceitar qualquer xeque-mate. Pontos de atenção: um mantenedor só, dois majors em nove meses e ~100 downloads por semana. **Regra nova:** no último lance, qualquer xeque-mate resolve o puzzle (`solveOnCheckmate`), como no Lichess; antes só valia o lance exato da solução. O aviso do React sobre `background`/`backgroundColor` continua na 2.1 (vem dos estilos de casa da biblioteca), mas só aparece em desenvolvimento; a correção cabe à biblioteca (13/10/2026).
- Troca dos desafios no fuso de Brasília (#45): o diário troca à meia-noite e o semanal no domingo às 00h de Brasília, qualquer que seja o fuso do servidor, com a mesma semana do ranking semanal (`dayStart`/`weekStart` em `lib/activity.ts`). A semente passou de `ano * 1000 + dia do ano` e `ano * 100 + semana do ano` para o número de dias ou de semanas desde 1970. Com a contagem por ano, o semanal trocava no meio da semana em 1º de janeiro, porque a semana que atravessa o ano tinha dois números. A troca de semente muda o puzzle sorteado para cada dia, o que não importa sem usuários reais. A data "Disponível até" também passou a ser formatada no fuso de Brasília (15/10/2026).
- Perda de pontos nos desafios (#46): dica, reinício e **lance errado** tiram os pontos, e o servidor registra a perda numa tabela própria (`puzzle_forfeit`, uma linha por pessoa, puzzle e tipo). Antes a regra vivia só no navegador, e recarregar a página devolvia a chance de pontuar; agora a perda vale depois de recarregar. O lance errado entrou porque errar já obrigava a reiniciar, mas recarregar a página pulava essa etapa. Reiniciar depois de resolver com pontos não marca perda. **Limitação aceita:** a solução vai para o navegador (a biblioteca precisa dela), então quem chamar a action de conclusão sem passar pela de perda ainda ganha os pontos. Fechar isso exigiria validar cada lance no servidor, sem a biblioteca (15/10/2026).
- ESLint 10 (#13) adiado: o `eslint-plugin-react`, trazido pelo `eslint-config-next` 16, usa `context.getFilename()`, que o ESLint 10 removeu, e o lint quebra. Retomar quando o plugin declarar suporte a `^10` (03/10/2026).
- Toast de conquista (27/10/2026): deixa de ser um card próprio (`toast.custom`, gradiente amarelo) e passa a ser o `toast()` padrão do sonner, com o título "Conquista desbloqueada: …", a descrição, o ícone da conquista e o botão de fechar do sonner. As cores vêm dos tokens (`brand` no fundo e na borda, `warning` no ícone), sem gradiente e sem emoji. A entrada é a animação do próprio sonner (desce do topo), que ele desliga quando o sistema pede menos movimento (`prefers-reduced-motion`). Revê a parte "com o mesmo visual" da #16; a assinatura de `showAchievement` não muda.
- Navegação lateral retrátil (27/10/2026), inspirada na side navigation do Dell Design System: a lateral alterna entre ícone com nome (224px) e trilho só de ícones (64px), com uma seta no rodapé. Recolhida, cada ícone mostra o nome num tooltip, e o nome continua no HTML para leitor de tela. Ela começa aberta e só recolhe quando a pessoa escolhe; o botão salva a escolha no cookie `sidebar`, que o `app/layout.tsx` lê para a página já vir do servidor no estado certo, sem piscar como aconteceria com `localStorage`. Ler o cookie no layout raiz deixa todas as rotas dinâmicas, inclusive `/login` e `/registrar`, o que foi aceito porque quase todas já dependem da sessão. O celular continua com a barra de baixo. Sem submenus, que quatro itens não pedem, e sem o `sidebar` do shadcn, cuja gaveta no celular brigaria com a barra de baixo.
- Perfil e ranking na DAL (#48): os três rankings e a posição semanal de quem está agindo vêm de uma função só, `getRankings(actor)` em `features/ranking/dal.ts`. Ela usa o `actor` para a posição, e o ranking é igual para qualquer pessoa logada. Os pontos do perfil vêm de `getPoints(actor)`, em `features/perfil/dal.ts`. O diálogo de ranking passou para `Dialog`/`Tabs` em `features/ranking/components` e é o mesmo no perfil e no `/ranking`, que continua abrindo o diálogo e volta à página anterior ao fechar. A lista do diálogo ganhou rolagem, porque 50 linhas passavam da altura da tela. Os componentes do perfil (`stat-card`, `achievement-gallery`, `weekly-ranking-card`) ficaram em `app/profile`, onde o redesenho do PR #68 os deixou, para não conflitar com o trabalho de layout em andamento (#66) (28/10/2026).
- Sequência na primeira visita do dia (#50): o dia de uso continua sendo registrado pelo `DailyActivityCheck` depois da renderização, mas agora por uma Server Action (`recordDailyActivityAction`), e a rota `/api/achievements/check-login` saiu. Quando a action grava um dia novo, ela chama `refresh()`, e a página aberta é renderizada de novo com o dia de hoje na sequência. Isso acontece no máximo uma vez por dia. A alternativa, registrar o dia na própria renderização do perfil, foi descartada: gravar durante uma leitura só resolveria o perfil, e as conquistas desbloqueadas ali não teriam como virar toast. O `DailyActivityCheck` continua em `app/components`, porque movê-lo para `features/conquistas` mexe no `AppShell`, que é compartilhado (28/10/2026).
- Telas de conta (#51): login, cadastro, configurações, trocar senha e trocar e-mail estão em `features/conta`, sem DAL e sem Server Action, porque a autenticação continua no `authClient` do better-auth, que roda no navegador. Mesmo assim os formulários seguem o padrão dos outros: `useActionState`, com uma função do cliente que valida pelo schema zod (`features/conta/schemas.ts`, com testes) e devolve o `ActionState` com `fieldErrors`; os campos são controlados e têm `Label`. Os erros que antes iam para `alert` ou para um texto abaixo do formulário viraram toast. A tela de excluir conta ficou como está, porque a #53 vai refazê-la com a anonimização (29/10/2026).
- Volta à página de origem depois do login (#52): o `requireSession` redireciona para `/login?next=<caminho>`, e o login e o cadastro voltam para esse caminho; sem `next`, continuam indo para a `/home`. O cadastro entrou junto porque quem recebe um convite muitas vezes ainda não tem conta. Como página e layout de servidor não sabem a própria URL (o layout de `/torneios`, que protege o convite, menos ainda), um `proxy.ts` na raiz grava o caminho no cabeçalho `x-next-path` de toda requisição de página, por cima do que o navegador mandar. O `next` só vale se for caminho interno: endereço de outro site, `//`, `\` e as próprias telas de login e cadastro são ignorados (`safeNextPath`, em `lib/next-path.ts`). A alternativa, passar o caminho a cada chamada do `requireSession`, foi descartada porque o layout não tem como saber o caminho da página filha. As páginas `/` e `/home` ainda fazem o redirecionamento na mão, sem `next`, o que dá no mesmo, porque o padrão já é a `/home` (29/10/2026).
- Jogo treino (#47): o componente foi para `features/treino` (`TrainingGame`), e a regra de fim de partida é uma função pura, `gameResult` em `features/treino/domain`, com testes. Ela reconhece xeque-mate (e quem venceu), afogamento, material insuficiente, repetição tripla e regra dos 50 lances, e o mate vale mesmo no lance que completaria os 50. O resultado aparece acima do tabuleiro, e o tabuleiro trava quando a partida acaba. O botão "Nova partida" fica sempre embaixo do tabuleiro: desabilitado antes do primeiro lance e, com a partida em andamento, pede confirmação pelo `useConfirm`. Também foram corrigidos dois problemas que a nova partida deixaria aparecer: o lance das pretas que já estava agendado entrava na partida nova, e dava para arrastar uma peça preta enquanto as pretas "pensavam". A página passou a ser de servidor e chama o `requireSession`; por isso o `app/practice/layout.tsx`, que só existia para proteger essa página client, saiu. A largura segue a dos desafios (`max-w-md`), no lugar do `max-w-2xl` com `pt-32`, que no celular empurrava o botão para fora da tela (25/11/2026).
- Foto de perfil (#54): a imagem fica **no banco**, numa tabela própria (`user_avatar`, apagada junto com o usuário), e não em disco nem num serviço de arquivos. O deploy ainda não tem provedor; disco se perde em deploy serverless ou em container recriado, e serviço externo exigiria escolher o provedor agora. O navegador recorta o centro e reduz para 256×256 em JPEG (o Safari não gera WebP pelo canvas), com entrada de JPEG, PNG ou WebP de até 10 MB. O servidor aceita até 300 KB e confere o formato pelos primeiros bytes, não pelo nome nem pelo tipo que o navegador declara. O `User.image` guarda `/api/avatar/<id>?v=<data da troca>`, e a rota que serve a foto é a segunda rota de API fora o better-auth: ela cabe na regra do ARQUITETURA.md, porque quem chama é o `<img>`, de fora do React. Só quem está logado vê as fotos. O cache é longo e `immutable`, porque cada troca muda o `v`. O `UserAvatar` usa `next/image` com `unoptimized`. A foto aparece no perfil e em "Alterar Perfil"; **nos torneios fica para o Iago**, na [#76](https://github.com/IgorCifer/xeque-mate/issues/76), para não mexer nas telas que ele está migrando (25/11/2026).
- Convite em paridade (#36), feito pelo Igor com o ok do Iago, para adiantar o caminho até a #38, que destrava a #53. É a primeira parte de `features/torneios`: `getConvite` e `acceptConvite` na DAL, `acceptConviteAction` e a página de servidor. Saiu `/api/torneios/[id]/convite`. As regras e as mensagens são as de antes: só quem está logado, torneio inexistente, finalizado ou com confrontos gerados recusa, o id precisa ser UUID, quem já participa não entra de novo e o limite é de 5 torneios em andamento de outras pessoas. Três diferenças pequenas, que não mudam regra: (1) aceites simultâneos agora criam uma inscrição só e recusam os outros, em vez de dar erro 500 pela chave única (`createMany` com `skipDuplicates`); (2) o aviso de convite indisponível perdeu o botão "Fechar aviso", que só trocava um aviso por outro, e o resultado de aceitar virou toast em vez de `alert`; (3) a data é formatada no servidor, no mesmo fuso em que o torneio foi criado. Nos testes, o de "só mostra o convite para quem está logado" saiu, porque a DAL não lê sessão: quem barra é o `requireActor` da página e da action. O do id que não é UUID virou teste do schema, e a DAL recusa um id inexistente sem gravar nada. O limite de 5 ficou em `features/torneios/domain/limites.ts`, para a #35 usar o mesmo valor (26/11/2026).
- Rate limit e validação no servidor ([#80](https://github.com/IgorCifer/xeque-mate/issues/80)), feito pelo Iago com o ok do Igor: o `rateLimit` do better-auth fica ligado em todos os ambientes, guardado no banco (tabela `rate_limit`), para valer entre instâncias e reinícios. São 100 requisições por minuto por IP nas rotas de auth e 5 por minuto em login, cadastro, trocar senha, trocar e-mail e excluir conta; o formulário mostra "Muitas tentativas" no 429. O hook `before` passou a recusar o `/update-user` com 403, porque nome e foto só mudam pelas actions de `features/perfil`, e a validar o nome do cadastro no servidor com o mesmo `userNameSchema` do formulário (sem espaços nas pontas, de 2 a 50 caracteres). **Pendente para o deploy:** sem um cabeçalho de IP confiável, o better-auth põe todos os clientes num balde só por rota, e o limite de login viraria 5 por minuto para o site inteiro; ao escolher o provedor, configurar `advanced.ipAddress` (15/12/2026).
- Cabeçalhos de segurança ([#81](https://github.com/IgorCifer/xeque-mate/issues/81)): o `next.config.ts` manda em toda rota `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy` (câmera, microfone e localização desligados), HSTS de um ano com subdomínios e uma CSP mínima: `frame-ancestors 'none'; base-uri 'self'; object-src 'none'`. A CSP não restringe scripts nem estilos, porque o Next injeta scripts inline e restringir pediria nonce em toda página; fica para quando houver deploy e dê para testar. O HSTS só vale em HTTPS, então não atrapalha o dev em `http://localhost` (15/12/2026).
- Telas de auth com sessão aberta ([#82](https://github.com/IgorCifer/xeque-mate/issues/82)): `/login` e `/registrar` chamam `redirectIfAuthenticated` (`lib/session.ts`) e mandam quem já está logado para o `next`, ou para a `/home` sem ele, em vez de mostrar o formulário de novo. As páginas `/` e `/home` deixaram de checar a sessão na mão e usam o `requireSession`, que também guarda o `next` (15/12/2026).
- E-mail, verificação, reset e troca de e-mail ([#83](https://github.com/IgorCifer/xeque-mate/issues/83)): o envio vai pela **API REST do Resend** com `fetch`, sem SDK, em `lib/email.ts`; sem `RESEND_API_KEY`, o link sai no terminal em dev e teste, e em produção o envio falha em vez de sumir em silêncio. A **verificação de e-mail passou a ser obrigatória para entrar**: o link vai no cadastro e de novo a cada tentativa de login sem verificar, e abrir o link já entra na conta. Cadastro com e-mail existente responde igual a um novo e avisa o dono por e-mail, para a tela não revelar quem tem conta. O reset de senha (`/esqueci-senha` e `/redefinir-senha`) usa token de uso único, responde igual para e-mail inexistente e derruba as outras sessões; `/redefinir-senha` não redireciona quem está logado, para o link funcionar num navegador com sessão aberta. A troca de e-mail deixou de ser imediata: o e-mail só muda quando a pessoa abre o link enviado ao endereço novo, e a senha atual continua exigida. Os pedidos de reset têm limite de 3 por minuto. Nos testes, o `createUser` marca o e-mail como verificado direto no banco antes de entrar, e o `lib/auth.ts` liga `disableOriginCheck: false`, porque o better-auth desliga a checagem de origem e de URL de retorno no modo de teste e o teste do `redirectTo` externo passaria sem testar nada (15/12/2026).
- Login com Google ([#84](https://github.com/IgorCifer/xeque-mate/issues/84)): o `socialProviders.google` do better-auth só liga quando `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET` estão definidos, e sem eles o botão "Entrar com Google" não aparece em `/login` nem em `/registrar`; assim o dev e o CI rodam sem conta no Google Cloud. O botão volta para o `next`. O Google só se liga a uma conta local com o mesmo e-mail se esse e-mail já estiver verificado (`requireLocalEmailVerified`, padrão do better-auth, conferido no código da 1.7.6): sem isso, alguém criaria a conta com o e-mail de outra pessoa, e quando o dono entrasse pelo Google a senha do invasor passaria a valer. O nome que vem do Google não passa pelo `userNameSchema`, que só roda no cadastro por e-mail (15/12/2026).
- Layout e login com Google em popup ([#90](https://github.com/IgorCifer/xeque-mate/issues/90)): as telas de login e cadastro ganharam "Continuar com Google" no topo, com o logo e um divisor "ou", senha com mostrar/ocultar e o link para a outra tela num cartão no rodapé. O Google passou a abrir **num popup**, como em outros sites, em vez de redirecionar a página: o formulário não é perdido, cancelar só fecha o popup, sem mensagem, e somem os erros de voltar pelo navegador e seguir pela tela antiga do Google, além do `?error=` que ficava na URL e repetia o aviso a cada recarga. O popup volta para `/login/google`, que avisa a janela principal pelo `BroadcastChannel` e se fecha; não usamos o `window.opener` porque as páginas do Google mandam `Cross-Origin-Opener-Policy` (hoje só em modo report-only), que cortaria a ligação. Se o navegador bloquear o popup, o botão cai no redirecionamento normal: o erro volta para a tela de origem, vira toast e sai da URL. O mesmo popup serve, no futuro, para ligar o Google a uma conta já existente pelas configurações (`linkSocial`) e para outros provedores. Os testes de integração rodam com um client Google falso para testar o callback sem chamar o Google (15/12/2026).
- Página do torneio e edição em paridade ([#34](https://github.com/IgorCifer/xeque-mate/issues/34)): `/torneios/[id]` e `/torneios/[id]/editar` viraram páginas de servidor que leem pela DAL (`getTorneio`, `getTorneioParaEdicao`), e a edição salva por `updateTorneioAction`. Saíram o `GET /api/torneios/[id]` e o trecho de edição do `PUT`, que agora só finaliza (qualquer outro corpo recebe 400). O `lib/tournament-ranking.ts` foi para `features/torneios/domain/classificacao.ts`; o `features/pontos/internal.ts` e o `features/conquistas/internal.ts`, do Igor, só tiveram o import trocado, e passam a importar o `domain/` de torneios, exceção à regra de importar só `dal`, `internal` e `types` de outra área, porque a classificação é regra pura de torneios. A parte interativa (gerar e excluir confrontos, resultados, remover participante, finalizar) continua chamando as rotas antigas até a #37 e a #38, mas em componentes client que recarregam a página com `router.refresh()`. As regras e as mensagens são as de antes. Diferenças pequenas, que não mudam regra: (1) `alert`, `confirm` e `prompt` viraram toast, `useConfirm` e um diálogo para o número de rodadas; (2) a data da edição é lida e gravada no fuso do servidor, o mesmo da criação, em vez de gravar meia-noite UTC, que podia mostrar o dia anterior; (3) a recusa de data no passado, que só existia no navegador, agora está no schema, com erro no campo; o modo precisa ser um dos quatro da lista, e o nome não pode ficar vazio; (4) quem não é o criador vê o aviso "Somente o criador pode editar o torneio" ao abrir a edição, em vez de ver o formulário e receber o erro só ao salvar; (5) "Voltar" leva a `/torneios` em vez de voltar no histórico. Como antes, um torneio com data já passada só salva a edição se a data for trocada para hoje ou depois; se isso incomodar, a mudança vai numa issue própria (15/12/2026).
- Rodadas, resultados e participantes em paridade ([#37](https://github.com/IgorCifer/xeque-mate/issues/37)): gerar e excluir confrontos, lançar resultado e remover participante (inclusive o "Sair" da lista de torneios) passaram para Server Actions e para a DAL (`generateRodadas`, `deleteRodadas`, `updateResultado`, `removeParticipante`). Saíram `/api/torneios/[id]/rodadas`, `/partidas/[partidaId]` e `/participantes/[pid]`. O pareamento virou função pura (`gerarRodadasSuicas`, em `features/torneios/domain/pareamento.ts`), e o `lib/match-results.ts` foi para `features/torneios/domain/resultados.ts`. As regras e as mensagens são as de antes. Diferenças pequenas, que não mudam regra: (1) as três operações travam a linha do torneio (`SELECT ... FOR UPDATE`) e fazem tudo numa transação só; antes, cada rodada era gravada numa transação separada, e dois resultados lançados ao mesmo tempo podiam deixar resíduo no placar; (2) quando a biblioteca não consegue parear mais uma rodada, a geração para ali e guarda as que conseguiu, em vez de responder erro 500 depois de já ter gravado parte delas; (3) o número de rodadas é validado no servidor, com erro no campo do diálogo. Ficaram como estavam, para issues próprias se for o caso: a biblioteca tenta evitar confronto e bye repetidos, mas não garante; remover um participante depois dos confrontos apaga as partidas dele sem desfazer o placar dos adversários; e o criador ainda pode remover participante de torneio finalizado pela action, embora a tela desabilite o botão (15/12/2026).
- Finalizar torneio em paridade ([#38](https://github.com/IgorCifer/xeque-mate/issues/38)): `finalizeTorneio` na DAL e `finalizeTorneioAction`, com a mesma transação de antes (o `updateMany` com `finalizado: false` deixa um pedido só finalizar, e `awardTournamentPoints` roda dentro dela) e as conquistas de `recordTournamentFinished` depois. Saiu o `PUT /api/torneios/[id]` e, com ele, o último `fetch` da página do torneio. A issue dizia que `app/api/torneios` sairia inteiro aqui, mas o que resta (`GET`/`POST /api/torneios`, `/participando` e `DELETE /api/torneios/[id]`) serve só a lista e a criação, que são da #35; essas rotas saem junto com ela. Para a #53 nada muda: todo o fluxo de um torneio já passa pela DAL. Diferenças pequenas, que não mudam regra: (1) o botão usa o `useConfirm`, como a issue pede, e deixou de mostrar a tabela no diálogo de confirmação, que continua em "Ver Tabela"; (2) quem não é o criador recebe "Somente o criador pode finalizar o torneio" em vez de "Torneio não encontrado ou sem permissão"; (3) finalizar atualiza também o perfil e o ranking, que mostram os pontos. Como antes, o servidor aceita finalizar um torneio sem confrontos gerados, embora a tela desabilite o botão (15/12/2026).
- Lista e criação em paridade ([#35](https://github.com/IgorCifer/xeque-mate/issues/35)): `/torneios` e `/torneios/novo` viraram páginas de servidor (`listTorneios`, `createTorneio`, `createTorneioAction`), e a exclusão de torneio da lista também passou para a DAL (`deleteTorneio`), porque era o último uso da API. Com isso, **`app/api/torneios` deixou de existir**, o que fecha o que a #38 previa, e o `app/torneios/layout.tsx` saiu, porque todas as páginas chamam o `requireActor`. A criação e a edição usam o mesmo formulário (`TorneioForm`). As regras e as mensagens são as de antes. Diferenças pequenas, que não mudam regra: (1) `alert` e o modal próprio de confirmação viraram toast e `useConfirm`; o erro da criação aparece embaixo do campo, ou em toast quando é geral, como o limite; (2) a criação confere o limite de 5 com a linha do usuário travada, então criações simultâneas não passam dele; (3) excluir um torneio de outra pessoa dá "Somente o criador pode excluir o torneio" em vez de "Torneio não encontrado ou sem permissão"; (4) a data da lista é formatada no servidor, no mesmo fuso da criação. A rota `app/api/user`, que só a lista usava, ficou sem uso; ela não é de torneios, então não saiu aqui (15/12/2026).
- Foto dos participantes ([#76](https://github.com/IgorCifer/xeque-mate/issues/76)): o `getTorneio` passou a trazer o `User.image` de cada participante, e a página do torneio mostra a foto (ou o ícone padrão) ao lado do nome na lista de participantes, nas partidas e na classificação, pelo componente `Jogador` de `features/torneios`. Ele usa o `UserAvatar` de `features/perfil/components`, como a issue combinou: é uma exceção à regra de não importar `components` de outra área. Se mais telas fora do perfil precisarem dele, o `UserAvatar` sobe para `components/` num PR próprio do Igor (15/12/2026).
- Classificação derivada ([#39](https://github.com/IgorCifer/xeque-mate/issues/39)), aplicando a decisão de 29/09/2026: saíram as colunas `pontos`, `vitorias`, `derrotas`, `empates` e `partidas` de `Participante` (migration `drop_participante_stats`), o `deltaFromResultado`/`resultadoChangeDelta` (com o `features/torneios/domain/resultados.ts`) e o crédito do bye ao criar a rodada. O `rankTournament` calcula o placar das partidas com resultado (vitória 1, empate 0,5, bye conta como vitória) e os desempates de antes, e é ele que alimenta a tela, o pareamento suíço, os pontos da finalização e as conquistas. Lançar resultado só grava a partida, e excluir confrontos só apaga as partidas. A classificação mostrada é a mesma: os testes de resultado e de finalização continuam com as mesmas asserções, agora lendo o placar calculado. Um efeito: remover um participante depois dos confrontos apaga as partidas dele, e agora o placar dos adversários passa a contar só as partidas que restam, em vez de guardar os pontos das partidas apagadas. O `features/conquistas/internal.ts` do Igor só teve o `select` reduzido a `id`. O `prisma migrate dev` não roda num terminal sem interação quando a migration apaga colunas, então o SQL foi escrito no formato que ele gera e conferido com `prisma migrate diff`, sem diferença entre o banco e o schema (15/12/2026).
- Suíço rodada a rodada ([#40](https://github.com/IgorCifer/xeque-mate/issues/40)): o organizador gera **uma rodada por vez**, e só depois de lançar todos os resultados da rodada atual; com resultado faltando, `generateRodada` recusa e o botão fica desabilitado com "Lance os resultados da rodada N". O pareamento passou a ser nosso (`parearProximaRodada`), sem o `tournament-pairings`, porque a biblioteca não garantia "sem repetir confronto nem bye", que é o critério da issue. A primeira rodada é sorteada; a partir da segunda, a ordem é a da classificação (`rankTournament`) e o pareamento é o de vizinhos, 1º contra 2º, 3º contra 4º, descendo na lista para não repetir adversário, com retrocesso: se existe uma rodada sem confronto nem bye repetido, ela é encontrada; se não existe, a geração recusa e o organizador pode finalizar. O bye vai para o pior classificado que ainda não teve bye, e as brancas para quem jogou menos de brancas (empate: o mais bem classificado). O diálogo que pedia o número de rodadas saiu e virou o botão "Gerar rodada N", sem confirmação, porque a rodada pode ser desfeita com "Excluir Confrontos". O `tournament-pairings` ficou sem uso; tirá-lo do `package.json` vai num PR próprio, por ser arquivo compartilhado (15/12/2026).
- Nos torneios, **paridade antes de funcionalidade nova**: primeiro a área migra com o mesmo comportamento, e só depois vêm as regras novas, em passos separados (ver Etapa 2). Se algo quebrar, dá para saber se foi a mudança de estrutura ou a regra nova (29/09/2026).

**Em aberto** (decidir ao chegar na tarefa)

- Anonimização: o que some junto (histórico de pontos, conquistas, puzzles resolvidos) e se a pessoa sai dos rankings.

---

## Diagnóstico

Levantado no código em 28/09/2026.

### Estrutura e componentes

- **Telas grandes:** são ~7,2 mil linhas de código próprio. `app/torneios/[id]/page.tsx` tem 813 linhas e 12 `useState`; `app/torneios/page.tsx`, 376.
- **Primitivos pouco usados:** só existem 4 componentes do shadcn (`button`, `card`, `carousel`, `tooltip`). Há 47 `<button>` crus contra `Button` usado em 7 arquivos, além de 19 `<input>` e 3 `<select>` crus.
- **Nada compartilhado:** os tipos são redefinidos em cada tela (`Torneio` em 3 lugares, `Achievement` em 2), e `modeImage` tem 3 cópias.
- **Feedback e dados improvisados:** 57 `alert`/`confirm`/`prompt`. Seis telas client buscam dados com `fetch` dentro de `useEffect`, cada uma com o próprio tratamento de erro.
- **Validação só nos formulários:** o zod aparece em 5 formulários de conta e em nenhuma rota de API. O código de sessão e de "é o dono?" se repete em cada rota.
- **Componentes espalhados:** ficam em `app/components`, `components/` e `app/userSettings/components`. Há duas bibliotecas de ícones (`react-icons` e `lucide`) e nomes com erro (`tittle-header`).
- **Tema do shadcn ignorado:** o `globals.css` tem 98 variáveis sem uso, e as cores estão fixas em hex espalhado (`#5C9CF0` 20 vezes, `#6BAAFD` 16 vezes).

### Layout

- **Feito só para celular:** a navegação é uma barra fixa embaixo. Há 70 classes `sm:` contra 1 `md:` e 2 `lg:`, e não existe layout de desktop.

### Torneios

- **Só um formato:** o suíço, que gera todas as rodadas de uma vez, sem olhar os resultados.
- **Classificação frágil:** a classificação fica em `Participante` e é atualizada por incremento a cada resultado.
- **Exclusão de conta destrutiva:** excluir a conta apaga em cascata os torneios que a pessoa criou e as partidas que ela jogou em torneios de outros. Os placares dos adversários ficam errados. Sair de um torneio finalizado também apaga as partidas.
- **Telas monolíticas:** tudo numa página só.
- **Sobras conhecidas:**
  - o `PATCH` de resultado lê `finalizado` antes de gravar, o que deixa uma janela de milissegundos com a finalização;
  - contar e criar no limite de 5 torneios não são atômicos.

### Desafios e treino

- **Biblioteca abandonada:** o `@react-chess-tools/react-chess-puzzle` 0.6 não recebe mais correções, e o navegador acusa erros nas duas páginas de desafio. *O texto do erro ainda precisa ser coletado no indicador do Next.*
- **Regra de pontos no cliente:** quem usa dica ou reinicia perde os pontos, mas essa regra só existe no navegador.
- **Troca no fuso errado:** o puzzle diário e o semanal trocam pelo horário do servidor, não pelo de Brasília como a sequência e o ranking.
- **Jogo treino sem fim:** não mostra quando a partida acaba (mate, afogamento, empate) e não tem botão de nova partida.

### Perfil, ranking e conta

- **Ranking do perfil:** o diálogo tem três abas que mostram a mesma lista semanal.
- **Empates em sequência:** os rankings mensal e de todos os tempos numeram os empates em sequência (1, 2, 3), e o semanal divide (1, 2, 2, 4).
- **Sequência atrasada:** na primeira visita do dia, o perfil mostra a sequência sem o dia de hoje.
- **Login sem retorno:** o login sempre leva à `/home`, sem voltar à página de origem (`?next=`).

### Testes e infra

- **Testes só de funções puras:** são 57 (desempate, sequência, delta de resultado), e nenhuma rota de API tem teste. No plano 1, cada item foi conferido com scripts avulsos contra o servidor de dev.
- **Sem CI.**
- **Majors pendentes:** Prisma 7, ESLint 10, lucide 1.x e react-chess-puzzle 2.x.

Todos os itens de "Depois" do plano 1 foram absorvidos pelas etapas abaixo, menos o deploy.

---

## Roteiro

### Etapa 0: organizar o trabalho

Concluída em 28/09/2026.

- Plano 1 arquivado em `docs/PLANO-1.md`, este arquivo escrito e o `CLAUDE.md` atualizado para dois devs (PR #7).
- GitHub configurado:
  - [Project](https://github.com/users/IgorCifer/projects/1) com as colunas *Backlog / Ready / In progress / Done*;
  - labels de área: `base-dados`, `base-ui`, `torneios`, `desafios`, `perfil-conta`, `design`;
  - issues da Etapa 1 criadas (#8 a #18, e depois a #21). As que não dependem de nada estão em Ready; as outras, em Backlog.
- Repositório configurado para aceitar só squash (título do commit = título do PR) e apagar a branch depois do merge.

### Etapa 1: base comum

Começa com uma tarefa conjunta e curta: o `docs/ARQUITETURA.md`. Depois, as duas trilhas correm em paralelo.

| Tarefa | Trilha | Issue |
|---|---|---|
| **Convenções de arquitetura** (`docs/ARQUITETURA.md`): pastas por área (`features/<area>/{components,actions,dal,internal,schemas,types,domain}`, com as rotas de `app/` finas), DAL pública e interna + Server Actions, formulários com `useActionState` e zod, primitivos em `components/ui`, *compound components* quando as partes dividem estado, nenhum componente definido dentro de outro | as duas | [#8](https://github.com/IgorCifer/xeque-mate/issues/8) |
| **CI no GitHub Actions:** `tsc`, `eslint`, os testes unitários e `build` em cada PR. Vem antes dos testes de integração para proteger tudo desde já | A: dados e infra (Igor) | [#9](https://github.com/IgorCifer/xeque-mate/issues/9) |
| **Testes de integração:** Vitest contra um banco Postgres de teste, com helpers de usuário e de `actor` e o alias do `server-only`. Cobrem o comportamento atual das regras críticas (convite, rodadas, resultado, finalização concorrente, puzzles, check-login), chamando as rotas e as funções de `lib/` direto. As asserções olham o estado do banco (pontos concedidos uma vez, placar sem resíduo), e a chamada fica isolada num helper; quando a área migrar, só o helper troca da rota para a DAL. Acrescenta o serviço Postgres ao CI | A | [#10](https://github.com/IgorCifer/xeque-mate/issues/10) |
| **Padrão de DAL e Server Actions:** `requireActor`/`Actor`, `ActionState`, `toActionError` e os erros de domínio em `lib/errors.ts`, com testes. Só os helpers, sem tela | A | [#11](https://github.com/IgorCifer/xeque-mate/issues/11) |
| **Fluxo de referência:** um fluxo pequeno de ponta a ponta com a pilha inteira: DAL, Server Action, `useActionState`, `Input`/`Label` (#15), `fieldErrors` e toast (#16). É o arquivo que os dois copiam na Etapa 2. Depende da #11, da #15 e da #16 | A | [#21](https://github.com/IgorCifer/xeque-mate/issues/21) |
| **Prisma 7**, com `@prisma/adapter-pg` (ler o guia de migração antes) | A | [#12](https://github.com/IgorCifer/xeque-mate/issues/12) |
| **ESLint 10** | A | [#13](https://github.com/IgorCifer/xeque-mate/issues/13) |
| **Tokens:** as cores hex repetidas viram variáveis de tema no `globals.css`, sem mudar nada no visual | B: interface (Iago) | [#14](https://github.com/IgorCifer/xeque-mate/issues/14) |
| **Primitivos do shadcn que faltam:** Input, Label, Select, Dialog/AlertDialog, Sonner, Tabs, Table, Badge, Skeleton | B | [#15](https://github.com/IgorCifer/xeque-mate/issues/15) |
| **Feedback padrão:** toast para avisos e AlertDialog para confirmações, no lugar de `alert`/`confirm`/`prompt`. A trilha entrega os componentes, e cada área troca os seus | B | [#16](https://github.com/IgorCifer/xeque-mate/issues/16) |
| **Uma biblioteca de ícones:** o `react-icons` sai e o `lucide` sobe para 1.x no mesmo PR, porque as duas mudanças mexem nos mesmos ícones | B | [#17](https://github.com/IgorCifer/xeque-mate/issues/17) |
| **Casca responsiva:** `AppShell` no lugar de `LayoutWrapper`, `navbar` e `tittle-header`, com barra embaixo no celular, navegação lateral a partir de `md` e container de largura. `DailyActivityCheck` continua montado nele | B | [#18](https://github.com/IgorCifer/xeque-mate/issues/18) |

### Etapa 2: áreas em paralelo

Divisão: **torneios** com o Iago e **desafios, treino, perfil e conta** com o Igor, que também é o dono de pontos e conquistas. Cada área é refeita já nos padrões da Etapa 1, copiando do fluxo de referência (#21). Em cada área, primeiro vem a **paridade** (migrar com o mesmo comportamento) e só depois as regras novas, em issues separadas.

**A [#33](https://github.com/IgorCifer/xeque-mate/issues/33) (pontos e conquistas) vem primeiro:** a lista, o convite e a finalização de torneios dependem dela, assim como os desafios e o perfil.

**Igor: pontos, conquistas, desafios, treino, perfil e conta**

| Issue | Tarefa | Depende de |
|---|---|---|
| [#33](https://github.com/IgorCifer/xeque-mate/issues/33) | Pontos e conquistas em `features/pontos` e `features/conquistas` | — |
| [#47](https://github.com/IgorCifer/xeque-mate/issues/47) | Jogo treino: fim de partida e nova partida | — |
| [#51](https://github.com/IgorCifer/xeque-mate/issues/51) | Conta (paridade): login, cadastro e configurações nos componentes novos | — |
| [#43](https://github.com/IgorCifer/xeque-mate/issues/43) | Desafios (paridade): diário e semanal | #33 |
| [#44](https://github.com/IgorCifer/xeque-mate/issues/44) | Desafios: tabuleiro novo e erros do navegador | #43 |
| [#45](https://github.com/IgorCifer/xeque-mate/issues/45) | Desafios: troca do puzzle no fuso de Brasília | #43 |
| [#46](https://github.com/IgorCifer/xeque-mate/issues/46) | Desafios: perda de pontos por dica ou reinício no servidor | #44 |
| [#48](https://github.com/IgorCifer/xeque-mate/issues/48) | Perfil e ranking (paridade) | #33 |
| [#49](https://github.com/IgorCifer/xeque-mate/issues/49) | Ranking: abas certas e empates divididos | #48 |
| [#50](https://github.com/IgorCifer/xeque-mate/issues/50) | Perfil: sequência atualizada na primeira visita do dia | #48 |
| [#52](https://github.com/IgorCifer/xeque-mate/issues/52) | Conta: voltar à página de origem depois do login | #51 |
| [#53](https://github.com/IgorCifer/xeque-mate/issues/53) | Conta: exclusão com anonimização (combinar com o Iago) | #51, #38 |
| [#54](https://github.com/IgorCifer/xeque-mate/issues/54) | Conta: upload de foto de perfil | #51 |

**Iago: torneios**, em passos. Cada passo só começa com o anterior mergeado e os testes passando.

| Issue | Tarefa | Depende de |
|---|---|---|
| [#34](https://github.com/IgorCifer/xeque-mate/issues/34) | Paridade: página do torneio e edição | — |
| [#35](https://github.com/IgorCifer/xeque-mate/issues/35) | Paridade: lista e criação | #33 |
| [#36](https://github.com/IgorCifer/xeque-mate/issues/36) | Paridade: convite | #33 |
| [#37](https://github.com/IgorCifer/xeque-mate/issues/37) | Paridade: rodadas, resultados e participantes | #34 |
| [#38](https://github.com/IgorCifer/xeque-mate/issues/38) | Paridade: finalizar torneio (fim da paridade; o resto de `app/api/torneios` saiu com a #35) | #33, #37 |
| [#39](https://github.com/IgorCifer/xeque-mate/issues/39) | Classificação derivada das partidas | #38 |
| [#40](https://github.com/IgorCifer/xeque-mate/issues/40) | Suíço rodada a rodada | #39 |
| [#41](https://github.com/IgorCifer/xeque-mate/issues/41) | Formato todos contra todos | #40 |
| [#42](https://github.com/IgorCifer/xeque-mate/issues/42) | Formato eliminatória (com o campo de quem avançou em caso de empate) | #41 |
| [#76](https://github.com/IgorCifer/xeque-mate/issues/76) | Foto de perfil dos participantes (pode entrar junto com a #34/#37) | #54 |

**Iago, com o ok do Igor: segurança da conta**, um PR por issue, na ordem da tabela.

| Issue | Tarefa | Depende de |
|---|---|---|
| [#80](https://github.com/IgorCifer/xeque-mate/issues/80) | Conta: rate limit e validação no servidor | — |
| [#81](https://github.com/IgorCifer/xeque-mate/issues/81) | Cabeçalhos de segurança | — |
| [#82](https://github.com/IgorCifer/xeque-mate/issues/82) | Conta: redirecionar quem já está logado nas telas de auth | — |
| [#83](https://github.com/IgorCifer/xeque-mate/issues/83) | Conta: verificação de e-mail, reset de senha e troca de e-mail verificada | #80, #82 |
| [#84](https://github.com/IgorCifer/xeque-mate/issues/84) | Conta: login com Google | #83 |
| [#90](https://github.com/IgorCifer/xeque-mate/issues/90) | Conta: novo layout e login com Google em popup | #84 |

### Etapa 3: design visual

Identidade visual, tokens finais e um layout de desktop caprichado, aplicados por área.

### Depois

- Deploy.
- Testes E2E com Playwright, quando as telas pararem de mudar.
- Acompanhamento de torneio ao vivo, se um dia fizer sentido.
