/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import Icon from "@/components/ui/icon";
import { buttonClass } from "@/components/ui/button";
import TrustStrip from "@/components/store/trustStrip";
import { en } from "@/lib/messages";
import { WHATSAPP_NUMBER } from "@/lib/whatsapp";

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

      <div className="mx-auto flex w-full max-w-6xl flex-1 items-center px-4 pb-8 pt-6 md:py-10">
        <div className="max-w-xl md:[text-shadow:0_2px_14px_rgba(0,0,0,0.5)]">
          <p className="text-xs font-bold tracking-widest text-sky-300 md:text-sm">
            {en.hero.eyebrow}
          </p>
          <h1 className="mt-3 font-heading text-4xl font-bold leading-tight md:text-5xl lg:text-6xl">
            {en.hero.title1}
            <br />
            {en.hero.title2}
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-white/85 md:text-lg">
            {en.hero.text}
          </p>
          <div className="mt-6 flex gap-3">
            <Link
              href="/products"
              className={`${buttonClass("primary", "lg")} flex-1 md:flex-none`}
            >
              {en.hero.shop}
            </Link>
            <a
              href={`https://wa.me/${WHATSAPP_NUMBER}`}
              target="_blank"
              rel="noopener noreferrer"
              className={`${buttonClass("light", "lg")} flex-1 md:flex-none`}
            >
              <Icon name="chat" size={20} />
              {en.hero.whatsapp}
            </a>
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