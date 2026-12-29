"use client";

import { useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { Search } from "lucide-react";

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

function watchWidth(change: () => void) {
  const wide = window.matchMedia("(min-width: 660px)");
  wide.addEventListener("change", change);
  return () => wide.removeEventListener("change", change);
}

export default function HomeSearch({ children }: { children: ReactNode }) {
  const wide = useSyncExternalStore(watchWidth, () => window.matchMedia("(min-width: 660px)").matches, () => false);
  const [browse, setBrowse] = useState(false);
  const [advanced, setAdvanced] = useState(false);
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
          <form action="/search" className="max-w-2xl mx-auto" onSubmit={event => {
            const form = event.currentTarget;
            const from = form.querySelector<HTMLInputElement>('[name="yearFrom"]');
            const to = form.querySelector<HTMLInputElement>('[name="yearTo"]');
            if (from && to && from.valueAsNumber > to.valueAsNumber) {
              event.preventDefault();
              to.setCustomValidity("Select an end year on or after the start year.");
              to.reportValidity();
              to.setCustomValidity("");
            }
          }}>
            <div className="flex items-center bg-white rounded-lg p-1 shadow-2xl focus-within:ring-2 focus-within:ring-borr-blue">
              <Search className="w-5 h-5 md:w-6 md:h-6 text-gray-400 ml-2 md:ml-3" />
              <input type="text" name="q" aria-label="Search BORR" required minLength={2}
                placeholder={wide ? "Search by title, author, institution or keyword" : "Search papers"} className="flex-1 min-w-0 bg-white text-gray-900 px-2 py-3 md:px-4 md:py-4 md:text-lg placeholder:text-gray-600 focus:outline-none" />
              <button type="submit" className="bg-borr-blue hover:bg-blue-700 text-white font-semibold py-3 px-4 md:px-8 rounded-md">Search</button>
            </div>
            <div className="mt-3 flex justify-center items-center gap-3 sm:gap-4 text-[13px] sm:text-sm text-blue-100">
              <button type="button" ref={trigger} aria-expanded={browse} aria-controls="subjects" className="py-3 hover:underline" onClick={() => {
                setBrowse(!browse);
                if (!browse) requestAnimationFrame(() => close.current?.focus());
              }}>Browse by subject</button>
              <span aria-hidden="true">·</span>
              <button type="button" aria-expanded={advanced} aria-controls="filters" className="py-3 hover:underline" onClick={() => setAdvanced(!advanced)}>Advanced search</button>
            </div>
            <div id="filters" hidden={!advanced}>
              {advanced && <div className="border-t border-white/20 pt-4 flex flex-wrap items-center justify-center gap-4 text-left text-sm">
                {(["yearFrom", "yearTo"] as const).map(name => (
                  <label key={name}>{name === "yearFrom" ? "From year" : "To year"}
                    <input type="number" name={name} min="1000" max="2100" placeholder="YYYY" className="block bg-white text-gray-900 mt-1 w-28 p-2 rounded" />
                  </label>
                ))}
                <label><input type="checkbox" name="access" value="Open Access" /> Open access only</label>
                <button type="button" className="hover:underline" onClick={event => {
                  event.currentTarget.parentElement?.querySelectorAll("input").forEach(input => {
                    if (input.type === "checkbox") input.checked = false;
                    else input.value = "";
                  });
                }}>Clear filters</button>
              </div>}
            </div>
          </form>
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
