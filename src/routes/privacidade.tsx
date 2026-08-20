import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { Logo } from "@/components/brand/Logo";

// ─────────────────────────────────────────────────────────────
// Conteúdo mantido pelo responsável pela Auravit.
// Substitua os campos abaixo pelos dados reais do controlador
// antes de publicar em produção.
const CONTROLLER = {
  name: "Auravit",
  contactEmail: "contato@auravit.com.br",
  responsibleRole: "Encarregado de Dados (DPO)",
};
const LAST_UPDATED = "10 de julho de 2026";
// ─────────────────────────────────────────────────────────────

export const Route = createFileRoute("/privacidade")({
  head: () => ({
    meta: [
      { title: "Política de Privacidade — Auravit" },
      {
        name: "description",
        content:
          "Como a Auravit coleta, usa e protege seus dados pessoais em conformidade com a Lei Geral de Proteção de Dados (LGPD).",
      },
      { property: "og:title", content: "Política de Privacidade — Auravit" },
      {
        property: "og:description",
        content:
          "Transparência sobre o tratamento de dados pessoais na Auravit, seus direitos LGPD e como exercê-los.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://sunny-loops-hub.lovable.app/privacidade" },
      { property: "og:site_name", content: "Auravit" },
      { property: "og:locale", content: "pt_BR" },
      { name: "twitter:card", content: "summary" },
      { name: "twitter:title", content: "Política de Privacidade — Auravit" },
      { name: "twitter:description", content: "Como a Auravit trata seus dados pessoais em conformidade com a LGPD." },
    ],
    links: [{ rel: "canonical", href: "https://sunny-loops-hub.lovable.app/privacidade" }],
  }),
  component: PrivacyPage,
});

