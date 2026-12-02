"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import Icon from "@/components/ui/icon";
import { formatPrice } from "@/lib/format";
import { en } from "@/lib/messages";

type Suggestion = {
  name: string;
  slug: string;
  brandName: string;
  price: number;
};

// placeholder-এ একটার পর একটা এই নামগুলো type হবে
const TYPING_WORDS = [
  "microscope...",
  "soldering iron...",
  "hot air gun...",
  "DC power supply...",
  "multimeter...",
];

export default function HeaderSearch() {
  const [text, setText] = useState("");
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [focused, setFocused] = useState(false);
  const [animated, setAnimated] = useState("");
  const boxRef = useRef<HTMLDivElement>(null);
  const paused = focused || text !== "";

  // type হওয়া ও মুছে যাওয়ার animation
  useEffect(() => {
    if (paused) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let word = 0;
    let length = 0;
    let deleting = false;
    let timer: ReturnType<typeof setTimeout>;

    function tick() {
      const current = TYPING_WORDS[word];
      length += deleting ? -1 : 1;
      setAnimated(`Search ${current.slice(0, length)}`);

      let delay = deleting ? 45 : 90;
      if (!deleting && length === current.length) {
        deleting = true;
        delay = 1500; // পুরো নাম লেখার পর একটু থামা
      } else if (deleting && length === 0) {
        deleting = false;
        word = (word + 1) % TYPING_WORDS.length;
        delay = 300;
      }
      timer = setTimeout(tick, delay);
    }

    timer = setTimeout(tick, 400);
    return () => clearTimeout(timer);
  }, [paused]);

  useEffect(() => {
    const term = text.trim();
    if (term.length < 2) return;

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/search/suggest?q=${encodeURIComponent(term)}`,
          { signal: controller.signal }
        );
        if (!res.ok) return;
        setSuggestions(await res.json());
      } catch {
        // আগের অনুরোধ বাতিল হলে এখানে আসে
      }
    }, 150);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [text]);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const showList = open && text.trim().length >= 2 && suggestions.length > 0;
  const placeholder =
    paused || !animated ? en.list.searchPlaceholder : animated;

  return (
    <form action="/products" method="get" role="search" className="w-full">
      <div ref={boxRef} className="relative">
        <label htmlFor="header-search" className="sr-only">
          {en.list.searchLabel}
        </label>
        <Icon
          name="search"
          size={20}
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-500"
        />
        <input
          id="header-search"
          type="search"
          name="q"
          value={text}
          maxLength={50}
          autoComplete="off"
          onChange={(e) => {
            setText(e.target.value);
            setOpen(true);
          }}
          onFocus={() => {
            setFocused(true);
            setOpen(true);
          }}
          onBlur={() => setFocused(false)}
          onKeyDown={(e) => {
            if (e.key === "Escape") setOpen(false);
          }}
          placeholder={placeholder}
          className="h-11 w-full rounded-lg border-2 border-transparent bg-white pl-10 pr-3 text-base text-brand-teal placeholder:text-gray-500 focus:border-brand-orange"
        />

        {showList && (
          <ul className="absolute z-50 mt-1 w-full overflow-hidden rounded-lg border border-gray-200 bg-white shadow-lg">
            {suggestions.map((s) => (
              <li key={s.slug}>
                <Link
                  href={`/products/${s.slug}`}
                  onClick={() => {
                    setOpen(false);
                    setText("");
                  }}
                  className="flex min-h-11 items-center justify-between gap-3 px-3 py-2 text-brand-teal hover:bg-brand-mist"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">
                      {s.name}
                    </span>
                    <span className="block text-xs font-semibold text-brand-blue">
                      {s.brandName}
                    </span>
                  </span>
                  <span className="shrink-0 text-sm font-bold">
                    {formatPrice(s.price)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </form>
  );
}