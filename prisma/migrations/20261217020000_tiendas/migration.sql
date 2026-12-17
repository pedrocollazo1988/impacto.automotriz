-- Tiendas (sucursales) por provincia y municipio, con existencias por tienda.
-- Solo añade tablas y columnas: no borra ni cambia datos existentes.

-- AlterTable
ALTER TABLE `OrderDelivery` ADD COLUMN `storeId` INTEGER NULL;

-- AlterTable
ALTER TABLE `OrderItem` ADD COLUMN `storeAlloc` JSON NULL;

-- CreateTable
CREATE TABLE `Store` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `slug` VARCHAR(191) NOT NULL,
    `name` VARCHAR(120) NOT NULL,
    `provinceId` INTEGER NOT NULL,
    `municipalityId` INTEGER NOT NULL,
    `address` VARCHAR(300) NOT NULL,
    `reference` VARCHAR(200) NULL,
    `lat` DECIMAL(9, 6) NULL,
    `lng` DECIMAL(9, 6) NULL,
    `phone` VARCHAR(30) NULL,
    `phone2` VARCHAR(30) NULL,
    `whatsapp` VARCHAR(20) NULL,
    `email` VARCHAR(160) NULL,
    `hours` VARCHAR(160) NULL,
    `hoursEn` VARCHAR(160) NULL,
    `isMain` BOOLEAN NOT NULL DEFAULT false,
    `pickup` BOOLEAN NOT NULL DEFAULT true,
    `active` BOOLEAN NOT NULL DEFAULT true,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Store_slug_key`(`slug`),
    INDEX `Store_provinceId_municipalityId_idx`(`provinceId`, `municipalityId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `StoreStock` (
    `storeId` INTEGER NOT NULL,
    `productId` INTEGER NOT NULL,
    `qty` INTEGER NOT NULL DEFAULT 0,
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `StoreStock_productId_idx`(`productId`),
    PRIMARY KEY (`storeId`, `productId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `Store` ADD CONSTRAINT `Store_provinceId_fkey` FOREIGN KEY (`provinceId`) REFERENCES `Province`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Store` ADD CONSTRAINT `Store_municipalityId_fkey` FOREIGN KEY (`municipalityId`) REFERENCES `Municipality`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `StoreStock` ADD CONSTRAINT `StoreStock_storeId_fkey` FOREIGN KEY (`storeId`) REFERENCES `Store`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `StoreStock` ADD CONSTRAINT `StoreStock_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `Product`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- Datos: la tienda de Artemisa pasa a ser la tienda principal y recibe todas
-- las existencias actuales, así nada cambia para el cliente hasta que se creen
-- más tiendas. La dirección es la que se guardó en Panel → Contenido →
-- «Contacto · mapa» (o la de fábrica). Si la base aún no tiene provincias
-- (sitio nuevo) no se crea nada: la primera tienda del panel hará este reparto.
INSERT INTO `Store` (`slug`, `name`, `provinceId`, `municipalityId`, `address`, `phone`, `phone2`, `whatsapp`, `email`, `hours`, `hoursEn`, `isMain`, `pickup`, `active`, `sortOrder`, `updatedAt`)
SELECT 'artemisa', 'Tienda Artemisa', m.`provinceId`, m.`id`,
       LEFT(COALESCE(NULLIF(TRIM((SELECT cb.`subtitle` FROM `ContentBlock` cb WHERE cb.`key` = 'contacto-mapa' AND cb.`lang` = 'es' LIMIT 1)), ''), 'Calle 33 No. 4008 e/ 40 y 42, Artemisa, Cuba'), 300),
       '+53 50387663', '+53 49367806', '5354099988', 'ventas@impactoautomotriz.com',
       'Lunes a viernes de 8:30 a 16:30', 'Monday to Friday, 8:30 am to 4:30 pm',
       true, true, true, 0, CURRENT_TIMESTAMP(3)
FROM `Municipality` m
JOIN `Province` p ON p.`id` = m.`provinceId`
WHERE p.`code` = 'CU-15' AND m.`name` = 'Artemisa'
LIMIT 1;

INSERT INTO `StoreStock` (`storeId`, `productId`, `qty`, `updatedAt`)
SELECT s.`id`, pr.`id`, GREATEST(pr.`stock`, 0), CURRENT_TIMESTAMP(3)
FROM `Store` s CROSS JOIN `Product` pr
WHERE s.`slug` = 'artemisa';
