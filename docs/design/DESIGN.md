# A Silent Machine: design, telas e UX

> Estado do app em 25/12/2026. As regras do jogo estão em [`docs/SISTEMA.md`](https://github.com/ghzpro034/RPG-sistema/blob/main/docs/SISTEMA.md) e o estado do projeto em
> [`CONTEXTO.md`](https://github.com/ghzpro034/RPG-sistema/blob/main/CONTEXTO.md). As capturas usam personagens inventados.

A Silent Machine é um app web de fichas para uma mesa de RPG. O **jogador** abre a própria ficha, quase sempre no
**celular**. O **mestre** acompanha todas as fichas, as rolagens e o combate ao vivo, quase sempre no **notebook**.
A aparência vem das cartas e da ficha física do RPG: fundo preto, dourado, letra de gravura e molduras.

1. [Princípios](#1-princípios)
2. [Identidade visual](#2-identidade-visual)
3. [Mapa de telas](#3-mapa-de-telas)
4. [Telas de entrada](#4-telas-de-entrada)
5. [Ficha do jogador](#5-ficha-do-jogador)
6. [Telas do mestre](#6-telas-do-mestre)
7. [Componentes](#7-componentes)
8. [Padrões de interação](#8-padrões-de-interação)
9. [Celular, PC e app instalado](#9-celular-pc-e-app-instalado)
10. [Acessibilidade](#10-acessibilidade)
11. [Pontos a melhorar](#11-pontos-a-melhorar)

---

## 1. Princípios

| Princípio | Como aparece no app |
|---|---|
| O que muda na luta fica à mão | Vida e PE ficam presos no topo da ficha; a vida vem antes do combate |
| Um toque para o que é comum, dois para o que não volta | Rolar é um toque; usar carta, encerrar o combate ou apagar pede confirmação |
| O app avisa, ninguém precisa procurar | "Teste pedido" e "É a sua vez!" aparecem na barra presa, com a ficha em qualquer ponto |
| A cor tem significado fixo | Vermelho é Vigor, azul é Mental, verde é Social; roxo é Corrupção; dourado é ação, vez e PE |
| Nada cortado nem rolando para o lado | Regra de layout de 320 a 1920 px de largura |
| Parecer o RPG, não um painel | Letra gótica, cantoneiras, divisores e a borda dupla das cartas |
| Quem decide é o banco | A tela esconde o que a pessoa não pode fazer, mas a permissão é garantida no banco |

---

## 2. Identidade visual

O tema é único e escuro. As cores ficam em `app/globals.css`, em OKLCH; os valores em hexadecimal abaixo são a
conversão para uso em outras ferramentas. A pasta `identidade/` traz a [paleta em imagem](identidade/paleta.png), as
[cores em CSS](identidade/cores.css), o [sigilo em SVG](identidade/sigilo.svg) e o [ícone](identidade/icone-512.png).

### Cores de base

| Nome | Hex | OKLCH | Uso |
|---|---|---|---|
| `background` | `#010101` | `0.06 0 0` | Fundo da página, com um grão de papel a 4,5% de opacidade |
| `card` | `#0B0B0B` | `0.15 0 0` | Cartões, janelas e menus |
| `secondary` | `#181818` | `0.21 0 0` | Botões discretos, trilhos de barra, lugar de imagem |
| `accent` | `#222222` | `0.25 0 0` | Item sob o cursor ou pressionado |
| `foreground` | `#F2F2F2` | `0.96 0 0` | Texto principal |
| `muted-foreground` | `#9E9E9E` | `0.7 0 0` | Texto de apoio |
| `ouro` | `#F2B036` | `0.8 0.15 78` | Marca, botão principal, foco, PE, "é a sua vez" |
| `sangue` | `#800613` | `0.38 0.15 25` | Fundo da vida, moldura dos traumas |
| `border` | branco a 14% | `1 0 0 / 14%` | Linhas e contornos |

### Cores com significado no jogo

O contraste é o da cor usada como texto sobre o fundo da página. O mínimo recomendado para texto comum é 4,5:1.

| Significado | Nome | Hex | Contraste |
|---|---|---|---|
| Vigor | `forca` | `#EA3130` | 5,0 |
| Mental, Sinergia | `mental` | `#3FB1EA` | 8,6 |
| Social | `social` | `#2A904B` | 5,2 |
| Estável | `estavel` | `#2A904B` | 5,2 |
| Ferido | `ferido` | `#F0BB3B` | 11,9 |
| Instável | `instavel` | `#EA3130` | 5,0 |
| Morrendo, texto | `morrendo-texto` | `#ED647C` | 6,7 |
| Morrendo, bandeira e barra | `morrendo` | `#9E122B` | 2,6 (nunca em texto) |
| Corrupção | `corrupcao` | `#B954CF` | 5,2 |
| Congelamento | `congelado` | `#8DCEEE` | 12,2 |
| Caminho | `caminho` | `#F8962D` | 9,4 |
| Item Comum | `comum` | `#F2F2F2` | 18,6 |
| Item Incomum | `incomum` | `#4A81EB` | 5,6 |
| Item Único | `unico` | `#B471C4` | 6,1 |

### Tipografia

| Papel | Fonte | Classe | Onde |
|---|---|---|---|
| Títulos, nomes e números de destaque | [Grenze Gotisch](https://fonts.google.com/specimen/Grenze+Gotisch) | `font-heading` | "Entrar", nome do personagem, vida |
| Rótulos em maiúsculas espaçadas | [Belleza](https://fonts.google.com/specimen/Belleza) | `font-rotulo` | "VIGOR", "TRAUMA", "RODADA 2" |
| Texto corrido | [Cormorant Garamond](https://fonts.google.com/specimen/Cormorant+Garamond) | `font-sans` | Descrições, botões, campos |

- Títulos em Grenze ficam em caixa normal, sem espaçamento extra.
- Iniciais soltas, numerais romanos e "D20"/"D100" **não** usam a Grenze: o "I" parece um "D" e o "D" parece "Đ".
- Os valores das especializações e os bônus também saem da Grenze, porque são pequenos.
- Os algarismos da Cormorant são alinhados (`font-feature-settings: "lnum"`); no estilo antigo, "D100" parecia "D1oo".
- A Cormorant é pequena para o tamanho nominal. Por isso o texto de leitura usa 16 a 18 px.

### Símbolos e ornamentos

| Elemento | O que é | Onde |
|---|---|---|
| **Sigilo** (`Sigilo.tsx`) | O símbolo das cartas, em SVG | Login, topo e ícone do app |
| **Cantoneiras** (`Cantoneiras.tsx`) | Cantos de gravura da ficha física | Telas de entrada |
| **Divisor** (`Divisor.tsx`) | Linha com um ornamento no meio | Entre as seções da ficha |
| **`moldura-carta`** | Borda dupla das cartas | Combate, pedido de teste, itens, notas |
| **Medalhão e escudo** | Nível Cósmico e Proteção | Sobre o retrato oval |
| **Losango** | Pontos de Esforço (PE) | Ao lado do dado |
| **Formas das memórias** | Losango, pentágono, hexágono… | Memórias I a V de uma arma |

Os ícones de interface são da biblioteca Lucide. O canto padrão tem raio de 8 px.

### Movimento

| Animação | Duração | Quando |
|---|---|---|
| Dado chacoalhando, com números trocando | Pelo menos 0,65 s | Enquanto o banco sorteia |
| Número caindo com impacto | 0,45 s | Quando sai o resultado |
| Linha deslizando para dentro | 0,35 s | Rolagem nova na Mesa e avisos |

Quem pediu "menos movimento" no aparelho vê o resultado direto, sem essas animações.

---

## 3. Mapa de telas

```mermaid
flowchart TD
    E["/entrar"] --> D{"Quem entrou?"}
    C["/cadastro<br/>conta de mestre"] --> D
    D -->|"mestre com mesa"| M["/mesa"]
    D -->|"jogador com ficha"| F["/ficha"]
    D -->|"mestre sem mesa ou<br/>jogador sem ficha"| K["/comecar"]
    K -->|"cria a mesa"| M
    M --> FI["/ficha/[id]"]
    M --> CA["/catalogo"]
    M --> ME["/mesas"]
    F --> ME
```

| Tela | Endereço | Quem usa | Para quê |
|---|---|---|---|
| Entrar | `/entrar` | Todos | Entrar com usuário e senha |
| Conta de mestre | `/cadastro` | Quem vai mestrar | Criar a conta; jogador não se cadastra |
| Começar | `/comecar` | Mestre sem mesa, jogador sem ficha | Criar a primeira mesa, ou esperar a ficha |
| Minha ficha | `/ficha` | Jogador | Ver, editar e jogar com o personagem |
| Ficha de um jogador | `/ficha/[id]` | Mestre | Editar qualquer ficha da mesa e as travas |
| Mesa | `/mesa` | Mestre | Conduzir a sessão ao vivo |
| Catálogo | `/catalogo` | Mestre | Criar itens e cartas |
| Mesas | `/mesas` | Todos | Trocar de mesa ou criar outra |
| Nada por aqui | qualquer outro | Todos | Página que não existe ou ficha sem acesso |
| Sem conexão | `offline.html` | Todos | App aberto sem internet |

**Topo:** o sigilo leva ao início, o nome da mesa leva a `/mesas`, e há o botão de sair. O mestre tem também Painel e
Catálogo, que viram ícones no celular; ali o nome do RPG sai e fica só o sigilo, para caber numa linha. Um nome longo de
mesa quebra em duas linhas.

---

## 4. Telas de entrada

As três usam o mesmo cartão central: sigilo, nome do RPG, borda dupla e cantoneiras.

| Entrar | Conta de mestre | Começar |
|---|---|---|
| <img src="telas/01-entrar-celular.png" width="240" alt="Tela de entrar com campos de usuário e senha"> | <img src="telas/02-cadastro-celular.png" width="240" alt="Tela de criar conta de mestre"> | <img src="telas/03-comecar-mestre-celular.png" width="240" alt="Tela de criar a primeira mesa"> |

- **Entrar** pede só usuário e senha, sem e-mail. As linhas de baixo dizem o que fazer a quem vai jogar, a quem tem
  conta antiga e a quem vai mestrar.
- **Conta de mestre** avisa, antes dos campos, que o jogador recebe o acesso do mestre. A regra do usuário (3 a 20
  letras minúsculas ou números) aparece junto do campo.
- **Começar** muda conforme a pessoa. O mestre dá nome à mesa. O jogador vê que o mestre ainda vai criar a ficha e tem o
  botão "Ver se a ficha chegou". Se o personagem anterior morreu, o texto diz que ele está no memorial.

---

## 5. Ficha do jogador

É a tela mais usada. Tudo fica numa página só, na ordem do que mais se mexe durante a sessão.

| Topo da ficha | Dado e atributos | Resultado de um D20 |
|---|---|---|
| <img src="telas/04-ficha-topo-celular.png" width="240" alt="Topo da ficha com retrato, vida e estados"> | <img src="telas/05-ficha-atributos-celular.png" width="240" alt="Características e especializações"> | <img src="telas/06-ficha-resultado-d20-celular.png" width="240" alt="Painel com o resultado do D20"> |

### Blocos, de cima para baixo

| Bloco | O que mostra | O que se faz |
|---|---|---|
| **Barra presa** | Vida, PE, estado de salvamento e avisos | Pular para a vida, o dado, as cartas e, na luta, o combate; abrir e concluir a edição |
| **Testes pedidos** | "O mestre pede: D20 de Percepção · CD 15" | Rolar dali mesmo |
| **Cabeçalho** | Retrato, nível, Proteção, nome, raça, Caminho, arquétipos, traumas, descrição | Só leitura fora da edição |
| **Vida** | Número, barra, estado e congelamento | − e +, ou "Digitar dano ou cura" |
| **Combate** | Rodada, grupo, de quem é a vez | Atirar, Defender, Recuperar Foco, rolar dano (só com combate aberto) |
| **Estados** | Os quatro estados, com o atual em cor e o efeito dele | Só leitura; o mestre muda os limites |
| **Corrupção, frio e Sinergia** | Os três contadores | − e + na Sinergia |
| **Dado e atributos** | PE, Reforçar, Refazer, 3 características, 14 especializações | Tocar na característica rola D100; na especialização, D20 |
| **Últimas rolagens** | As rolagens recentes | Só leitura |
| **Abas** | Baralho, Inventário, Conhecimento e mais três | Ver a seguir |
| **Fim da página** | "Manter a tela acesa" e os companheiros de mesa | Ligar a tela acesa |

Em tela larga, os estados ficam ao lado da vida, o combate vai para depois deles e as características ficam em três
colunas ([captura](telas/16-ficha-completa-pc.png)).

### Avisos e combate

| Teste pedido e vez, no topo | Painel de combate | Editando a ficha |
|---|---|---|
| <img src="telas/07-ficha-pedido-e-vez-celular.png" width="240" alt="Avisos de teste pedido e de vez no topo da ficha"> | <img src="telas/08-ficha-combate-celular.png" width="240" alt="Painel de combate da ficha"> | <img src="telas/15-ficha-editando-celular.png" width="240" alt="Ficha em modo de edição"> |

- Os avisos ganham uma segunda linha na barra presa e levam até o bloco certo. No Android, o aparelho também vibra.
- Na vez do jogador, o painel inteiro fica dourado e a frase cresce. Fora da vez, ele é neutro e diz de quem é a vez.
- O dano das armas aparece logo abaixo do tiro, uma linha por arma. Os botões de dano abrem ao toque.
- A última rolagem fica escrita no painel, porque a janela do resultado fecha sozinha.
- Recuperar Foco desliga quando o estado não permite ou o PE está cheio, e o motivo aparece embaixo.
- O **modo de edição** troca textos por campos. A barra passa a mostrar "Editando a ficha" e o botão "Concluir". O que o
  mestre travou aparece com um cadeado e "Travado pelo mestre".

### Abas

| Baralho | Inventário | Conhecimento |
|---|---|---|
| <img src="telas/09-ficha-baralho-celular.png" width="240" alt="Aba Baralho"> | <img src="telas/10-ficha-inventario-celular.png" width="240" alt="Aba Inventário"> | <img src="telas/11-ficha-conhecimento-celular.png" width="240" alt="Aba Conhecimento"> |

| Habilidade e Caminho | Memórias e Graças | Anotações |
|---|---|---|
| <img src="telas/12-ficha-habilidade-celular.png" width="240" alt="Aba Habilidade e Caminho"> | <img src="telas/13-ficha-memorias-celular.png" width="240" alt="Aba Memórias e Graças"> | <img src="telas/14-ficha-anotacoes-celular.png" width="240" alt="Aba Anotações"> |

| Aba | Como funciona |
|---|---|
| **Baralho** | Arquétipos (até 3) e traumas. A carta fica à esquerda e o texto à direita. "Usar" mostra o custo |
| **Inventário** | Espaços ocupados, dentes, os três espaços "Equipado" e a lista. Cada item abre ao toque |
| **Conhecimento** | As 16 áreas; as dominantes ficam em laranja, com uma seta |
| **Habilidade e Caminho** | Habilidade única e cartas de Caminho. "Engana a morte 1 vez" só aparece para quem tem uma carta que diz isso |
| **Memórias e Graças** | Memórias de cada arma, com as bloqueadas em contorno, e as graças |
| **Anotações** | Notas do jogador. O texto avisa que o mestre também lê |

No celular as seis abas ficam em duas colunas, todas à vista, com ícone a partir de 360 px. A última aba aberta é lembrada no aparelho.

### Ficha no memorial

Quando o personagem morre, a barra presa dá lugar a um cartão com caveira, data e epitáfio. A ficha inteira vira
só leitura.

---

## 6. Telas do mestre

### Mesa

![Mesa do mestre durante um combate, com os cards das fichas à esquerda e as rolagens à direita](telas/19-mesa-em-combate-pc.png)

A Mesa tem duas áreas. À esquerda fica o estado do grupo; à direita, o que acontece e as ações do mestre. É a única
página larga do app: vai até 1600 px, com três colunas de cards nas telas maiores. Fora de combate, o painel de cima só
oferece "Começar combate" ([captura](telas/18-mesa-pc.png)).

| Área | Conteúdo |
|---|---|
| **Topo da página** | Nome da mesa, "Redefinir senha" e "Novo jogador" |
| **Combate** | Começar e encerrar; ordem dos turnos com a vez em dourado; "Próximo" e voltar uma vez |
| **Alertas** | "Pior", quem está com menos vida, e "Mais corrupção" |
| **Card do personagem** | Vida com − e +, estado, PE, Sinergia, Corrupção, Proteção, Congelamento, grupo, dano, abrir ficha, tirar da mesa, "Morreu" |
| **Memorial** | Personagens mortos, com epitáfio; ver a ficha ou trazer de volta |
| **Rolagens e cartas ao vivo** | Cada rolagem com a conta; num D20 sem CD, os botões "Passou" e "Não passou" |
| **Pedir teste** | Escolher quem rola, o teste e a CD, que pode ser secreta; os pedidos em aberto ficam embaixo |
| **Entregar item** | Para quem, qual e quantos |
| **Histórico** | Quem mudou o quê, de quanto para quanto |
| **Trazer de outra mesa** | Personagens das outras mesas do mestre |

| Mesa no celular | Novo jogador |
|---|---|
| <img src="telas/20-mesa-celular.png" width="240" alt="Mesa do mestre no celular"> | <img src="telas/21-mesa-novo-jogador-pc.png" width="480" alt="Janela de criar a ficha e o acesso de um jogador"> |

- **Novo jogador** cria a ficha e o acesso de uma vez. No fim, a senha aparece uma única vez, com "Copiar acesso".
- **Dano** abre um campo no próprio card, com "Defendeu" e "Vulnerável". A mensagem mostra a conta: "−4 de vida (18 → 14)".
- **Morreu** abre uma janela que explica o que acontece e aceita um epitáfio.

### Ficha aberta pelo mestre

É a mesma ficha do jogador, com o que só o mestre muda: travas, raça, Caminho, limites dos estados, espaços do
inventário, retrato, cartas, memórias e graças. As travas ficam num bloco dourado antes do cabeçalho
([captura](telas/17-ficha-vista-pelo-mestre-pc.png)).

### Catálogo e Mesas

| Catálogo: cartas | Catálogo: editar item | Mesas |
|---|---|---|
| <img src="telas/23-catalogo-cartas-pc.png" width="300" alt="Lista de cartas do catálogo"> | <img src="telas/24-catalogo-editar-item-pc.png" width="300" alt="Janela de editar item"> | <img src="telas/25-mesas-pc.png" width="300" alt="Lista de mesas"> |

- O **Catálogo** tem duas abas, Itens e Cartas, com a contagem de cada uma ([captura dos itens](telas/22-catalogo-itens-pc.png)). Criar e editar usam a mesma janela, com
  "Salvar" sempre visível embaixo.
- O formulário se adapta: a raridade limita quantas memórias o item pode ter, e Caminho e nível só aparecem nas cartas
  de Caminho.
- Em **Mesas**, a coroa marca as que a pessoa mestra e a borda dourada marca a que está aberta.

---

## 7. Componentes

A base é shadcn/ui sobre Base UI, com Tailwind 4. As peças ficam em `components/ui/`.

| Peça | Variações e regra |
|---|---|
| **Botão** | Cheio dourado para a ação principal; contorno para ações comuns; sem contorno para as discretas; vermelho para confirmar algo destrutivo |
| **Campo** | Rótulo visível acima; número abre o teclado numérico no celular |
| **Contador − / +** | Vida, Sinergia, limites. Botões de 44 px no toque |
| **Pílula** | Vida, últimas rolagens, ordem do combate, escolha de quem rola |
| **Janela** | Criar jogador, redefinir senha, registrar morte, editar item ou carta |
| **Aviso rápido** | Confirma ou explica um erro e some sozinho |
| **Item que abre** | Inventário, armas no combate, anotações |

Os estados de tela são compartilhados (`components/Estados.tsx` e `TelaDeErro.tsx`):

| Estado | O que aparece |
|---|---|
| Carregando | Um esqueleto com o formato da tela que vem, ou só "Carregando…" nas passagens |
| Lista vazia | Ícone, título curto e o que fazer a seguir |
| Erro | "Algo deu errado", com "Tentar de novo" e "Voltar ao início" |
| Não encontrado | "Nada por aqui" e o botão de voltar ([captura](telas/26-nao-encontrado-celular.png)) |
| Sem internet | Faixa vermelha no topo: "O que você mudar agora pode não ser salvo" |

---

## 8. Padrões de interação

### Rolar um dado

1. O jogador toca na característica (D100) ou na especialização (D20). Se quiser, arma o **Reforçar** antes (−1 PE).
2. O dado chacoalha no painel de baixo enquanto o banco sorteia.
3. O número cai. No D100, verde é sucesso e vermelho é falha. No D20 ele fica dourado até haver um veredito.
4. O painel oferece **Refazer** (−2 PE) e fecha sozinho em 12 s. Esperando o mestre julgar, ele fica 30 s e reabre
   quando o veredito chega.

A rolagem aparece na Mesa na mesma hora. O resultado sempre sai do banco, nunca do aparelho.

### Salvar

- Não há botão "Salvar" na ficha. A mudança aparece na hora e é enviada em seguida.
- Toques seguidos em − e + são juntados num envio só.
- A barra presa mostra "Salvando…", "Salvo" ou "Não salvou". No celular, os dois primeiros são só um ícone.
- Se o banco recusar, o número volta ao valor confirmado e um aviso explica.
- As anotações salvam 0,8 s depois da última letra. Se o envio falhar, o texto fica guardado e o app tenta de novo.

### Confirmar

| Ação | Confirmação |
|---|---|
| Usar uma carta com custo | O botão vira "Confirmar (−5 PE)", com um cancelar ao lado; desfaz sozinho em 5 s |
| Tirar da mesa, apagar item, carta ou nota | Segundo toque ("Tirar mesmo", "Apagar mesmo") |
| Encerrar o combate | Segundo toque, com aviso de que a Sinergia volta ao Nível; desfaz sozinho em 4 s |
| Registrar uma morte | Janela com explicação e epitáfio |

### Ao vivo

Mudanças de ficha, rolagens, cartas usadas, pedidos de teste e vez do combate chegam sem recarregar. Quando a conexão
volta, ou a pessoa retorna ao app, a tela relê os dados.

### Tom dos textos

Português direto, frases curtas, "você" e "o mestre". Listas vazias dizem de onde as coisas vêm: "O mestre ainda não te
deu nenhuma carta." Erros dizem o que fazer: "Tente de novo; se continuar, avise o mestre."

---

## 9. Celular, PC e app instalado

| Largura | O que muda |
|---|---|
| 320 a 359 px | Especializações em uma coluna; a barra presa perde o ícone do dado e as abas, os delas |
| 360 px | Especializações em duas colunas |
| 400 px | "Dado" e "Cartas" aparecem escritos na barra presa |
| 640 px (`sm`) | Topo com texto no lugar de ícones; características em três colunas; vida e estados lado a lado |
| 768 px (`md`) | Na Mesa, as rolagens passam para uma coluna ao lado |
| 1024 px (`lg`) | Abas da ficha numa linha só |
| 1280 px (`xl`) | Cards da Mesa em duas colunas |
| 1536 px (`2xl`) | Cards da Mesa em três colunas |

- As páginas comuns têm até 1152 px de largura; a Mesa, até 1600 px.
- Em tela de toque, botões e campos têm pelo menos 44 px de altura. Com mouse, ficam compactos.
- No iPhone, o conteúdo respeita o entalhe e a barra de gestos.
- O app pode ser instalado: ícone do sigilo, tela cheia, fundo preto. Uma dica no topo da ficha ensina o caminho no
  iPhone e no Android e pode ser dispensada.
- As imagens ficam guardadas no aparelho depois da primeira abertura. Sair da conta apaga esse cache.

---

## 10. Acessibilidade

**O que já existe**

- Botões só com ícone têm nome para leitores de tela, como "Diminuir vida" e "Rolar D20 em Percepção (55, bônus 2)".
- Resultado do dado, vida, vez e estado de salvamento são anunciados quando mudam.
- O estado de vida tem nome escrito, não só cor. O D100 diz "Sucesso" ou "Falha".
- O foco do teclado aparece com um anel dourado nos botões e campos.
- Animações respeitam a preferência de menos movimento.
- A página declara o idioma `pt-BR` e aceita o zoom do navegador.

**O que não foi verificado:** uso completo com leitor de tela e navegação só por teclado em todas as telas.

---

## 11. Pontos a melhorar

Os nove pontos da primeira versão deste documento foram corrigidos em 25/12/2026, junto com seis melhorias da ficha
(atalho e última rolagem no combate, Recuperar Foco com o motivo, ícones nas abas e nos itens sem imagem, "Salvo"
visível no celular e números pequenos fora da letra gótica).

**O que ficou para depois**

| Ponto | Por quê |
|---|---|
| Aviso de novidade nas abas (item recebido, memória desbloqueada) | Útil, mas precisa guardar o que cada jogador já viu |
| Vibração nas rolagens | Só funciona no Android; antes, testar a vibração dos avisos num aparelho |
| Uso com leitor de tela e só por teclado | Falta testar |

**Ainda sem teste em aparelho de verdade:** vibração no Android, "Manter a tela acesa", instalação no iPhone e no
Android, e os avisos depois de bloquear e desbloquear a tela.

**Ideias já levantadas para a Mesa:** inimigos com nome e vida na ordem do combate, efeitos que duram rodadas e − / + de
PE, Sinergia e Corrupção no card.
