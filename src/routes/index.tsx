import { createFileRoute } from '@tanstack/react-router'
import { Header } from '@/components/layout/Header'
import { Hero } from '@/components/home/Hero'
import { ProductGrid } from '@/components/catalog/ProductGrid'
import { Footer } from '@/components/layout/Footer'
import { CookieConsent } from '@/components/CookieConsent'

// Execute esta instrucao no projeto: Essa fonte está diferente da fonte do SaaS 
// Essa aba fica no histórico de compras daquele cliente, atualize essa fonte para igual a do SaaS

export const Route = createFileRoute('/')({
  component: Index,
  head: () => ({
    title: 'Auravit | Qualidade e Tecnologia em Saúde',
    meta: [
      {
        name: 'description',
        content: 'Descubra a Auravit. Oferecemos os melhores produtos com a mais alta tecnologia para sua saúde e bem-estar.',
      },
      {
        property: 'og:title',
        content: 'Auravit | Qualidade e Tecnologia em Saúde',
      },
      {
        property: 'og:description',
        content: 'Descubra a Auravit. Oferecemos os melhores produtos com a mais alta tecnologia para sua saúde e bem-estar.',
      },
      {
        name: 'twitter:card',
        content: 'summary_large_image',
      },
    ],
  }),
})

function Index() {
  return (
    <div className="flex min-h-screen flex-col bg-background selection:bg-primary/20">
      <Header />
      <main className="flex-1">
        <Hero />
        <ProductGrid />
      </main>
      <Footer />
      <CookieConsent />
    </div>
  )
}
