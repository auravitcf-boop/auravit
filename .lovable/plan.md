# Lista de clientes: menu de 3 pontos e contato do Google completo

## 1. Reorganizar as ações da linha

Hoje cada cliente mostra 5 ícones (WhatsApp, Google Contatos, Histórico, Editar, Excluir), o que polui a lista.

Novo formato, apenas 2 elementos visíveis por linha:

```text
[ WhatsApp ]  [ ⋮ ]
```

O botão de 3 pontos abre um popover compacto com apenas ícones (sem texto), em linha:

```text
[ Google Contatos ]  [ Histórico ]  [ Editar ]  [ Excluir ]
```

Cada ícone tem tooltip/aria-label para acessibilidade, o de excluir em vermelho. O ícone do Google mostra o selo de "já salvo" e permite desmarcar. Visual charcoal escuro do admin, cantos arredondados, e todas as ações abrem exatamente os mesmos diálogos de hoje.

## 2. Corrigir o preenchimento do nome no Google Contatos

O link atual para criar contato no Google não carrega o nome — a página de novo contato ignora esses parâmetros. Para garantir nome, telefone, e-mail e endereço corretos, o botão passará a gerar um cartão de contato (arquivo .vcf) com todos os dados do cliente e baixá-lo, além de abrir o Google Contatos para importação. No celular, abrir o arquivo já cria o contato direto na agenda.

O comportamento de marcação continua igual: ao usar a ação o cliente é marcado como "salvo no Google", e há a opção de desmarcar no próprio menu.

## Detalhes técnicos

- `src/components/admin/ClientsTab.tsx`: substituir o bloco de 5 botões por `WhatsAppButton` + `Popover` (`@/components/ui/popover`) acionado por `MoreVertical`, contendo uma fila de 4 botões-ícone com `Tooltip`; manter `setHistoryOf`, `openEdit`, `setToDelete` e a invalidação de `["clients"]`.
- `src/components/admin/GoogleContactButton.tsx`: expor a lógica como itens de menu (nova variante `asMenuItems` ou componente irmão) e trocar a URL `contacts.google.com/new?...` por geração de vCard 3.0 (`FN`, `N`, `TEL;TYPE=CELL`, `EMAIL`, `ADR`) via `Blob` + download, mantendo a abertura do Google Contatos e a chamada a `setClientGoogleContact`.
- Nenhuma mudança de banco de dados.
