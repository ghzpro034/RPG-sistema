# Contexto e estado do projeto — A Silent Machine

> **Este arquivo é a fonte da verdade sobre o projeto.** Leia antes de começar qualquer trabalho e
> atualize no mesmo commit de qualquer mudança que altere o que está escrito aqui (nova função,
> migration, decisão de regra, pendência resolvida ou nova).
>
> Última atualização: 2026-12-25
>
> Visão completa (histórico, decisões com o porquê, banco, desempenho): [`RELATORIO.md`](RELATORIO.md).

## O que é

Sistema web de fichas para a mesa de RPG **A Silent Machine**, substituindo a ficha que a mesa usava no Canva.
Cada jogador edita só a própria ficha; o mestre vê e edita todas, entrega itens e cartas, e acompanha as
rolagens de D100 ao vivo. Projeto pessoal, tudo no plano grátis. A maioria dos jogadores usa no **celular**;
o mestre usa no notebook.

"Grimório" foi o nome provisório e sobrou só por dentro: pacote npm `grimorio`, cookie `grimorio_mesa`,
variável de banco `grimorio.rpc` e as configurações em `.claude/launch.json`.

## Onde está

| O quê | Onde |
|---|---|
| Site no ar | https://rpg-sistema-three.vercel.app |
| Repositório | https://github.com/ghzpro034/RPG-sistema (branch `main`) |
| Deploy | Vercel, projeto `projetos-fd57/rpg-sistema` — cada push no `main` publica. As funções rodam em São Paulo (`gru1`, no `vercel.json`), perto do banco |
| Banco, login, imagens, tempo real | Supabase (Postgres + RLS, Auth com usuário e senha, Storage, Realtime) |
| Keep-alive (ping) | **GitHub Actions a cada 6 horas** (`.github/workflows/keepalive.yml`, decidido em 10/12): chama a RPC `manter_vivo` direto no Supabase, depois `/api/manter-vivo?origem=github` no site (acorda a função da Vercel) e religa o próprio agendamento (o GitHub desliga agendamentos de repositório público após 60 dias sem commits). Secrets do GitHub: `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` e `CRON_SECRET` (o mesmo da Vercel; sem ele, o passo da API só abre `/entrar`). De reserva, o **Vercel Cron diário** (`vercel.json`; no plano grátis só pode ser diário). `manter_vivo` grava em `batimentos` (coluna `origem`: `github`, `github-api` ou `vercel-cron`). Com `CRON_SECRET`, a rota só aceita quem manda o segredo |
| Variáveis locais | `.env.local` (fora do git); modelo em `.env.example` |

Segredos nunca entram no repositório nem no front: só a URL e a **publishable key** vão para o navegador.
A **secret key** (`SUPABASE_SECRET_KEY`, só no servidor: Vercel e `.env.local`) é usada num lugar só: o mestre criar o
acesso de um jogador e redefinir a senha dele (`lib/supabase/admin.ts`, decidido em 23 e 24/12). A senha do Postgres não é usada pelo app.

## Stack e convenções

- **Next.js 16.4.6** (App Router, Cache Components, `partialPrefetching`). Versão com mudanças grandes: leia
  `node_modules/next/dist/docs/` antes de usar uma API (ver `AGENTS.md`). `proxy.ts` substitui o middleware;
  `params`/`searchParams` são Promises; páginas que leem cookies ficam dentro de `<Suspense>`.
- **React 19** com React Compiler (evite `useMemo` desnecessário; hooks nunca depois de `return` condicional).
- **Tailwind 4 + shadcn/ui** (`base-nova`, sobre `@base-ui/react`). `cn` vem do pacote `cn`.
- **Estética das cartas e da ficha física (25/11):** fundo preto com um grão de papel bem fraco (`body::before` em
  `globals.css`); títulos em **Grenze Gotisch** (`font-heading`, a serifa condensada de gravura das cartas e da ficha
  física, em caixa normal, sem `uppercase`/`tracking`); rótulos pequenos em maiúsculas em **Belleza** (`font-rotulo`,
  como "TRAUMA" e "FORÇA"); texto em Cormorant Garamond. Iniciais soltas e numerais romanos **não** usam a Grenze
  (o "I" gótico parece um "D"): iniciais em `font-rotulo`, nível em `font-sans`. Cores da ficha do Canva.
- **Sigilo** (`components/Sigilo.tsx`): o símbolo das cartas, em SVG com `currentColor`; aparece no login, no topo e
  é o ícone do PWA (`scripts/icone-origem.svg`). `Divisor` é o "— ✤ —" entre seções; `Cantoneiras` são os cantos de
  gravura da ficha física; a utility `moldura-carta` faz a borda dupla das cartas.
- **Celular e PC (auditoria de 27/11, de 320 a 1920 px):** nada pode rolar para o lado nem ficar cortado com "…" em
  nenhuma largura (nomes longos quebram em até 2 linhas com `line-clamp-2`). Alvos de toque com pelo menos 44 px no
  celular: o `Button` e o `Input` do shadcn (`components/ui/`) têm `pointer-coarse:min-h-11` (em tela de toque nada fica
  abaixo de 44 px; no mouse continuam compactos), e os botões de − e + usam `pointer-coarse:size-11`. Na fonte gótica, "D" (de D100, D20) e numerais
  romanos saem em `font-sans`/`font-rotulo`, porque o D da Grenze parece "Đ". iPhone: `viewportFit: "cover"` e as
  margens seguras (`env(safe-area-inset-*)`) no `body` e no painel do dado. O topo e o conteúdo usam o mesmo
  `max-w-6xl`. No topo do mestre, no celular, Painel, Catálogo e Sair viram ícones.
  A Mesa é a única página larga: ela marca `data-largura="ampla"` e o layout (`group/pagina`) alarga o topo e o
  conteúdo para 1600 px; os cards ficam em 3 colunas a partir de `2xl` e o feed ao vivo fica ao lado já no tablet (`md`).
