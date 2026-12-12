-- CreateTable
CREATE TABLE "SalePackage" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "coverImage" TEXT,
    "description" TEXT,
    "showOnWebsite" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "minPercent" INTEGER NOT NULL DEFAULT 60,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SalePackage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SalePackageItem" (
    "id" TEXT NOT NULL,
    "packageId" TEXT NOT NULL,
    "variantId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unitPrice" DECIMAL(12,2) NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "SalePackageItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "SalePackage_slug_key" ON "SalePackage"("slug");

-- CreateIndex
CREATE INDEX "SalePackage_isActive_showOnWebsite_idx" ON "SalePackage"("isActive", "showOnWebsite");

-- CreateIndex
CREATE INDEX "SalePackageItem_packageId_idx" ON "SalePackageItem"("packageId");

-- CreateIndex
CREATE INDEX "SalePackageItem_variantId_idx" ON "SalePackageItem"("variantId");

-- CreateIndex
CREATE UNIQUE INDEX "SalePackageItem_packageId_variantId_key" ON "SalePackageItem"("packageId", "variantId");

-- AddForeignKey
ALTER TABLE "SalePackageItem" ADD CONSTRAINT "SalePackageItem_packageId_fkey" FOREIGN KEY ("packageId") REFERENCES "SalePackage"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SalePackageItem" ADD CONSTRAINT "SalePackageItem_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "ProductVariant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
