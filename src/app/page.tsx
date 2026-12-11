import type { Metadata } from "next";
import { PLANS } from "@/config/plans";
import { siteConfig } from "@/config/site";
import { AppMockup } from "@/features/landing/components/app-mockup";
import { Faq, faqs } from "@/features/landing/components/faq";
import { FeaturesGrid } from "@/features/landing/components/features-grid";
import { FinalCta, Footer } from "@/features/landing/components/final-cta";
import { GrowthChart } from "@/features/landing/components/growth-chart";
import { Hero } from "@/features/landing/components/hero";
import { HowItWorks } from "@/features/landing/components/how-it-works";
import { MapSection } from "@/features/landing/components/map-section";
import { Navbar } from "@/features/landing/components/navbar";
import { Pricing } from "@/features/landing/components/pricing";

export const metadata: Metadata = { alternates: { canonical: "/" } };

/** Dados estruturados (schema.org): produto com preço em BRL e perguntas frequentes. */
const jsonLd = [
  {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: siteConfig.name,
    description: siteConfig.description,
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    inLanguage: "pt-BR",
    url: siteConfig.url,
    offers: {
      "@type": "Offer",
      price: (PLANS.pro.monthlyPrice / 100).toFixed(2),
      priceCurrency: "BRL",
      description: `Plano ${PLANS.pro.name} mensal, com ${siteConfig.trialDays} dias grátis`,
    },
  },
  {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  },
];

export default function LandingPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <Navbar />
      <main>
        <Hero />
        <AppMockup />
        <MapSection />
        <HowItWorks />
        <FeaturesGrid />
        <GrowthChart />
        <Pricing />
        <Faq />
        <FinalCta />
      </main>
      <Footer />
    </>
  );
}