- **Ficha do jogador no celular (revisão de 23/12, a 320, 360, 375 e 393 px):** a barra presa no topo da ficha
  (`BarraFixa` em `Ficha.tsx`) mostra a vida e o PE o tempo todo e tem atalhos para a vida, o dado e as cartas (as
  seções têm `scroll-mt-16` para não ficarem debaixo dela); antes, com um pedido e o combate abertos, o dado ficava a
  mais de duas telas de rolagem. O lápis à direita abre a edição e, editando, a barra guarda o "Concluir". No celular o
  bônus do D20 fica no canto do círculo da especialização (ao lado do nome, em duas colunas, ele cortava
  "CONHECIMENTO" e "ADESTRAMENTO" com "…" a 360 px). Na lista de estados, os que não são o atual ficam em cinza
  legível, não apagados. O nome do personagem aparece uma vez só no cabeçalho.
- **Avisos e dano à mão (24/12):** quando há teste pedido ou é a vez do personagem, a barra presa ganha uma segunda
  linha ("Teste pedido", "É a sua vez!") que leva até lá, e o Android vibra quando o aviso chega (o iPhone não deixa um
  site vibrar). Essa leitura fica em `components/ficha/avisos.tsx`, que relê ao voltar para o app. A altura da barra é
  a variável `--barra`, usada no `scroll-mt` das seções. Durante o combate, o painel mostra o dano das armas logo
  abaixo do tiro: os itens equipados e os que não se equipam (o que o mestre ainda não marcou como arma). Cada arma é
  uma linha (nome e dado) e os botões de dano abrem ao toque.
- **Ordem da ficha no celular (24/12):** cabeçalho, **vida**, combate, estados (com Corrupção e Sinergia), atributos
  e as abas; a vida vem antes do combate porque é o que mais se olha e mexe na luta. O combate entra no meio de
  `Vitais.tsx` (`children`); em tela larga fica depois do bloco inteiro. "Manter a tela acesa" fica no fim, antes dos
  companheiros.
- **Menos rolagem e mais conforto (24/12):** os companheiros de mesa vão no fim da ficha e a dica de instalar é baixa,
  para o nome aparecer na primeira tela. No inventário cada item fica recolhido (nome, dano, quantidade, raridade e se
  está equipado) e abre ao toque; os abertos ficam em `Ficha.tsx`, porque o inventário é remontado quando o banco muda.
  A última aba aberta fica guardada no aparelho (`asm_aba_<personagem>`). Em "Digitar dano ou cura" o jogador tira ou
  soma vida de uma vez. "Manter a tela acesa" (`TelaAcesa.tsx`, só em tela de toque) usa o Wake Lock do navegador.
  A 320 px a barra presa também tem o atalho das cartas. Por contraste (mínimo de 4,5:1), o círculo de Mental usa um
  azul mais escuro, e o azul do Incomum, o roxo da Corrupção e o vermelho ficaram um pouco mais claros.
- **Ajustes de leitura e de combate (25/12):** os algarismos da Cormorant são alinhados por `font-feature-settings: "lnum"`
  no `html` (com `lining-nums`, o `tabular-nums` de um elemento apagaria). "Morrendo" escrito usa `morrendo-texto`; o
  vermelho escuro `morrendo` fica só na bandeira e na barra. Durante a luta a barra presa ganha o atalho do combate, e o
  painel mostra a última rolagem e explica o D6, o Defender e o Recuperar Foco em texto (nada depende de passar o
  mouse). Recuperar Foco desliga com o motivo (`motivoSemFoco` em `lib/estado.ts`, a mesma regra de `recuperar_foco`,
  que continua decidindo no banco: **quem mudar uma muda a outra**). Item sem imagem usa sempre `ImagemDoItem.tsx`. O
  topo fica numa linha só no celular: para o mestre, só o sigilo, sem o nome do RPG.
- Interface, código (nomes de funções e variáveis) e comentários **em português**.
- **Regras e permissões ficam no banco** (RLS, RPC, trigger), nunca só no front.

## Estrutura

- `app/` — `(auth)/entrar` e `(auth)/cadastro` (conta de mestre), `comecar` (mestre sem mesa cria a mesa; jogador sem ficha espera o mestre), `(mesa)/ficha`
  (ficha do jogador), `(mesa)/ficha/[id]`, `(mesa)/mesa` (painel do mestre ao vivo), `(mesa)/mesas`
  (trocar de mesa), `(mesa)/catalogo` (itens e cartas do mestre). `actions.ts` tem as server actions;
  `manifest.ts`, `icon.png` e `apple-icon.png` são do PWA.
- `components/ficha/` — blocos da ficha (`Cabecalho`, `Vitais`, `Atributos`, `Baralho`, `Inventario`,
  `Conhecimento`, `Anotacoes`, `EnganarMorte`, `MemoriasGracas`, `Travas`, `Companheiros`, `Pedidos`), `contexto.tsx`
  (salvar/sincronizar a ficha) e `rolador.tsx` (D100, Reforçar/Refazer, últimas rolagens).
- `components/mesa/` — `MesaAoVivo`, `PainelCombate` (ordem e vez), `AplicarDano`, `PedirTeste`, `EntregarItem`,
  `HistoricoAlteracoes`, `TrazerPersonagem`, `Memorial`, `NovoJogador` (o mestre cria a ficha e o acesso), `RedefinirSenha`. `components/combate.ts` tem o hook `useCombate`
  (Mesa e ficha); `components/ficha/Combate.tsx` é o painel de combate da ficha.
- `components/Sigilo.tsx`, `Divisor.tsx`, `Cantoneiras.tsx` — o símbolo do RPG, o ornamento entre seções e os cantos de gravura.
- `components/Estados.tsx` — esqueletos de carregamento (`EsqueletoFicha`, `EsqueletoMesa`, `EsqueletoLista`,
  `CarregandoTela`), `Vazio` (lista vazia) e `NaoEncontrado`. `TelaDeErro.tsx` (usada pelos `error.tsx`),
  `SemInternet.tsx` (faixa vermelha quando o aparelho fica offline) e `BotaoSair.tsx`.
  Novas telas devem usar esses componentes em vez de texto solto.
- `lib/` — `sessao.ts` (usuário, mesa aberta, papel), `ficha.ts`, `mesa.ts`, `conteudo.ts`
  (cartas/inventário/graças/catálogo + URLs assinadas), `imagem.ts` (compressão, envio e limpeza),
  `ficha-tipos.ts` (tipos e constantes), `usuario.ts` (regra do nome de usuário e o e-mail interno de cada um), `estado.ts` (Estável/Ferido/Instável/Morrendo e o efeito de cada um), `supabase/` (clientes; `admin.ts` é o da secret key, só no servidor;
  `nomeCanal()` gera nomes únicos de canal Realtime).
