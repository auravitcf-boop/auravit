# Novo banner de perfumes e ajuste no rodapé

## 1. Renovar a imagem dos perfumes árabes
- Criar duas novas imagens, uma horizontal para computador e uma vertical para celular.
- Usar a primeira referência como direção visual: clima dourado, iluminação quente, composição sofisticada e sensação de perfumaria premium.
- Fazer uma mistura de frascos das quatro referências, escolhendo modelos variados que combinem entre si.
- Manter os frascos inteiros, sem cortes, e preservar espaço livre para o título, a busca e as garantias.
- Integrar as imagens ao fundo azul da Auravit, mantendo o texto legível e sem alterar os textos ou o funcionamento do carrossel.

## 2. Remover “Pontos de retirada”
- Retirar somente o link “Pontos de retirada” da coluna “Entrega” no rodapé.
- Manter “Rastrear pedido” e “Envio por transportadora”.
- Não remover a página `/pontos` nem a escolha de retirada durante o pedido, pois a solicitação atinge apenas a apresentação do rodapé.

## Verificação
- Conferir os banners de perfumes no computador e no celular, incluindo enquadramento e leitura dos textos.
- Conferir o rodapé e garantir que não haja rolagem horizontal ou erros na página.

## Detalhes técnicos
- Gerar e cadastrar novos arquivos de mídia e seus respectivos ponteiros em `src/assets/`.
- Atualizar o slide de perfumes em `src/routes/index.tsx`.
- Remover o link do rodapé em `src/components/brand/Logo.tsx`.
