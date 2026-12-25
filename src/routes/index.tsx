import { createFileRoute } from "@tanstack/react-router";
import { siteSettingsQuery, settingsWithin } from "@/lib/site";
import { SmoothScroll } from "@/components/landing/SmoothScroll";
import { Navbar, Hero, LearningExperience } from "@/components/landing/Top";
import { Testimonials } from "@/components/landing/Testimonials";
import { BookCallDialog } from "@/components/landing/BookCall";
import { WhyUs, Curriculum, Outcomes } from "@/components/landing/Middle";
import { Mentors, EnrollCTA, FAQ, FinalCTA, Footer } from "@/components/landing/Bottom";

export const Route = createFileRoute("/")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { title: "Craft to Career | Practical UI/UX + AI Design Academy & Live Webinars" },
      { name: "description", content: "Bridge the gap between learning UI/UX tools and building a real product design career. Live Tamil + English mentorship, AI-assisted workflows, and real portfolio case studies." },
      { property: "og:site_name", content: "Craft to Career" },
      { property: "og:title", content: "Craft to Career | Practical UI/UX + AI Design Academy & Live Webinars" },
      { property: "og:description", content: "Bridge the gap between learning UI/UX tools and building a real product design career. Live Tamil + English mentorship, AI-assisted workflows, and real portfolio case studies." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  // Prices usually arrive within a moment; never hold the first paint for a slow lookup.
  loader: async ({ context }) => ({ settings: await settingsWithin(context.queryClient.ensureQueryData(siteSettingsQuery)) }),
  component: Index,
});

function Index() {
  return (
    <>
      <SmoothScroll />
      <Navbar />
      <main>
        <Hero />
        <LearningExperience />
        <WhyUs />
        <Curriculum />
        <Outcomes />
        <Mentors />
        <EnrollCTA />
        <Testimonials />
        <FAQ />
        <FinalCTA />
      </main>
      <Footer />
      <BookCallDialog />
    </>
  );
}
