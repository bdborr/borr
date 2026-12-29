"use client";

import { useRef, useState, type ReactNode } from "react";
import PaperSearchForm from "@/components/PaperSearchForm";

const subjects = {
  "Health & medicine": ["Public health", "Maternal health", "Nutrition", "Dengue", "Mental health", "Antimicrobial resistance"],
  "Agriculture & veterinary science": ["Rice", "Fisheries", "Livestock", "Food security", "Veterinary medicine", "One Health"],
  "Environment & climate": ["Climate change", "River erosion", "Flooding", "Salinity", "Air pollution", "Sundarbans"],
  "Engineering & technology": ["Artificial intelligence", "Renewable energy", "Civil engineering", "Textile engineering", "Robotics", "Machine learning"],
  "Economics & business": ["Microfinance", "Garment industry", "Banking", "Remittances", "International trade", "Entrepreneurship"],
  "Society & education": ["Education", "Migration", "Gender equality", "Urban planning", "Poverty", "Social protection"],
  "Natural sciences": ["Physics", "Chemistry", "Mathematics", "Biodiversity", "Geology", "Biochemistry"],
  "Arts & humanities": ["Bengali literature", "Linguistics", "History", "Archaeology", "Architecture", "Cultural heritage"],
  "Law & governance": ["Human rights", "Public policy", "Labour law", "Local government", "Constitutional law", "Environmental law"],
};

export default function HomeSearch({ children }: { children: ReactNode }) {
  const [browse, setBrowse] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  function closeSubjects() {
    setBrowse(false);
    trigger.current?.focus();
  }
  return (
    <div onKeyDown={event => { if (browse && event.key === "Escape") closeSubjects(); }}>
      <section className="bg-borr-navy text-white pt-11 pb-10 md:pt-20 md:pb-16 px-4 sm:px-6 lg:px-8 relative overflow-hidden">
        <div className="absolute inset-0 opacity-10 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-borr-blue via-borr-navy to-borr-navy"></div>
        <div className="max-w-4xl mx-auto text-center relative z-10">
          <h1 className="text-3xl md:text-5xl font-extrabold tracking-tight mb-6">
            Research for a Better Bangladesh
          </h1>
          <p className="md:text-xl text-gray-300 mb-7 md:mb-10 max-w-2xl mx-auto">{children}</p>
          <PaperSearchForm>
              <button type="button" ref={trigger} aria-expanded={browse} aria-controls="subjects" className="py-3 hover:underline" onClick={() => {
                setBrowse(!browse);
                if (!browse) requestAnimationFrame(() => close.current?.focus());
              }}>Browse by subject</button>
              <span aria-hidden="true">·</span>
          </PaperSearchForm>
        </div>
      </section>
      <section id="subjects" hidden={!browse} className="max-w-4xl mx-auto px-6 py-8">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-bold">Browse by subject</h2>
          <button ref={close} onClick={closeSubjects}>Close ×</button>
        </div>
        <div className="grid md:grid-cols-3 gap-x-7 items-start text-sm">
          {Object.entries(subjects).map(([name, terms]) => (
            <details key={name} className="border-t open:pb-4">
              <summary className="cursor-pointer font-semibold py-4">{name}</summary>
              {terms.map(term => (
                <a key={term} className="block py-2 text-blue-700 dark:text-blue-300 hover:underline" href={`/search?q=${encodeURIComponent(term)}`}>{term}</a>
              ))}
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}