import ProductListMemory from "@/components/admin/productListMemory";

export default function ProductsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <ProductListMemory />
      {children}
    </>
  );
}