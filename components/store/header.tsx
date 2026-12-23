/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import CartLink from "@/components/store/cartLink";
import HeaderSearch from "@/components/store/headerSearch";
import MobileMenu from "@/components/store/mobileMenu";
import { en } from "@/lib/messages";

const linkClass =
  "inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold hover:text-white/75";

export default function Header() {
  return (
    <header className="sticky top-0 z-30 bg-brand-teal text-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2.5">
        <Link href="/" className="flex shrink-0 items-center gap-3">
          <img
            src="/logo.png"
            alt=""
            width={40}
            height={40}
            className="h-10 w-10 rounded-lg bg-white object-contain p-0.5"
          />
          <span className="font-heading text-lg font-semibold">
            {en.shopName}
          </span>
        </Link>

        <div className="order-last w-full md:order-none md:w-auto md:max-w-md md:flex-1">
          <HeaderSearch />
        </div>

        <nav className="ml-auto flex items-center gap-1">
          <div className="hidden items-center md:flex">
            <Link href="/products" className={linkClass}>
              {en.nav.shop}
            </Link>
              <Link href="/combos" className={linkClass}>
              Combos
            </Link>
            <Link href="/#brands" className={linkClass}>
              {en.nav.brands}
            </Link>
            <Link href="/blog" className={linkClass}>
              {en.nav.blog}
            </Link>
            <Link href="/contact" className={linkClass}>
              {en.nav.contact}
            </Link>
          </div>
          <CartLink />
          <MobileMenu />
        </nav>
      </div>
    </header>
  );
}