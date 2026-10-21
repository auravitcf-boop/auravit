# QR Code Pix nas rotas de entrega

## Resultado
- Em **Configurações**, nova seção "Chave Pix" com: chave Pix (CPF/CNPJ, e-mail, telefone ou aleatória), nome do recebedor e cidade (obrigatórios no padrão Pix do Banco Central).
- Em **/rotas**, em cada entrega com pagamento **Pix**, aparece um ícone de QR Code ao lado da forma de pagamento.
- Ao tocar, abre uma janela com o QR Code Pix daquela chave **já com o valor da entrega** (ex.: R$ 1.000,00), o valor em destaque, nome do cliente e botão "Copiar código Pix" (copia e cola).
- Se a chave não estiver cadastrada, o ícone mostra o aviso "Cadastre a chave Pix em Configurações".
- Funciona no tema claro e no escuro de /rotas.

## Detalhes técnicos
- Banco: colunas `pix_key`, `pix_name`, `pix_city` em `app_settings`. Como o entregador acessa /rotas sem ser admin, os dados Pix são devolvidos junto com a rota pela função já usada por /rotas (por token/telefone), sem abrir leitura pública de `app_settings`.
- `src/utils/pix.ts`: gera o código Pix "copia e cola" (padrão EMV/BR Code com valor fixo, identificador do pedido e CRC16), com teste unitário do CRC e do valor.
- QR Code gerado no navegador com a biblioteca `qrcode`.
- Arquivos: `SettingsTab.tsx`, `db.ts` (AppSettings), `rotas.tsx`, `StopCard.tsx`, novo `PixQrDialog.tsx`.