- `supabase/migrations/` — esquema em ordem (tabela abaixo). `supabase/diagnosticos/imagens.sql` é só leitura.
- `public/` — `sw.js` (service worker: mostra `offline.html` sem internet e guarda as imagens do RPG), `icones/`,
  `cartas/` (as 19 artes do Compêndio em WebP: `arquetipo-*.webp` e `trauma-*.webp`).
- `docs/design/DESIGN.md` — o design, as telas e o UI/UX, com capturas (dados fictícios), paleta e o que ficou para depois.
- `scripts/gerar-icones.mjs` — gera os ícones do PWA a partir de `scripts/icone-origem.svg`.

## Regras do jogo (confirmadas pelo usuário)

> **O sistema mudou (18/11/2026)** e o **Compêndio do Sistema é a fonte oficial**: quando uma ficha antiga disser
> outra coisa, vale o Compêndio. As regras completas e atuais estão em [`docs/SISTEMA.md`](docs/SISTEMA.md),
> resumidas do Compêndio do Sistema e das fichas novas. O app inteiro já segue o sistema novo (Fases A a D: ficha,
> cartas, inventário e combate).

- **Características e especializações:** Vigor (Força, Movimento, Furtividade, Resistência), Mental (Vasculhar,
  Percepção, Conhecimento, Atirar, Criar), Social (Lábia, Intimidação, Adestramento, Sorte, Presença). O valor de
  Vigor/Mental/Social fica em `personagens.vigor|mental|social` e **o mestre digita** (ainda não há fórmula).
- **D100 (`rolar_d100`):** na característica; sucesso quando `resultado <= valor` (empate é sucesso, decisão do usuário).
- **D20 (`rolar_d20`):** na especialização; o app soma `atributos.bonus` e mostra o total. **O mestre julga** no feed da
  Mesa com ✓/✗ (`julgar_rolagem`, grava `rolagens.veredito`; tocar de novo desfaz) e o jogador vê "Passou/Não passou".
- **Pedir teste (29/11):** o mestre pede a um ou mais personagens um D20 de especialização (com ou sem CD) ou um D100 de
  característica (`pedir_teste`, tabela `pedidos_teste`). O pedido aparece no topo da ficha e o jogador rola
  (`responder_pedido`, usa o Reforçar armado). **Com CD, o veredito sai na hora: total ≥ CD passa (empate passa, como
  no D100)**. A CD pode ser **secreta** (o mestre marca): fica em `pedidos_cd_secreta`, que só o mestre lê, e o jogador
  vê só o veredito. O Refazer recalcula o veredito pela CD; num D20 julgado à mão, o Refazer zera o veredito.
- **Reforçar (−1 PE):** declarado antes de rolar; 2 dados (D100 vale o menor, D20 vale o maior).
- **Refazer (−2 PE):** sem limite enquanto houver PE; repete no mesmo dado e modo.
- **Estados da vida (`lib/estado.ts`):** Morrendo em 0; Instável abaixo de `limiar_instavel` (de cada ficha); Ferido
  abaixo de `limiar_ferido`; senão Estável. **O mestre muda o limite de Ferido por ficha** (pedido do mestre, 23/12,
  no lugar da decisão anterior de Ferido sempre automático): `personagens.limiar_ferido` nulo = abaixo de 50% da vida
  máxima (acompanha se a vida máxima mudar); com número, vale o número, até "Voltar à metade". Só o mestre muda
  (gatilho `travar_limiar_ferido`) e o Recuperar Foco usa o mesmo limite.
- **Congelamento:** passou de `limite_congelado` (de cada ficha), o personagem congela no frio.
- **Sinergia = Nível Cósmico (pedido do mestre, 23/12):** é um número só. A ficha nasce com a Sinergia igual ao nível,
  subir ou descer de nível soma a diferença, ganhos (teste de Sinergia, só em combate) e gastos mexem nele, e quando o
  mestre **encerra o combate** a Sinergia de todos da mesa volta ao nível. Quem faz isso é o banco (gatilho
  `travas_sinergia_do_nivel` e `definir_combate`; `nivel_numero` lê "II" ou "2" e recusa o resto). A ficha mostra
  "do Nível: N" quando o número está diferente. Fora do combate do app nada volta sozinho: ajusta-se no − e +.
- **Proteção e raça:** Proteção é a coluna `defesa`; raça (Errante, Pálido,
  Sanguíneo) e os limites só o mestre muda.
- **Cartas (`cartas.tipo`):** arquétipo (**até 3** por personagem), trauma (ativar custa **5 PE**), habilidade única
  (**1** por personagem) e caminho (habilidade de Caminho, com `caminho` e `nivel`, paga em **Sinergia**). Os limites
  ficam no trigger `limite_do_baralho`. Custos em `custo_pe` e `custo_sinergia`; o texto vale o do Compêndio.
- **Usar uma carta (`usar_carta`):** o botão "Usar" aparece nas cartas com custo; dois toques (confirmar), cobra PE
  e/ou Sinergia e avisa a Mesa ao vivo (tabela `usos_carta`). Descontos (ex.: O Inocente) o mestre ajusta à mão.
- **Caminho da ficha:** Amor, Revolta ou Absurdo (`personagens.caminho`); só o mestre muda (aprende-se com quem já tem).
- **Combate (Fase D):** a mesa entra em combate pelo mestre (`definir_combate`). Cada personagem fica no **Grupo A ou B**
  (`mesa_personagens.grupo`, `definir_grupo`, só o mestre). A ordem sai do banco (`sequencia_do_combate`):
  Inimigo → 1º do A → Inimigo → 1º do B → …; **O Herói** vai primeiro no seu grupo. O mestre passa a vez
  (`avancar_vez`, também volta); no fim da sequência começa a rodada seguinte. A ficha mostra o grupo e
  "É a sua vez!" ao vivo (`estado_do_combate`, decidido em 26/11). A vez guarda **de quem** é
  (`campanhas.combate_vez_de` + `combate_vez_inimigo`, posição calculada por `vez_atual`): se alguém morre, troca de
  grupo ou sai no meio do combate, a vez continua com a mesma pessoa. "Começar" não zera um combate em andamento;
  "Encerrar" pede confirmação. Quem morre sai do grupo (trigger `morte_sai_do_combate`).
