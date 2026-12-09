-- Cobro en USDT/USDC a la wallet propia: un registro por pedido con la red, el token, el importe único y el hash de la transacción.
-- CreateTable
CREATE TABLE `CryptoPayment` (
    `id` VARCHAR(191) NOT NULL,
    `orderId` VARCHAR(191) NOT NULL,
    `network` VARCHAR(16) NOT NULL,
    `token` VARCHAR(8) NOT NULL,
    `address` VARCHAR(64) NOT NULL,
    `amount` DECIMAL(18, 6) NOT NULL,
    `status` VARCHAR(16) NOT NULL DEFAULT 'PENDING',
    `txHash` VARCHAR(100) NULL,
    `received` DECIMAL(18, 6) NULL,
    `checkedAt` DATETIME(3) NULL,
    `confirmedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `CryptoPayment_orderId_key`(`orderId`),
    UNIQUE INDEX `CryptoPayment_txHash_key`(`txHash`),
    INDEX `CryptoPayment_network_token_status_idx`(`network`, `token`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `CryptoPayment` ADD CONSTRAINT `CryptoPayment_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `Order`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

