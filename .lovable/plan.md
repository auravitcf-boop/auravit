# Logo com fundo transparente

## Objetivo
Remover apenas o fundo branco **externo** (a área quadrada em volta do círculo azul) da logo enviada, preservando intactos o círculo azul, a folha verde e todas as partes brancas **internas** (o "A", o ponto central e o texto "Auravit").

## Como será feito
1. Processar a imagem enviada com recorte por região externa (flood fill a partir das bordas), não por cor global — assim o branco de dentro do círculo é mantido.
2. Suavizar a borda do círculo (anti-aliasing) para não ficar serrilhada.
3. Salvar como PNG com transparência e publicar como asset do projeto (`src/assets/auravit-logo.png.asset.json`).
4. Atualizar o componente `src/components/brand/Logo.tsx` para usar a nova versão transparente, mantendo tamanhos e usos atuais (header público, admin, /rotas, auth).

## Verificação
- Conferir visualmente o PNG gerado (borda limpa, branco interno preservado).
- Checar a logo sobre fundo claro (site público) e sobre fundo escuro (/admin e /rotas).

## Observação
A logo atual continua disponível; se preferir, posso manter as duas versões (com e sem fundo) e usar cada uma conforme o tema.