function PrivacyPage() {
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-border bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link to="/"><Logo /></Link>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3.5 py-2 text-xs font-medium text-muted-foreground hover:text-foreground shadow-sm"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Catálogo
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
        <div className="mb-8 flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/20">
            <ShieldCheck className="h-5 w-5" />
          </span>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-primary">
              LGPD · Lei 13.709/2018
            </p>
            <h1 className="font-display text-3xl leading-tight text-foreground">
              Política de Privacidade
            </h1>
          </div>
        </div>

        <p className="mb-8 rounded-lg border border-border bg-muted/30 p-4 text-xs text-muted-foreground">
          Este documento é mantido pela {CONTROLLER.name} para explicar, de forma clara, como
          tratamos seus dados pessoais. Última atualização: {LAST_UPDATED}.
        </p>

        <div className="bg-card space-y-8 rounded-lg border border-border p-6 sm:p-8 text-[15px] leading-relaxed text-foreground/85 shadow-sm">
          <Section title="1. Quem é o controlador">
            <p>
              O controlador dos seus dados pessoais é <strong>{CONTROLLER.name}</strong>. Para
              exercer seus direitos ou tirar dúvidas sobre esta política, entre em contato pelo
              e-mail{" "}
              <a
                href={`mailto:${CONTROLLER.contactEmail}`}
                className="font-medium text-primary hover:underline"
              >
                {CONTROLLER.contactEmail}
              </a>
              . O atendimento é feito pelo(a) {CONTROLLER.responsibleRole}.
            </p>
          </Section>

          <Section title="2. Quais dados coletamos">
            <ul className="list-disc space-y-1.5 pl-5">
              <li><strong>Cadastro:</strong> nome, e-mail e senha (armazenada de forma criptografada).</li>
              <li><strong>Contato:</strong> número de WhatsApp para envio de confirmações e atendimento sobre pedidos.</li>
              <li><strong>Pedidos e favoritos:</strong> itens selecionados, quantidades, valores, forma de pagamento e status de entrega.</li>
              <li><strong>Uso do site:</strong> apenas o conteúdo do <em>carrinho</em>, salvo localmente no seu navegador para preservar sua seleção entre visitas. Não usamos cookies de rastreamento, publicidade ou análise de terceiros.</li>
            </ul>
          </Section>

          <Section title="3. Para que usamos seus dados (finalidade e base legal)">
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                <strong>Executar o contrato de venda</strong> (Art. 7º, V, LGPD): processar pedidos,
                emitir confirmações, coordenar entregas e prestar suporte.
              </li>
              <li>
                <strong>Cumprir obrigações legais e regulatórias</strong> (Art. 7º, II, LGPD): manter
                registros fiscais e comerciais exigidos pela legislação.
              </li>
              <li>
                <strong>Legítimo interesse</strong> (Art. 7º, IX, LGPD): garantir a segurança do
                serviço, prevenir fraudes e melhorar a experiência do catálogo.
              </li>
              <li>
                <strong>Consentimento</strong> (Art. 7º, I, LGPD): quando você opcionalmente nos
                envia mensagens ou solicita retornos por WhatsApp.
              </li>
            </ul>
          </Section>

          <Section title="4. Compartilhamento e operadores">
            <p>
              Não vendemos seus dados. Utilizamos operadores estritamente necessários para operar o
              serviço:
            </p>
            <ul className="mt-2 list-disc space-y-1.5 pl-5">
              <li><strong>Infraestrutura e banco de dados:</strong> Lovable Cloud (Supabase) — hospedagem, autenticação e armazenamento com criptografia em trânsito (TLS) e em repouso.</li>
              <li><strong>Comunicação com clientes:</strong> WhatsApp (Meta), usado apenas quando você inicia ou aceita esse canal.</li>
            </ul>
          </Section>

          <Section title="5. Retenção">
            <p>
              Mantemos seus dados pelo tempo necessário para as finalidades acima e pelos prazos
              exigidos por lei (por exemplo, obrigações fiscais). Após esse período, os dados são
              eliminados ou anonimizados de forma segura.
            </p>
          </Section>

          <Section title="6. Seus direitos (Art. 18 da LGPD)">
            <p>Você pode, a qualquer momento, solicitar gratuitamente:</p>
            <ul className="mt-2 list-disc space-y-1.5 pl-5">
              <li>Confirmação da existência de tratamento;</li>
              <li>Acesso aos seus dados;</li>
              <li>Correção de dados incompletos, inexatos ou desatualizados;</li>
              <li>Anonimização, bloqueio ou eliminação de dados desnecessários ou excessivos;</li>
              <li>Portabilidade dos dados;</li>
              <li>Eliminação dos dados tratados com base em consentimento;</li>
              <li>Informação sobre com quem compartilhamos seus dados;</li>
              <li>Revogação do consentimento.</li>
            </ul>
            <p className="mt-3">
              Para exercer qualquer desses direitos, escreva para{" "}
              <a
                href={`mailto:${CONTROLLER.contactEmail}`}
                className="font-medium text-primary hover:underline"
              >
                {CONTROLLER.contactEmail}
              </a>
              . Responderemos no prazo previsto pela LGPD.
            </p>
          </Section>

          <Section title="7. Segurança">
            <p>
              Adotamos medidas técnicas e organizacionais para proteger seus dados: senhas
              criptografadas, verificação de senhas contra vazamentos conhecidos, controle de acesso
              por perfil (usuário/administrador), comunicação por HTTPS e políticas de acesso a nível
              de linha (RLS) no banco de dados. Nenhum sistema é 100% seguro; em caso de incidente
              relevante, comunicaremos você e a ANPD nos termos da lei.
            </p>
          </Section>

          <Section title="8. Cookies e armazenamento local">
            <p>
              Não utilizamos cookies de rastreamento, publicidade ou análise. Utilizamos apenas
              armazenamento local do navegador para <em>lembrar do seu carrinho</em> — uma função
              estritamente necessária ao funcionamento do site. Você pode limpá-lo a qualquer momento
              nas configurações do seu navegador.
            </p>
          </Section>

          <Section title="9. Menores de idade">
            <p>
              O serviço é destinado a maiores de 18 anos. Não coletamos intencionalmente dados de
              menores. Caso identifique tal situação, entre em contato para exclusão imediata.
            </p>
          </Section>

          <Section title="10. Alterações">
            <p>
              Podemos atualizar esta política para refletir mudanças legais ou operacionais. A data
              da última atualização é sempre informada no topo do documento.
            </p>
          </Section>
        </div>

        <p className="mt-6 text-center text-xs text-muted-foreground">
          Contato do controlador ·{" "}
          <a
            href={`mailto:${CONTROLLER.contactEmail}`}
            className="font-medium text-primary hover:underline"
          >
            {CONTROLLER.contactEmail}
          </a>
        </p>
      </main>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="font-display text-lg text-foreground">{title}</h2>
      <div className="mt-2 space-y-2 text-[14.5px] text-foreground/80">{children}</div>
    </section>
  );
}