- **Tiro (`rolar_tiro`):** D8 (1 cabeça = crítico, 2 torso, 3-4 braços, 5-6 pernas = desvantagem no dano, 7-8 erro) ou
  D6 (atirador focado/arma avançada, sem erro). Dá para Refazer. A tabela fica em `lib/combate.ts`.
- **Dano (`rolar_dano`):** rola o dado do item ("2D10", "D15", "D6+3"): normal, desvantagem (rola duas vezes, vale o
  menor) ou crítico (máximo). O dano não se refaz. Os botões (`components/ficha/Dano.tsx`) ficam no item do inventário
  e, durante o combate, no painel de combate.
- **Defender:** atalho para o D20 de Resistência. **Aplicar dano (`aplicar_dano`, mestre):** Defendeu corta pela metade
  (para baixo), a Proteção desconta (a não ser que esteja vulnerável), Instável com qualquer dano vai a 0, Morrendo
  não mexe na vida (o app avisa que é morte definitiva; o mestre usa "Morreu"). Decidido em 26/11.
- **Animação do dado (26/11):** enquanto o banco sorteia, o painel de resultado mostra o dado chacoalhando com
  números da faixa dele (`DadoGirando` em `rolador.tsx`), por no mínimo 0,65 s; depois o número cai com um impacto
  (`animate-revelar`). O resultado só entra nas últimas rolagens quando o dado para. Quem pediu menos movimento no
  aparelho vê o resultado direto (`motion-safe:` e `menosMovimento()`). Na Mesa, rolagens e cartas novas deslizam
  para dentro do feed (`animate-entrar`). As animações ficam no `@theme` de `globals.css`.
  **O painel do resultado fecha sozinho (23/12):** depois de 12 s, porque no celular ele cobre o fim da tela; o
  resultado continua nas últimas rolagens. Um D20 que ainda espera o veredito do mestre fica 30 s e, se fechar antes,
  o painel reabre quando o veredito chega.
- **Recuperar Foco (`recuperar_foco`):** +2 PE (até o máximo); só Estável; **O Órfão** também quando Ferido; Instável e
  Morrendo não. Aparece na Mesa como ação (`usos_carta.tipo = 'acao'`, custo negativo = ganho). Decidido em 26/11.
- **Dentes:** moeda principal do RPG.
- **Inventário:** **um só, com um total de espaços por ficha** (`personagens.espacos`, padrão 7; só o mestre muda).
  Qualquer item ocupa qualquer espaço, não importa a raridade (pedido do mestre, 23/12, no lugar dos espaços por
  raridade de 25/11: com 6 espaços podem ser os 6 únicos). Raridades: Comum (branco), Incomum (azul), Único (roxo),
  agora só do item. Itens iguais empilham no mesmo espaço; `entregar_item` recusa item novo com o inventário cheio.
  Se o mestre baixar o total, nada some. As colunas `espacos_comum|incomum|unico` ficaram no banco, sem uso.
- **Itens:** nome, raridade, **dano** (`dano`, ex.: "2D10"), bônus (`efeito`, ex.: "+6 de Resistência"), descrição e
  **criador** (`criador`).
- **Itens equipados e efeitos (pedido do mestre, 23/12):** cada personagem tem **3 espaços "Equipado": arma, armadura
  e acessório**. O mestre escolhe no Catálogo o espaço de cada item (é assim que se decide onde vai um escudo) e o que ele
  soma; **o jogador equipa os próprios itens** (o mestre também). O item só muda a ficha enquanto equipado e com
  quantidade acima de 0; **carta** (arquétipo, habilidade…) muda enquanto estiver na ficha, sem equipar.
  Soma em: Proteção, Vida máx., PE máx., Vigor, Mental, Social e bônus de D20 (`bonus_ficha`). O efeito entra no
  próprio número da ficha e o banco guarda quanto somou (`personagens.bonus_aplicado`), então ao guardar sai
  exatamente isso e o que o mestre digitou à mão continua; rolagens, dano e travas não mudaram. Vida e PE atuais não
  sobem ao equipar. Efeito com condição (ex.: "contra mortos-vivos") segue só como texto. Os arquétipos do Compêndio já
  vêm com os números que o texto da carta diz (Criador, Rebelde, Bobo da Corte, Explorador, Órfão: +2 no D20; Amante:
  +15 Social); o +1 Conhecimento do Sábio é um conhecimento a mais, não um bônus.
- **Memórias de arma (`memorias_item`):** cada uma tem nome, descrição e efeito, escritos pelo mestre no Catálogo.
  Limite pela raridade: **Comum 1, Incomum 3, Único 5** (`max_memorias_da_raridade`). **As estrelas ★ são as memórias**
  (confirmado em 25/11): acesas = desbloqueadas na ficha (`inventario.memorias_desbloqueadas`). O jogador só lê o texto
  depois que o mestre desbloqueia. Desde a migration `20261223010000`, é o banco que garante isso: o jogador recebe só
  os itens do próprio inventário e só as memórias desbloqueadas (antes a tela escondia, mas os dados iam junto).
- **Conhecimento:** lista fixa de 16 áreas; as dominantes ficam em destaque.
- **Anotações (pedido em 25/12):** aba "Anotações" na ficha, com várias notas (título e texto, até 100 por ficha), tabela
  `anotacoes`. **Só o dono da ficha escreve; o mestre das mesas dela só lê** (o banco garante) e os outros jogadores não
  veem nada; a tela avisa o jogador de que o mestre lê. No memorial, só leitura. Salva sozinha 0,8 s depois da última
  letra; o que não foi salvo fica guardado fora da aba e é reenviado (`components/ficha/Anotacoes.tsx`).
- **Enganar a morte:** não é de todos os personagens (corrigido pelo usuário em 25/12): vem de carta (ex.: Agraciado, do
  Ivan). O bloco só aparece na ficha que tem uma carta com "engana a morte" escrito nos efeitos; fica riscado depois de
  usado, e só o mestre devolve.

## Decisões de funcionamento

