"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";

function sanitizeBackQs(back: string | null): string {
  if (!back) return "";
  try {
    return new URLSearchParams(back).toString();
  } catch {
    return "";
  }
}

export default function BackToSearchLink() {
  const searchParams = useSearchParams();
  const backQs = sanitizeBackQs(searchParams.get("back"));
  const backHref = backQs ? `/search?${backQs}` : "/search";

  return (
    <Link
      prefetch={false}
      href={backHref}
      className="inline-flex items-center text-sm font-medium text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100 mb-8 transition-colors"
    >
      <ArrowLeft className="w-4 h-4 mr-2" /> Back to Search
    </Link>
  );
}
