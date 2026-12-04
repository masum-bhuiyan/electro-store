-- AlterTable
ALTER TABLE "ProductVariant" ADD COLUMN     "wholesalePrice1" DECIMAL(12,2),
ADD COLUMN     "wholesalePrice2" DECIMAL(12,2),
ADD COLUMN     "wholesaleQty1" INTEGER,
ADD COLUMN     "wholesaleQty2" INTEGER;