- **Quem cria o acesso do jogador é o mestre (decidido em 23/12):** a ficha nasce primeiro, pelas mãos do mestre, e
  depois ele passa o acesso para o jogador. Na Mesa, "Novo jogador" pede nome do personagem, nome do jogador, usuário e
  senha: o servidor cria a conta com a secret key (`criarAcessoDoJogador` em `app/actions.ts`, já confirmada),
  grava em `profiles.criado_por` qual mestre criou e chama `criar_ficha_para` com a sessão do mestre (é o
  banco que confere se ele é o mestre da mesa). Se a ficha não nascer, a conta é apagada. A senha aparece uma vez, para
  copiar e passar ao jogador. Quem já tem acesso e ficou sem ficha (personagem no memorial) ganha só a ficha nova, na
  aba "Já tem acesso". O jogador **não** cria a própria ficha (não há política de insert em `personagens`) nem entra
  por código de convite (`entrar_campanha` foi apagada; a coluna `campanhas.codigo_convite` ficou no banco, sem uso).
  `/cadastro` é só para quem vai mestrar: conta criada ali só cria mesa. O jogador sem ficha vê em `/comecar` o aviso
  de que o mestre vai criar a ficha.
- **Login por usuário e senha, sem e-mail (decidido em 23/12):** ninguém digita e-mail. O Supabase Auth só conhece
  e-mail, então cada usuário vira um e-mail interno que ninguém vê e que nunca recebe mensagem
  (`baku` → `baku@usuario.asilentmachine.invalid`; a regra fica em `lib/usuario.ts`). Usuário: de 3 a 20 letras
  minúsculas ou números, com ponto, hífen e _ só no meio; maiúsculas viram minúsculas. Não pode repetir (é o Auth que
  recusa o e-mail interno repetido). Vale para o jogador ("Novo jogador") e para o mestre (`/cadastro`). **As contas
  antigas, criadas com e-mail, continuam entrando:** quem digita um "@" no campo Usuário é tratado como e-mail. O
  "Confirm email" do Supabase precisa ficar **desligado** (o e-mail interno não recebe a confirmação). No painel do
  Supabase (Authentication → Users), o usuário aparece como esse e-mail interno. Sem e-mail não há "esqueci a senha"
  por mensagem: quem redefine é o mestre.
- **Redefinir a senha (pedido em 24/12):** na Mesa, "Redefinir senha": o mestre escolhe o jogador, digita a senha nova e
  passa para ele. Quem decide se pode é o banco (`pode_redefinir_senha`, perguntado com a sessão do mestre; só depois a
  secret key troca): a conta que este mestre criou, ou a conta antiga (sem `criado_por`) com ficha numa mesa dele e sem
  mesa nem ficha com outro mestre. **Nunca a conta de quem é mestre.** O e-mail das contas antigas não é mostrado.
  Junto, **o dono de uma ficha não muda** (gatilho `travar_dono`): o mestre conseguia trocar `dono_id` pela API e pôr a
  conta de outra pessoa na mesa dele.
- **Várias mesas:** o mestre pode ter várias. Cada jogador tem **um** personagem vivo, e a mesma ficha pode estar
  em várias mesas ao mesmo tempo (`mesa_personagens`); `personagens.campanha_id` é só a mesa de origem.
  A mesa aberta fica no cookie `grimorio_mesa` e o papel (mestre/player) vale para ela.
  O mestre traz fichas de outras mesas dele (`importar_personagem`) e tira (`remover_da_mesa`).
- **Catálogo:** itens e cartas são do mestre (`mestre_id`) e valem em todas as mesas dele. Os 12 arquétipos e os
  7 traumas do Compêndio entram sozinhos no catálogo de cada mestre (`semear_cartas_do_compendio`: na migration da
  Fase B e, para mestre novo, ao criar a primeira mesa). Carta antiga com o mesmo nome (ou "Trauma de X") ganha a arte,
  o custo e o texto do Compêndio.
- **Artes das cartas (decidido em 25/11):** ficam **embutidas no app** em `public/cartas/` (públicas, como qualquer
  arquivo do site). A coluna `cartas.arte` aponta para o arquivo; uma imagem enviada pelo mestre fica no lugar dela.
- **Morte:** o mestre registra (`matar_personagem`, epitáfio opcional); a ficha vai para o memorial, fica só
  leitura e pode voltar (`reviver_personagem`). O jogador sai das mesas e, para voltar, o mestre cria a próxima ficha dele ("Novo jogador" → "Já tem acesso"; o usuário e a senha são os mesmos).
- **Imagens:** só o mestre envia, troca e apaga (retratos, itens, cartas); jogadores só veem. Tudo vira WebP
  de ~150 KB / 800 px no navegador. Bucket privado `imagens`, URLs assinadas de 7 dias.
  O `sw.js` guarda cada imagem no aparelho pelo caminho, sem o token (até 300; cada envio tem nome novo,
  então nunca fica uma versão velha). O botão Sair apaga esse cache. O CSP do `sw.js` (`next.config.ts`)
  libera `connect-src` para a URL do Supabase.
  Nas políticas do Storage, leia o caminho com `string_to_array` (como `retrato_personagem()`), não com
  `storage.foldername()` dentro de funções — isso já causou erro de RLS.
- **Mesa ao vivo (auditoria de 27/11):** o −/+ de vida espera 0,5 s e manda a **diferença** (`ajustar_vida`), então um
  Dano no meio não é apagado; ao sair da Mesa ou ocultar a aba, o que estava esperando é salvo na hora. A Mesa remonta
  a cada carga do servidor (`carregadoEm` é a `key`) e recarrega tudo quando a conexão volta (`online`, Realtime
  reconectado) ou depois de 30 s com a aba oculta. Erro do banco vai para a tela de erro (não parece mesa vazia).
  Horários em `America/Sao_Paulo` (o servidor está em UTC).
- **Gastar PE** só por RPC (`security definer` + `set_config('grimorio.rpc','on',true)`), por causa do trigger de travas.
- **PWA:** instalável no celular; o ícone é o sigilo dourado das cartas (gerado por `scripts/gerar-icones.mjs`).

## Migrations

O usuário roda cada migration no **SQL Editor do Supabase** antes do push do código que depende dela.

