"use client";

import { useState, useSyncExternalStore, type ReactNode } from "react";
import { Search } from "lucide-react";
import { TOP_FIELDS, PAPER_TYPES } from "@/lib/fields";

function watchWidth(change: () => void) {
  const wide = window.matchMedia("(min-width: 660px)");
  wide.addEventListener("change", change);
  return () => wide.removeEventListener("change", change);
}

type Values = Partial<Record<"q" | "field" | "institution" | "type" | "yearFrom" | "yearTo" | "access" | "sort", string>>;

export default function PaperSearchForm({ initial = {}, children }: { initial?: Values; children?: ReactNode }) {
  const home = Boolean(children);
  const wide = useSyncExternalStore(watchWidth, () => window.matchMedia("(min-width: 660px)").matches, () => false);
  const [open, setOpen] = useState(!home && (!initial.q || Object.entries(initial).some(([k,v]) => k !== "q" && v)));
  const [message, setMessage] = useState("");
  const control = "block w-full min-w-0 rounded-md border border-gray-300 bg-white px-2 py-2 mt-1 text-sm text-gray-900 dark:bg-gray-800 dark:border-gray-600 dark:text-white";

  return (
    <form action="/search" method="get" role="search" className={home ? "max-w-2xl mx-auto" : "mb-6"}
      onChange={() => setMessage("")} onSubmit={event => {
        const form = event.currentTarget;
        const data = new FormData(form);
        const value = (key: string) => String(data.get(key) || "").trim();
        const keyword = value("q");
        const needsKeyword = value("field") || value("institution");
        const standalone = value("type") || value("access") || value("yearFrom") || value("yearTo");
        if (keyword.length < 2 && (keyword || needsKeyword || !standalone)) {
          event.preventDefault();
          setMessage(needsKeyword ? "Add a keyword of at least two characters to search by field or affiliation." : "Enter at least two characters, or choose a year, publication type or access filter.");
          (form.elements.namedItem("q") as HTMLInputElement).focus();
        } else if (value("yearFrom") && value("yearTo") && Number(value("yearFrom")) > Number(value("yearTo"))) {
          event.preventDefault();
          setOpen(true);
          setMessage("The end year must be the same as or later than the start year.");
        } else {
          event.preventDefault();
          const params = new URLSearchParams();
          data.forEach((_, key) => { if (value(key)) params.set(key, value(key)); });
          window.location.assign(`/search?${params.toString()}`);
        }
      }}>
      <div className={`flex items-center bg-white rounded-lg p-1 focus-within:ring-2 focus-within:ring-borr-blue ${home ? "shadow-2xl" : "border border-gray-300 dark:border-gray-700 dark:bg-gray-900"}`}>
        <Search className="w-5 h-5 md:w-6 md:h-6 text-gray-400 ml-2 md:ml-3" />
        <input type="text" name="q" aria-label="Search BORR" maxLength={120} defaultValue={initial.q}
          placeholder={wide ? "Search by title, author, institution or keyword" : "Search papers"}
          className={`flex-1 min-w-0 bg-transparent text-gray-900 px-2 py-3 md:px-4 md:py-4 md:text-lg placeholder:text-gray-600 focus:outline-none ${home ? "" : "dark:text-white dark:placeholder:text-gray-400"}`} />
        <button type="submit" className="bg-borr-blue hover:bg-blue-700 text-white font-semibold py-3 px-4 md:px-8 rounded-md">Search</button>
      </div>
      <div className={`flex items-center gap-3 text-sm ${home ? "mt-3 text-blue-100 justify-center" : "text-borr-navy dark:text-blue-200"}`}>
        {children}
        <button type="button" aria-expanded={open} aria-controls="filters" className="py-3 hover:underline" onClick={() => setOpen(!open)}>Advanced search</button>
      </div>
      {message && <p role="alert" className={`mb-3 text-sm ${home ? "text-white" : "text-red-700 dark:text-red-300"}`}>{message}</p>}
      <div id="filters" hidden={!open} className="bg-white dark:bg-gray-900 text-gray-800 dark:text-gray-100 border dark:border-gray-700 rounded-lg text-sm p-4 text-left" onInvalidCapture={() => setOpen(true)}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="min-w-0">Field
            <select name="field" defaultValue={initial.field} className={control}>
              <option value="">All fields</option>
              {TOP_FIELDS.map(f => <option key={f}>{f}</option>)}
            </select>
          </label>
          <label>Author affiliation
            <input name="institution" maxLength={100} placeholder="e.g. University of Dhaka" defaultValue={initial.institution} className={control} />
          </label>
          <p className="sm:col-span-2 -mt-2 text-xs text-gray-600 dark:text-gray-300">Field and affiliation require a keyword. Other filters work without one.</p>
          <div className="grid grid-cols-2 gap-2">
            <label>From year<input type="number" name="yearFrom" min="1000" max="2100" placeholder="YYYY" defaultValue={initial.yearFrom} className={control} /></label>
            <label>To year<input type="number" name="yearTo" min="1000" max="2100" placeholder="YYYY" defaultValue={initial.yearTo} className={control} /></label>
          </div>
          <label>Publication type
            <select name="type" defaultValue={initial.type} className={control}>
              <option value="">All types</option>
              {PAPER_TYPES.map(type => <option key={type}>{type}</option>)}
            </select>
          </label>
          <label>Access
            <select name="access" defaultValue={initial.access} className={control}>
              <option value="">Any access</option><option value="Open Access">Open access only</option>
            </select>
          </label>
          <label>Sort by
            <select name="sort" defaultValue={initial.sort} className={control}>
              <option value="">Best match</option><option value="newest">Newest first</option><option value="cited">Most cited</option>
            </select>
          </label>
        </div>
        <div className="flex justify-end items-center gap-5 mt-5">
          <button type="button" className="hover:underline" onClick={event => {
            event.currentTarget.form?.querySelectorAll<HTMLInputElement | HTMLSelectElement>("#filters input, #filters select").forEach(el => { el.value = ""; });
            setMessage("");
          }}>Clear fields</button>
          <button type="submit" className="rounded-md bg-borr-blue hover:bg-blue-700 text-white font-medium px-5 py-2.5">Apply filters</button>
        </div>
      </div>
    </form>
  );
}
