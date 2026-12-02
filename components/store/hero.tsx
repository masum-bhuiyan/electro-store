/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import Icon from "@/components/ui/icon";
import { buttonClass } from "@/components/ui/button";
import TrustStrip from "@/components/store/trustStrip";
import { en } from "@/lib/messages";
import { WHATSAPP_NUMBER } from "@/lib/whatsapp";

// ফোনে Shop Now-এর পাশের হালকা লেখা (i18n করার সময় messages.ts-এ যাবে)
const MOBILE_HINT = "Find the Right Tool for Your Repair Bench";

export default function Hero() {
  return (
    <section className="relative isolate flex flex-col overflow-hidden bg-brand-teal text-white md:min-h-[calc(100svh-4.5rem)]">
      {/* ফোনে: গোল কোণের ছবির কার্ড। ডেস্কটপে: পুরো হিরোর পেছনের ছবি */}
      <div className="relative mx-4 mt-4 aspect-[4/3] overflow-hidden rounded-2xl md:absolute md:inset-0 md:-z-20 md:m-0 md:aspect-auto md:rounded-none">
        <img
          src="/hero-desktop.webp"
          alt=""
          fetchPriority="high"
          className="absolute inset-0 h-full w-full object-cover object-[85%_center] md:object-[72%_center]"
        />
      </div>

      {/* গাঢ় ওভারল শুধু ডেস্কটপে (বাঁ দিকের লেখার জন্য) */}
      <div className="absolute inset-0 -z-10 hidden md:block md:bg-[linear-gradient(90deg,rgba(17,44,45,.92)_0%,rgba(17,44,45,.8)_30%,rgba(17,44,45,.45)_48%,rgba(17,44,45,.05)_62%,rgba(17,44,45,0)_100%)]" />

      <div className="mx-auto flex w-full max-w-6xl flex-1 items-center px-4 pb-6 pt-4 md:py-10">
        <div className="w-full max-w-xl md:[text-shadow:0_2px_14px_rgba(0,0,0,0.5)]">
          <p className="text-xs font-bold tracking-widest text-sky-300 md:text-sm">
            {en.hero.eyebrow}
          </p>
          {/* ফোনে চোখে দেখা যাবে না, কিন্তু Google ও screen reader পড়তে পারবে */}
          <h1 className="sr-only font-heading font-bold leading-tight md:not-sr-only md:mt-3 md:text-5xl lg:text-6xl">
            {en.hero.title1}
            <br />
            {en.hero.title2}
          </h1>
          <p className="hidden leading-relaxed text-white/85 md:mt-4 md:block md:text-lg">
            {en.hero.text}
          </p>

          <div className="mt-3 flex items-center gap-3 md:mt-6">
            {/* শুধু ফোনে: হালকা লেখা + ডান দিকে arrow */}
            <div className="flex flex-1 items-center gap-2 md:hidden">
              <p className="flex-1 text-sm leading-snug text-white/75">
                {MOBILE_HINT}
              </p>
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-6 w-6 shrink-0 text-brand-orange"
              >
                <path d="M4 12h16M14 6l6 6-6 6" />
              </svg>
            </div>

            <Link
              href="/products"
              className={`${buttonClass("primary", "lg")} shrink-0 whitespace-nowrap`}
            >
              {en.hero.shop}
            </Link>

            {/* WhatsApp button শুধু ডেস্কটপে */}
            <div className="hidden md:block">
              <a
                href={`https://wa.me/${WHATSAPP_NUMBER}`}
                target="_blank"
                rel="noopener noreferrer"
                className={`${buttonClass("light", "lg")} whitespace-nowrap`}
              >
                <Icon name="chat" size={20} />
                {en.hero.whatsapp}
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* ট্রাস্ট বক্স শুধু ডেস্কটপে */}
      <div className="hidden w-full md:block">
        <TrustStrip />
      </div>
    </section>
  );
}