| Migration | O que faz | Rodada no Supabase? |
|---|---|---|
| `20261030000000_esquema_inicial` | Tabelas, RLS, RPCs, Storage | sim |
| `20261030010000_moeda_dentes` | Coluna `dentes` | sim |
| `20261030020000_regras_d100` | Regras do D100, Reforçar/Refazer | sim |
| `20261030030000_fase4` | Realtime de cartas/graças, Enganar a morte, log do inventário, limite de memórias | sim |
| `20261030040000_colegas` | `colegas_da_mesa` | sim |
| `20261030050000_varias_mesas` | `mesa_personagens`, catálogo do mestre, importar/remover | sim |
| `20261030060000_fecha_anon` | Fecha `mesa_personagens` para quem não está logado | sim |
| `20261030070000_morte` | Morte, memorial, reviver | sim |
| `20261030080000_retratos` | Só o mestre envia retratos | sim |
| `20261030090000_retratos_passo_a_passo` | Correção das regras de retrato | sim |
| `20261030100000_limpeza_imagens` | Bucket aceita só WebP até 1 MB; fila e limpeza de imagens sem uso | não valeu (o editor cortou o script); substituída pela `20261223070000` |
| `20261124000000_manter_vivo` | Tabela `batimentos` e RPC `manter_vivo` (aberta a anon) para o Supabase não pausar | sim |
| `20261125000000_sistema_fase_a` | Sistema novo na ficha: Vigor, Criar, características, bônus de D20, `rolar_d100` na característica, `rolar_d20`, limiares por ficha, Sinergia, raça | sim |
| `20261126000000_sistema_fase_b` | Cartas do sistema novo: tipo caminho (era revolta), custos em PE/Sinergia, arte, 19 cartas do Compêndio no catálogo, limites do baralho, `usar_carta` e `usos_carta`, Caminho da ficha só pelo mestre | sim |
| `20261127000000_sistema_fase_c` | Inventário do sistema novo: dano e criador nos itens, `memorias_item` (nome/descrição/efeito), limite de memórias pela raridade, espaços por raridade e por ficha, `entregar_item` por raridade | sim |
| `20261128000000_sistema_fase_d` | Combate: grupos A/B, estado do combate na mesa (rodada, vez) e a sequência no banco, `rolar_tiro`, `rolar_dano`, Refazer do tiro, `recuperar_foco`, `aplicar_dano`; rolagens aceitam tiro e dano | sim |
| `20261129000000_mesa_correcoes` | Auditoria da Mesa: a vez guarda a pessoa (`combate_vez_de`, `vez_atual`, `marcar_vez`), "Começar" não zera combate em andamento, morte sai do grupo, `ajustar_vida` (−/+ por diferença) | sim |
| `20261130000000_testes_d20` | Julgar o D20 (`rolagens.veredito`, `julgar_rolagem`) e pedir teste com CD visível ou secreta (`pedidos_teste`, `pedidos_cd_secreta`, `pedir_teste`, `responder_pedido`, `cancelar_pedido`); Refazer recalcula o veredito | sim |
| `20261223000000_mestre_cria_acesso` | O mestre cria o acesso e a ficha do jogador: `profiles.criado_por` (só o servidor grava; cada um só muda o próprio nome), `criar_ficha_para`; sai a política "criar ficha" e a função `entrar_campanha` | sim |
| `20261223010000_retrato_e_memorias` | Só o mestre muda o retrato (gatilho próprio `travar_retrato`); o jogador lê só os itens do inventário dele e só as memórias desbloqueadas | sim |
| `20261223020000_limiar_ferido` | Coluna `limiar_ferido` (só o mestre muda); `recuperar_foco` usa o mesmo limite. Rodar **antes** de publicar o app | sim |
| `20261223030000_sinergia_do_nivel` | Sinergia acompanha o Nível Cósmico (nasce igual, sobe junto, volta ao encerrar o combate) e acerta as fichas existentes. Rodar **antes** de publicar o app | sim |
| `20261223040000_itens_equipados` | Espaço do item (arma, armadura, acessório), efeitos em itens e cartas, equipar, soma na ficha e números dos arquétipos. Rodar **antes** de publicar o app | sim |
| `20261223050000_inventario_unico` | Coluna `espacos` (total; só o mestre muda), que começa com a soma dos três; `entregar_item` conta o total e trava a ficha. Rodar **antes** de publicar o app | sim |
| `20261223060000_perfis_e_catalogo` | Fecha os vazamentos da sessão simulada: cada um lê só o próprio perfil, o de quem está numa mesa com ele e (o mestre) o dos jogadores que criou ou que têm ficha numa mesa dele (`pode_ver_perfil`); o jogador lê só as cartas do próprio baralho e só as imagens dos itens do inventário e das cartas do baralho dele (`pode_ver_catalogo` pelo caminho inteiro); a regra antiga da pasta da mesa vale só para retratos | sim |
| `20261223070000_limpeza_imagens_de_novo` | Reinstala a limpeza de imagens (a de 30/10 não estava no banco de produção): fila `imagens_descartadas`, `imagens_para_apagar`, `pode_descartar_imagem`, gatilho ao apagar mesa e o limite do bucket (só WebP até 1 MB). Pode rodar mais de uma vez; termina com uma conferência de 8 linhas "ok" | sim (8 de 8 "ok" em 23/12) |
| `20261224000000_redefinir_senha` | `pode_redefinir_senha` (quem o mestre pode trocar a senha) e gatilho `travar_dono` (o dono e a mesa de origem da ficha não mudam). Pode rodar mais de uma vez; termina com 2 linhas "ok". Rodar **antes** de publicar o app | sim |
| `20261225000000_anotacoes` | Tabela `anotacoes` (o dono da ficha escreve, o mestre só lê), `pode_escrever_anotacao` e o gatilho das datas e do limite de 100. Pode rodar mais de uma vez; termina com 6 linhas "ok". Rodar **antes** de publicar o app | sim |

## Estado atual

