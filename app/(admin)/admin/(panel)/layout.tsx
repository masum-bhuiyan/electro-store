import { logoutAction } from "@/app/(admin)/admin/actions";
import AdminShell, { type NavGroup } from "@/components/admin/adminShell";
import LangSwitch from "@/components/admin/langSwitch";
import AdminLangProvider from "@/components/admin/adminLangProvider";
import { getAdminLang } from "@/modules/settings/adminLang";
import { ADMIN_TEXT } from "@/lib/adminText";
import { requireStaff } from "@/modules/auth/session";

export default async function PanelLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const staff = await requireStaff();
  const can = (p: (typeof staff.permissions)[number]) =>
    staff.permissions.includes(p);

  const lang = await getAdminLang(staff.id);
  const t = ADMIN_TEXT[lang];
  const n = t.nav;

  const all: (NavGroup & { show: boolean[] })[] = [
    {
      title: "",
      items: [{ label: n.dashboard, href: "/admin" }],
      show: [true],
    },
    {
      title: n.salesGroup,
      items: [
        { label: n.pos, href: "/admin/pos" },
        { label: n.salesList, href: "/admin/sales" },
        { label: n.orders, href: "/admin/orders" },
        { label: n.packages, href: "/admin/pos/packages" },
      ],
      show: [
        can("pos.sell"),
        can("pos.sell"),
        can("orders.view"),
        can("products.edit"),
      ],
    },
    {
      title: n.productGroup,
      items: [
        { label: n.products, href: "/admin/products" },
        { label: n.stock, href: "/admin/stock" },
        { label: n.catalog, href: "/admin/catalog" },
      ],
      show: [can("products.view"), can("stock.view"), can("catalog.manage")],
    },
    {
      title: n.purchaseGroup,
      items: [
        { label: n.purchases, href: "/admin/purchases" },
        { label: n.suppliers, href: "/admin/suppliers" },
      ],
      show: [can("purchase.manage"), can("purchase.manage")],
    },
    {
      title: n.returnGroup,
      items: [
        { label: n.saleReturn, href: "/admin/returns/sale" },
        { label: n.purchaseReturn, href: "/admin/returns/purchase" },
      ],
      show: [can("pos.sell"), can("purchase.manage")],
    },
    {
      title: n.customerGroup,
      items: [{ label: n.customers, href: "/admin/customers" }],
      show: [can("customers.view")],
    },
    {
      title: n.moneyGroup,
      items: [
        { label: n.expenses, href: "/admin/expenses" },
        { label: n.cash, href: "/admin/cash" },
        { label: n.cashbook, href: "/admin/cashbook" },
        { label: n.closing, href: "/admin/closing" },
      ],
      show: [
        can("money.manage"),
        can("money.manage"),
        can("money.manage"),
        can("money.manage"),
      ],
    },
    {
      title: n.reportGroup,
      items: [
        { label: n.salesReport, href: "/admin/reports/sales" },
        { label: n.profit, href: "/admin/reports/profit" },
        { label: n.belowCost, href: "/admin/reports/below-cost" },
        { label: n.moneyOut, href: "/admin/reports/money-out" },
      ],
      show: [
        can("reports.view"),
        can("ownerFinance.view"),
        can("ownerFinance.view"),
        can("money.manage"),
      ],
    },
    {
      title: n.blogGroup,
      items: [{ label: n.blogPosts, href: "/admin/blog" }],
      show: [can("blog.manage")],
    },
    {
      title: n.settingsGroup,
      items: [
        { label: n.staff, href: "/admin/staff" },
        { label: n.tracking, href: "/admin/settings/tracking" },
      ],
      show: [can("staff.manage"), can("staff.manage")],
    },
  ];

  const groups: NavGroup[] = all
    .map((g) => ({
      title: g.title,
      items: g.items.filter((_, i) => g.show[i]),
    }))
    .filter((g) => g.items.length > 0);

  return (
    <AdminShell
      groups={groups}
      text={t.shell}
      userLabel={`${staff.name} (${t.roles[staff.role]})`}
      logoutSlot={
        <div className="flex items-center gap-2">
          <LangSwitch lang={lang} />
          <form action={logoutAction}>
            <button
              type="submit"
              className="rounded-md border border-gray-300 px-3 py-1.5 hover:bg-gray-50"
            >
              {t.logout}
            </button>
          </form>
        </div>
      }
    >
       <AdminLangProvider lang={lang}>{children}</AdminLangProvider>
      {children}
    </AdminShell>
  );
}