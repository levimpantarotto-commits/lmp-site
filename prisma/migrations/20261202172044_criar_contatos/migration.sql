-- CreateTable
CREATE TABLE "contatos" (
    "id" TEXT NOT NULL,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "nome" TEXT NOT NULL,
    "empresa" TEXT NOT NULL,
    "whatsapp" TEXT NOT NULL,
    "mensagem" TEXT,
    "pagina" TEXT,
    "referrer" TEXT,
    "utm_source" TEXT,
    "utm_medium" TEXT,
    "utm_campaign" TEXT,
    "utm_term" TEXT,
    "utm_content" TEXT,
    "user_agent" TEXT,
    "ip_hash" TEXT,
    "status" TEXT NOT NULL DEFAULT 'novo',

    CONSTRAINT "contatos_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "contatos_criado_em_idx" ON "contatos"("criado_em");

-- CreateIndex
CREATE INDEX "contatos_ip_hash_criado_em_idx" ON "contatos"("ip_hash", "criado_em");

-- CreateIndex
CREATE INDEX "contatos_whatsapp_criado_em_idx" ON "contatos"("whatsapp", "criado_em");