**No ar:** fases 0 a 4 do plano, visual da ficha do Canva, colegas de mesa, várias mesas,
morte e memorial, só o mestre envia imagens, mestre remove itens dos jogadores, layout de celular revisado, PWA,
limite do bucket (só WebP até 1 MB) e limpeza automática das imagens sem uso (`apagarImagensSemUso()` em
`lib/imagem.ts`, roda quando o mestre abre a Mesa ou o Catálogo e só pega imagens com mais de 1 hora),
funções da Vercel em São Paulo, imagens guardadas no celular pelo service worker, e telas de carregamento
(esqueletos), erro, página não encontrada, listas vazias e aviso de sem internet. **Fase A do sistema novo**
(a ficha): Vigor/Mental/Social com D100, especializações com D20 e bônus, quatro estados de vida, Sinergia,
raça e limites por ficha. As fichas antigas foram convertidas: as características começaram pela média das
especializações e Criar entrou com 0 — **o mestre precisa conferir e ajustar esses valores**. **Fase B** (cartas):
as 19 cartas do Compêndio com arte no catálogo de cada mestre, custos em PE/Sinergia com o botão Usar e aviso na
Mesa, limites do baralho e Caminho da ficha escolhido pelo mestre. **Fase C** (inventário): espaços por raridade em
cada ficha, dano e criador nos itens, memórias de arma com nome/história/efeito e as estrelas ★. **Visual** das cartas
e fichas (Grenze Gotisch, Belleza, sigilo, molduras). **Fase D** (combate): grupos A/B, vez controlada pelo mestre
e vista ao vivo na ficha, tiro D8/D6, dano das armas, Defender, Recuperar Foco e aplicar dano com a conta. **Testes (29/11):** o mestre julga
o D20 com ✓/✗ e pede testes com CD visível ou secreta.

**No ar desde 23/12: o mestre cria o acesso do jogador.** A `SUPABASE_SECRET_KEY` está na Vercel e a migration
`20261223000000_mestre_cria_acesso` foi rodada no mesmo dia. Ainda falta o teste com um mestre logado (lista abaixo).
Para rodar o app local, a `SUPABASE_SECRET_KEY` também precisa estar no `.env.local` (secret key do Supabase, em
Project Settings → API Keys). As funcionalidades sugeridas que faltam estão em Pendências.

**Sessão simulada (23/12):** as 19 migrations num Postgres local que imita o Supabase (sem Docker), com o mestre e cinco
jogadores, cada um na própria conexão. Regras, permissões, corridas de PE e combate passaram; as duas falhas sérias
viraram a migration acima. Não cobre telas, login nem tempo real.

**Lição (23/12):** a regra "só o mestre troca o retrato" sumiu em 25/11, quando a Fase A reescreveu `aplicar_travas`
a partir de uma versão antiga. Quem reescrever essa função parte da última versão dela; regra nova de um campo só
pode ir em gatilho próprio.

**Lição (23/12):** a migration `limpeza_imagens` (30/10) estava marcada como rodada, mas a tabela e as funções dela
não existiam no banco: a Mesa recebia 404 de `imagens_para_apagar` e as imagens sem uso nunca foram apagadas. A causa:
o SQL Editor do Supabase corta o script dentro de uma função que tenha um array vazio escrito com colchetes
(`array` + `[]` + `::text[]`) e dá "unterminated dollar-quoted string". Escreva o vazio como `'{}'::text[]` e evite
`array(select ...)` (use `coalesce((select array_agg(...)), '{}')`). Migrations novas terminam com uma conferência
(`select` com "ok" por item) para o mestre ver que tudo ficou no banco.
Em 25/12 o banco de produção inteiro foi conferido contra as migrations: pela API (49 funções, 19 tabelas e 47
colunas) e por uma consulta só de leitura no SQL Editor (29 gatilhos, 44 regras de acesso, RLS ligado nas 19 tabelas e
14 funções), tudo presente.

**Lição (24/11):** o Supabase pausou entre 16 e 19/11 mesmo com o keep-alive antigo, porque a consulta recebia
"sem permissão" e isso não contou como uso. O batimento precisa ser uma operação que dá certo (hoje, uma escrita).
`CRON_SECRET` já está criada na Vercel (Production).

**Queda (12/2026):** o projeto do Supabase saiu do ar entre 2 e 4/12 (o endereço deixou de existir no DNS) mesmo com
o batimento de 2/12 dando certo, então não foi a pausa por 7 dias sem uso; o mestre restaurou pelo painel em 10/12.
O ping passou a ser de 6 em 6 horas. Se o keep-alive do GitHub falhar com `Could not resolve host`, abra o painel do Supabase.

**Lição (24/11):** com a 16.4.3, o Next.js passou a parar o build com `SecurityFatalError` (avisos de segurança) e o
deploy da Vercel falhou. Atualizado para 16.4.6. Se um deploy falhar do nada, rode `npm run build` local e procure esse erro.

**Ainda não testado logado:**
- Anotações: o jogador escreve uma nota, o mestre a lê pela ficha dele e um colega não vê (testado num Postgres local e na
  tela com um banco simulado).
- Num celular de verdade, com o mestre do outro lado: o aviso de teste pedido e de "É a sua vez!" chegando com a ficha
  rolada, a vibração no Android, os avisos depois de bloquear e desbloquear a tela, e o dano pelo painel de combate.
- Num celular de verdade: "Manter a tela acesa" (no iPhone instalado, só em versões recentes do iOS), o teclado de
  números em "Digitar dano ou cura" e a aba lembrada depois de fechar e abrir o app.
- Redefinir a senha: trocar a de um jogador e ele entrar com a nova, e a de uma conta antiga.
- Os colegas da mesa com o nome, depois da migration `perfis_e_catalogo` (o resto dela foi testado logado em 23/12:
  nomes na Mesa e no memorial, e o jogador vendo só a carta, o item e a imagem dele, também direto pela API).
- O acesso criado pelo mestre: "Novo jogador" na Mesa (a ficha aparece na mesa e o jogador entra com o usuário e a
  senha), usuário repetido (deve recusar sem criar nada), usuário digitado com maiúscula (deve entrar igual), uma conta
  antiga entrando com o e-mail no campo Usuário, `/cadastro` com usuário, ficha nova para quem está no memorial ("Já tem acesso"), a
  tela do jogador sem ficha em `/comecar` e `/cadastro` criando só conta de mestre.
- A ficha no celular depois da revisão de 23/12 (conferida com um personagem fictício, fora do banco de verdade): os
  atalhos da barra do topo, o painel do dado fechando sozinho e, principalmente, o painel reabrindo quando o mestre
  julga um D20 (depende do tempo real, que não deu para simular).
