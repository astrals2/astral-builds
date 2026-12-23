import type { Locale } from '@/lib/i18n'

type Page = Record<Locale, string>
const methodology: Page = {
  en: `Every number on this site has a label that says how it was obtained.

## The labels

- **Official**: read straight from the game's own data or from its publisher.
- **Calculated**: the result of a formula we publish, applied to official data.
- **Estimated**: a calculation that needs an assumption we cannot verify.
- **Tested**: checked in the game, with the test described.
- **Community**: a rule found by players, not confirmed by the publisher.
- **Unverified**: one source only, or sources that disagree.

A calculated result is never more reliable than the weakest number it uses.

## How builds are made

Builds marked “Data optimized” come from a search. It has one goal, such as damage over time, and a list of slots it may change. It tries every combination when there are few. Otherwise it improves one or two slots at a time until nothing helps. In that case we say “best found”, because a better combination may exist. We do not play-test these builds.

To explain each item, we remove it and measure what the build loses. Losses overlap, so they do not add up to 100%.

## Data updates

We compare every import with the one before it and recalculate every build.

- **Current**: the results did not change.
- **Awaiting review**: the results changed. A person needs to look.
- **Possibly outdated**: the build breaks a rule of the game now.
- **Outdated**: an item it uses no longer exists.

Editing the date of a build never makes it current.

## Tier lists

Computed tiers are positions in a list sorted by one measure, and the page names the measure. Community rankings are separate and need at least five ratings.

## Money

Nobody can pay to change a ranking, a rating or a result. The formulas and the tools are free to use.`,
  'pt-br': `Todo número neste site tem uma etiqueta que diz como foi obtido.

## As etiquetas

- **Oficial**: lido direto dos dados do jogo ou da publicadora.
- **Calculado**: resultado de uma fórmula que publicamos, aplicada a dados oficiais.
- **Estimado**: um cálculo que depende de uma suposição que não conseguimos verificar.
- **Testado**: conferido no jogo, com o teste descrito.
- **Comunidade**: regra descoberta por jogadores, sem confirmação da publicadora.
- **Não verificado**: só uma fonte, ou fontes que discordam.

Um resultado calculado nunca é mais confiável do que o número mais fraco que ele usa.

## Como as builds são feitas

Builds marcadas “Calculada pela plataforma” vêm de uma busca. Ela tem um objetivo, como dano ao longo do tempo, e uma lista de espaços que pode mudar. Quando há poucas combinações, testa todas. Quando há muitas, melhora um ou dois espaços por vez até nada mais ajudar. Nesse caso dizemos “melhor encontrada”, porque pode existir uma combinação melhor. Não testamos essas builds jogando.

Para explicar cada item, nós o removemos e medimos quanto a build perde. As perdas se sobrepõem, então não somam 100%.

## Atualizações de dados

Comparamos cada importação com a anterior e recalculamos todas as builds.

- **Atual**: os resultados não mudaram.
- **Aguardando revisão**: os resultados mudaram. Uma pessoa precisa olhar.
- **Possivelmente desatualizada**: a build agora quebra uma regra do jogo.
- **Desatualizada**: um item usado não existe mais.

Mudar a data de uma build nunca a torna atual.

## Tier lists

As tiers calculadas são posições em uma lista ordenada por uma medida, e a página diz qual é. Os rankings da comunidade ficam separados e exigem pelo menos cinco avaliações.

## Dinheiro

Ninguém pode pagar para mudar um ranking, uma avaliação ou um resultado. As fórmulas e as ferramentas são gratuitas.`,
  es: `Cada número de este sitio lleva una etiqueta que dice cómo se obtuvo.

## Las etiquetas

- **Oficial**: leído directamente de los datos del juego o de su editora.
- **Calculado**: resultado de una fórmula que publicamos, aplicada a datos oficiales.
- **Estimado**: un cálculo que necesita una suposición que no podemos verificar.
- **Probado**: comprobado en el juego, con la prueba descrita.
- **Comunidad**: regla descubierta por jugadores, sin confirmación de la editora.
- **Sin verificar**: una sola fuente, o fuentes que no coinciden.

Un resultado calculado nunca es más fiable que el número más débil que usa.

## Cómo se hacen las builds

Las builds marcadas como “Calculada por la plataforma” salen de una búsqueda. Tiene un objetivo, como el daño a lo largo del tiempo, y una lista de espacios que puede cambiar. Si hay pocas combinaciones, las prueba todas. Si hay muchas, mejora uno o dos espacios cada vez hasta que nada ayuda. En ese caso decimos “mejor encontrada”, porque puede existir otra mejor. No probamos estas builds jugando.

Para explicar cada objeto, lo quitamos y medimos cuánto pierde la build. Las pérdidas se solapan, así que no suman 100%.

## Actualizaciones de datos

Comparamos cada importación con la anterior y recalculamos todas las builds.

- **Actual**: los resultados no cambiaron.
- **Pendiente de revisión**: los resultados cambiaron. Una persona debe mirarlo.
- **Posiblemente desactualizada**: la build ahora incumple una regla del juego.
- **Desactualizada**: un objeto que usa ya no existe.

Cambiar la fecha de una build nunca la convierte en actual.

## Tier lists

Las tiers calculadas son posiciones en una lista ordenada por una medida, y la página dice cuál es. Las clasificaciones de la comunidad van aparte y necesitan al menos cinco valoraciones.

## Dinero

Nadie puede pagar para cambiar una clasificación, una valoración o un resultado. Las fórmulas y las herramientas son gratuitas.`,
}
const privacy: Page = {
  en: `This page describes what the software does with your data. The operator of this site must add their legal name and contact before opening it to the public.

## Without an account

- We count daily totals, such as how many times a page was opened. The totals contain nothing about you.
- If your browser sends Do Not Track or Global Privacy Control, we do not count your page views.
- To stop abuse, we turn your network address into a code that changes every day. We do not store the address itself.
- Your theme, and the items you own in the optimizer, stay in your browser.

## With an account

- We store your email, a protected form of your password, your username, and what you publish or save.
- Your email is never shown to other people.
- One cookie keeps you signed in until a year passes without a visit, and another remembers your language. There are no advertising or tracking cookies.

## Your rights

In Settings you can correct your profile, download everything we hold about you, and delete your account. Deletion removes your builds, comments, ratings and collections at once. Reports you sent and moderation records stay, without your name. For anything else, use the contact page.`,
  'pt-br': `Esta página descreve o que o software faz com seus dados. Quem opera este site precisa incluir nome legal e contato antes de abri-lo ao público.

## Sem conta

- Contamos totais diários, como quantas vezes uma página foi aberta. Os totais não contêm nada sobre você.
- Se o seu navegador envia Do Not Track ou Global Privacy Control, não contamos suas visitas.
- Para impedir abuso, transformamos seu endereço de rede em um código que muda todo dia. Não guardamos o endereço.
- O tema e os itens que você possui no otimizador ficam no seu navegador.

## Com conta

- Guardamos seu e-mail, uma forma protegida da sua senha, seu nome de usuário e o que você publica ou salva.
- Seu e-mail nunca é mostrado a outras pessoas.
- Um cookie mantém você conectado até passar um ano sem visita, e outro lembra o seu idioma. Não há cookies de publicidade ou rastreamento.

## Seus direitos (LGPD)

Em Configurações você pode corrigir seu perfil, baixar tudo o que temos sobre você e excluir a conta. A exclusão remove na hora suas builds, comentários, avaliações e coleções. Denúncias que você enviou e registros de moderação permanecem, sem o seu nome. Para outros pedidos, use a página de contato.`,
  es: `Esta página describe lo que el software hace con tus datos. Quien opera este sitio debe añadir su nombre legal y su contacto antes de abrirlo al público.

## Sin cuenta

- Contamos totales diarios, como cuántas veces se abrió una página. Los totales no contienen nada sobre ti.
- Si tu navegador envía Do Not Track o Global Privacy Control, no contamos tus visitas.
- Para evitar abusos, convertimos tu dirección de red en un código que cambia cada día. No guardamos la dirección.
- El tema y los objetos que posees en el optimizador se quedan en tu navegador.

## Con cuenta

- Guardamos tu correo, una forma protegida de tu contraseña, tu nombre de usuario y lo que publicas o guardas.
- Tu correo nunca se muestra a otras personas.
- Una cookie mantiene tu sesión hasta que pase un año sin visitas, y otra recuerda tu idioma. No hay cookies de publicidad ni de seguimiento.

## Tus derechos

En Ajustes puedes corregir tu perfil, descargar todo lo que tenemos sobre ti y eliminar tu cuenta. Al eliminarla se borran al momento tus builds, comentarios, valoraciones y colecciones. Los avisos que enviaste y los registros de moderación permanecen, sin tu nombre. Para lo demás, usa la página de contacto.`,
}
const terms: Page = {
  en: `These terms are a starting point. The operator of this site should have them reviewed before opening it to the public.

## Using the site

The site is free. Results are calculations, not promises: a game can change at any time, and our formulas leave things out. Each page says what.

## What you publish

You keep the rights to what you write. By publishing it, you allow the site to show it and other people to copy and adapt your build with a link to the original. Publish only what you wrote yourself.

## What is not allowed

- Harassment, hate or sexual content.
- Copying someone else's guide.
- Fake ratings, or more than one account to influence them.
- Cheats, exploits that harm other players, or account trading.

A moderator can hide content that breaks these rules, and tells the author why.

## Games and trademarks

This is an independent fan project. Game names and data belong to their owners. If you hold rights to something shown here and want it changed or removed, use the contact page.`,
  'pt-br': `Estes termos são um ponto de partida. Quem opera este site deve revisá-los com um profissional antes de abri-lo ao público.

## Uso do site

O site é gratuito. Os resultados são cálculos, não promessas: um jogo pode mudar a qualquer momento, e nossas fórmulas deixam coisas de fora. Cada página diz o quê.

## O que você publica

Os direitos do que você escreve continuam seus. Ao publicar, você permite que o site mostre o conteúdo e que outras pessoas copiem e adaptem sua build com link para a original. Publique só o que você escreveu.

## O que não é permitido

- Assédio, ódio ou conteúdo sexual.
- Copiar o guia de outra pessoa.
- Avaliações falsas, ou mais de uma conta para influenciá-las.
- Trapaças, exploits que prejudicam outros jogadores ou comércio de contas.

A moderação pode ocultar conteúdo que quebra essas regras, e informa o motivo ao autor.

## Jogos e marcas

Este é um projeto independente de fãs. Nomes e dados de jogos pertencem a seus donos. Se você tem direitos sobre algo mostrado aqui e quer mudança ou remoção, use a página de contato.`,
  es: `Estos términos son un punto de partida. Quien opera este sitio debe revisarlos con un profesional antes de abrirlo al público.

## Uso del sitio

El sitio es gratuito. Los resultados son cálculos, no promesas: un juego puede cambiar en cualquier momento, y nuestras fórmulas dejan cosas fuera. Cada página dice cuáles.

## Lo que publicas

Conservas los derechos de lo que escribes. Al publicarlo, permites que el sitio lo muestre y que otras personas copien y adapten tu build con un enlace a la original. Publica solo lo que hayas escrito tú.

## Lo que no se permite

- Acoso, odio o contenido sexual.
- Copiar la guía de otra persona.
- Valoraciones falsas, o más de una cuenta para influir en ellas.
- Trampas, exploits que perjudiquen a otros jugadores o venta de cuentas.

La moderación puede ocultar contenido que incumpla estas reglas, y explica el motivo al autor.

## Juegos y marcas

Este es un proyecto independiente de fans. Los nombres y datos de los juegos pertenecen a sus dueños. Si tienes derechos sobre algo que aparece aquí y quieres que se cambie o se retire, usa la página de contacto.`,
}
export const pages = { methodology, privacy, terms }
