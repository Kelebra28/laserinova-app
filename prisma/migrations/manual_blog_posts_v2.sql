-- Campos que pide el blog de la tienda. Solo agrega columnas a BlogPost.
ALTER TABLE `BlogPost`
  ADD COLUMN `dek` TEXT NULL,
  ADD COLUMN `badge` VARCHAR(191) NULL,
  ADD COLUMN `faqs` JSON NULL,
  ADD COLUMN `related` JSON NULL,
  ADD COLUMN `ctaTitle` VARCHAR(191) NULL,
  ADD COLUMN `ctaText` TEXT NULL,
  ADD COLUMN `ctaWhatsapp` TEXT NULL;
