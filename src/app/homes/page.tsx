import type { Metadata } from 'next';
import { PROJECTS, isProjectId } from '@/content/projects';
import { publicConfig } from '@/config/server';
import { SelectionProvider } from '@/components/SelectionProvider';
import { parseSelection } from '@/lib/selection';
import { Header, MobileBar } from '@/components/Header';
import { Hero } from '@/components/Hero';
import { ProjectCards } from '@/components/ProjectCards';
import { Compare } from '@/components/Compare';
import { FloorPlans } from '@/components/FloorPlans';
import { Amenities } from '@/components/Amenities';
import { Gallery } from '@/components/Gallery';
import { About, Faq, Footer, Location, VisitSection } from '@/components/Sections';
import { ConsentAndTags, EnquiryDialog, WhatsAppDialog } from '@/components/Overlays';
import { WhatsAppFloat } from '@/components/Contact';
import { TimedEnquiry } from '@/components/TimedEnquiry';
import { ScrollReveal } from '@/components/ScrollReveal';

// The hero depends on ?project=, so it is rendered per request and is correct on first paint.
export const dynamic = 'force-dynamic';

type Search = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata({ searchParams }: { searchParams: Search }): Promise<Metadata> {
  const sp = await searchParams;
  const project = Array.isArray(sp.project) ? sp.project[0] : sp.project;
  if (!isProjectId(project)) return {};
  const p = PROJECTS[project];
  return {
    title: `${p.name}: ${p.hero.title} | Trinity Builders`,
    description: p.hero.body,
  };
}

export default async function HomesPage({ searchParams }: { searchParams: Search }) {
  const initial = parseSelection(await searchParams);
  const config = publicConfig();
  return (
    <SelectionProvider initial={initial} config={config}>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <Header />
      <main id="main" tabIndex={-1}>
        <div id="top" />
        <Hero />
        <ProjectCards />
        <Compare />
        <FloorPlans />
        <Gallery />
        <Amenities />
        <Location />
        <About />
        <Faq />
        <VisitSection />
      </main>
      <Footer />
      <MobileBar />
      <WhatsAppFloat />
      <EnquiryDialog />
      <TimedEnquiry />
      <WhatsAppDialog />
      <ConsentAndTags />
      <ScrollReveal />
    </SelectionProvider>
  );
}
