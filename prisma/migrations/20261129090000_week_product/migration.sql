-- «Producto de la semana»: uno solo a la vez, lo garantiza saveProduct.
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "weekProduct" BOOLEAN NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS "Product_weekProduct_idx" ON "Product"("weekProduct");