- A limpeza de imagens (confira se uma imagem trocada some do Storage depois de 1 hora, ao abrir a Mesa como mestre).
- As imagens guardadas no celular (na segunda abertura da ficha, as imagens aparecem na hora, sem baixar de novo).
- A Fase A: D100 numa característica, D20 numa especialização (com bônus), Reforçar/Refazer nos dois dados,
  e o mestre editando características, bônus, limiar de Instável, limite de congelamento e raça.
- Pedir teste: pedir um D20 com CD visível e outro com CD secreta, o jogador rolar pelo aviso da ficha (o veredito
  aparece para os dois), julgar um D20 livre com ✓/✗ e cancelar um pedido.
- A Fase D: começar um combate na Mesa, pôr cada um no Grupo A/B, passar a vez (a ficha do jogador mostra
  "É a sua vez!" ao vivo), atirar D8/D6, rolar o dano de uma arma, Recuperar Foco e aplicar dano com Defender.
- A Fase C: entregar itens até encher o inventário (deve recusar), mudar o total de espaços como mestre, escrever as
  memórias de uma arma no Catálogo e desbloquear na ficha (o texto aparece, a estrela acende).
- A Fase B: as 19 cartas no Catálogo com arte, dar o 4º arquétipo (deve recusar), "Usar" num trauma (−5 PE) e
  numa carta de Caminho (−Sinergia), o aviso na Mesa ao vivo e o Caminho no cabeçalho.
- A ficha e a Mesa mais rápidas com as funções em São Paulo (medir na aba Rede do navegador).

## Pendências

**Adaptar o app ao sistema novo** (`docs/SISTEMA.md`), em fases:
- **A — Ficha:** no ar desde 25/11 (ver Regras do jogo).
- **B — Cartas:** no ar desde 25/11 (ver Regras do jogo).
- **C — Inventário:** no ar desde 25/11 (ver Regras do jogo).
- **D — Combate na Mesa:** no ar desde 26/11 (ver Regras do jogo).

**Achados da sessão simulada (23/12)**
- ~~Qualquer conta nova lista o nome de todos os perfis~~ e ~~o jogador lê o catálogo de cartas e as imagens de itens e
  cartas que não tem~~: corrigidos na migration `20261223060000_perfis_e_catalogo` (testada num Postgres local com o
  mestre, dois jogadores, um jogador de outra mesa e uma conta solta) e rodada no Supabase em 23/12.

**Pedidos do mestre que está testando (23/12)**
- ~~Mudar os limites de Estável, Ferido e Instável~~ (feito: Ferido editável; Instável já era; Estável é o que sobra).
- ~~Sinergia ligada ao Nível Cósmico~~ (feito: volta ao nível quando o combate acaba). O jogador ainda muda o próprio nível (e com ele a Sinergia); sugestão não decidida:
  só o mestre mudar.
- ~~Itens, arquétipos e habilidade única alterando atributos sozinhos~~ (feito: ver "Itens equipados e efeitos").
  Depois de publicado, o mestre preenche no Catálogo o espaço e os efeitos de
  cada item, e **tira da ficha o que já tinha somado à mão**, para não contar duas vezes.
- ~~Um inventário só, editando apenas quantos espaços tem~~ (feito: ver "Inventário").

**Dependem do mestre / da mesa**
- Se o RPG tiver um símbolo oficial diferente do sigilo das cartas: trocar `scripts/icone-origem.svg` e `components/Sigilo.tsx`
  e rodar `node scripts/gerar-icones.mjs`.
- Artes: retratos, imagens dos itens e das cartas que não são do Compêndio (o mestre sobe pelo Catálogo e por "Trocar foto").
- Cadastro do Ivan: cartas Agraciado (habilidade única) e Incerteza Biológica (Caminho da Revolta, I, 1 Sinergia);
  itens Arma de Pressão (Comum, D10, criada por Lucius Francis) e Ossos Pequenos (+6 de dano de fragmento).
- Conferir o total de espaços de cada ficha (começa em 7) e escrever as memórias das armas
  (ex.: Corte Seco do Baku). O Cuidador, O Órfão e Abandono já vêm do Compêndio.
- Habilidades de Caminho que faltam texto (Proteção de Placebo) e os efeitos do Destinatário.

**Testes do usuário**
- Instalar o PWA num Android e num iPhone de verdade.

**Funcionalidades sugeridas pela auditoria da Mesa (27/11), em ordem de valor**
- ~~Julgar o D20 e pedir teste com CD~~ (feito em 29/11).
- Inimigos de verdade no combate (nome, vida, Proteção; dano neles; nome na ordem).
- Efeitos que duram rodadas (Vulnerável, Indefeso, Rigidez, Injustiça, marca da Humilhação), que somem sozinhos.
- −/+ de PE, Sinergia, Corrupção e Congelamento no card; ações para todos (Frio +1, Descanso — confirmar a regra).
- Curar (com O Cuidador: +5 e +2 PE); Subir de Nível Cósmico; Briga 1v1; dar dentes pela Mesa;
  O Cuidador vê a vida dos colegas na ficha.
- Defeitos menores que ficaram: nomes "?" de quem saiu, foco ao fechar o Dano, nomes repetidos em "Entregar item",
  "N itens" conta espaços, `aria-live` do histórico, fechar a aba no mesmo instante de um clique de vida.

**Melhorias opcionais**
- Testes automatizados dos fluxos principais (login, ficha, D100, mesa).

**Técnicas, sem pressa**
- Tipos gerados do banco (`lib/tipos.ts`) — precisa do token do Supabase CLI.
- Dar um nome de usuário às contas antigas (hoje elas entram com o e-mail no campo Usuário).
- Remoção de item ao vivo: o jogador com a ficha aberta só vê ao voltar para a aba ou recarregar.
- Opcional: domínio melhor na Vercel (e atualizar a Site URL no Supabase depois).

## Como o trabalho anda

1. O usuário pede; mudanças com migration param para ele rodar no SQL Editor do Supabase e avisar.
2. Conferir com `npx tsc --noEmit`, `npx eslint` e `npm run build` (se o build acusar tipos órfãos, apague `.next/dev`).
3. Commit e push no `main` só quando o usuário aprovar ("commit e push"); a Vercel publica sozinha.
4. Atualizar este arquivo no mesmo commit.
