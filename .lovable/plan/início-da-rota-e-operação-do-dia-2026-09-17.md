# Início da rota e operação do dia

## Área do entregador (`/rotas`)
- Exibir **Iniciar rota** em cada rota liberada que ainda não começou.
- Ao confirmar, registrar o início da rota uma única vez e alterar para **Saiu para entrega** todos os pedidos vinculados que ainda não estejam entregues ou cancelados.
- Após iniciar, substituir o botão pelo estado **Rota em andamento**, sem opção de desfazer.
- Manter as entregas disponíveis normalmente, incluindo WhatsApp, Maps, pagamento e marcação individual como entregue.
- Aplicar a mesma regra tanto no acesso por telefone quanto no link seguro da rota, sempre validando que o entregador pode acessar aquela rota.

## Rotas de Entrega — operação do dia
- Adicionar no topo da página administrativa um resumo simples apenas das rotas de hoje.
- Mostrar três indicadores: **Aguardando início**, **Em andamento** e **Concluídas**.
- Listar as rotas de hoje com entregador, progresso de entregas, total a cobrar e estado atual.
- Permitir abrir rapidamente as entregas da rota a partir dessa lista, reutilizando os controles já existentes.
- Manter criação, edição, liberação e arquivo de rotas abaixo do resumo, sem criar uma página separada de “Operação do Dia”.

## Regras e persistência
- Adicionar à rota o momento em que foi iniciada, permitindo diferenciar com segurança uma rota apenas liberada de uma rota em andamento.
- O início será atômico e idempotente: cliques repetidos não repetem efeitos nem alteram pedidos já entregues/cancelados.
- A conclusão automática atual permanece: quando todas as paradas forem entregues, a rota passa para **Finalizada** e deixa de ser exibida como em andamento.
- A data usada em “hoje” seguirá o horário de São Paulo.

## Validação
- Testar início pelo telefone e pelo link seguro.
- Confirmar que os pedidos vinculados passam para **Saiu para entrega** e que entregues/cancelados permanecem intactos.
- Conferir os três estados no resumo administrativo e a conclusão automática da rota.
- Validar em celular e desktop, além da compilação e dos controles de acesso.
