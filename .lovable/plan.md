# Novo Pedido: X, "Novo Cadastro", pedido por link + Perfil do cliente

## 1. X cortado
- Afastar o X do canto da janela Novo Pedido e dar a ele um círculo de fundo discreto.

## 2. Remover "Novo Cadastro"
- Tirar o bloco recolhível "Novo Cadastro" do Novo Pedido. O cliente é escolhido só pela busca.
- O cadastro de clientes continua na página Clientes.

## 3. Pedido por link: o cliente preenche tudo
- Com "Pedido por link" ligado, o bloco Cliente some e o pedido salva sem nome e WhatsApp.
- A página do link já pede nome e WhatsApp; eles passam a ser obrigatórios lá e começam vazios.
- Com o link desligado, continua sendo preciso escolher um cliente.

## 4. Perfil do cliente (depois dos itens acima)
- Criar três modelos em imagem para a janela "Ver perfil", com as informações que já existem, para você escolher antes de aplicar.

## Detalhes técnicos
- `OrdersTab.tsx`: classes no `DialogContent` para o botão de fechar (`right-5 top-5`, `h-9 w-9`, `rounded-full`, `bg-muted/60`); remover `<details className="group/new-client">`; esconder o Section Cliente quando `createViaLink`; em `submit`, pular a checagem de nome/telefone quando `createViaLink` e gravar `client_name`/`client_phone` vazios e `client_id` nulo.
- `pedido.$token.tsx`: validar nome e WhatsApp (10–11 dígitos) antes de confirmar; `confirm_order_by_token` já grava os dois e associa/cria o cliente.
- Testar com Playwright: pedido por link sem cliente, abrir o link, preencher e confirmar.
