-- CreateEnum
CREATE TYPE "EntryMethod" AS ENUM ('CASH', 'NON_CASH');

-- CreateTable
CREATE TABLE "DailyReport" (
    "id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "pic" TEXT NOT NULL,
    "pic_employee_id" TEXT,
    "pic_display_id" TEXT,
    "opening_cash" INTEGER NOT NULL,
    "opening_noncash" INTEGER NOT NULL,
    "remit_cash" INTEGER,
    "remit_transfer" INTEGER,
    "remitted" BOOLEAN NOT NULL DEFAULT false,
    "remitted_at" TIMESTAMP(3),
    "proof_path" TEXT,
    "proof_content_type" TEXT,
    "proof_size" INTEGER,
    "proof_uploaded_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "DailyReport_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "DailyReport_pic_chk" CHECK (btrim ("pic") <> ''),
    CONSTRAINT "DailyReport_pic_ids_chk" CHECK (
        (
            "pic_employee_id" IS NULL
            AND "pic_display_id" IS NULL
        )
        OR (
            "pic_employee_id" IS NOT NULL
            AND "pic_display_id" IS NOT NULL
            AND btrim ("pic_employee_id") <> ''
            AND btrim ("pic_display_id") <> ''
        )
    ),
    CONSTRAINT "DailyReport_opening_cash_chk" CHECK ("opening_cash" >= 0),
    CONSTRAINT "DailyReport_opening_noncash_chk" CHECK ("opening_noncash" >= 0),
    CONSTRAINT "DailyReport_proof_size_chk" CHECK (
        "proof_size" IS NULL
        OR "proof_size" >= 0
    ),
    CONSTRAINT "DailyReport_remit_cash_chk" CHECK (
        "remit_cash" IS NULL
        OR "remit_cash" >= 0
    ),
    CONSTRAINT "DailyReport_remit_transfer_chk" CHECK (
        "remit_transfer" IS NULL
        OR "remit_transfer" >= 0
    ),
    CONSTRAINT "DailyReport_remitted_chk" CHECK (
        NOT "remitted"
        OR (
            "remit_cash" IS NOT NULL
            AND "remit_transfer" IS NOT NULL
        )
    ),
    CONSTRAINT "DailyReport_remit_proof_chk" CHECK (
        NOT "remitted"
        OR "remit_transfer" = 0
        OR "proof_path" IS NOT NULL
    )
);

-- CreateTable
CREATE TABLE "DailyReportEntry" (
    "id" TEXT NOT NULL,
    "seq" SERIAL NOT NULL,
    "report_id" TEXT NOT NULL,
    "method" "EntryMethod" NOT NULL,
    "name" TEXT NOT NULL,
    "note" TEXT,
    "income" INTEGER NOT NULL DEFAULT 0,
    "expense" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "DailyReportEntry_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "DailyReportEntry_amount_chk" CHECK (
        "income" >= 0
        AND "expense" >= 0
        AND (
            ("income" > 0) <> ("expense" > 0)
        )
    )
);

-- CreateTable
CREATE TABLE "DailyReportLog" (
    "id" TEXT NOT NULL,
    "seq" SERIAL NOT NULL,
    "report_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "user_name" TEXT NOT NULL,
    "user_role" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "detail" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "DailyReportLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "DailyReport_date_key" ON "DailyReport" ("date");

-- CreateIndex
CREATE UNIQUE INDEX "DailyReport_proof_path_key" ON "DailyReport" ("proof_path");

-- CreateIndex
CREATE INDEX "DailyReportEntry_report_id_seq_idx" ON "DailyReportEntry" ("report_id", "seq");

-- CreateIndex
CREATE INDEX "DailyReportLog_report_id_seq_idx" ON "DailyReportLog" ("report_id", "seq");

-- AddForeignKey
ALTER TABLE "DailyReportEntry"
ADD CONSTRAINT "DailyReportEntry_report_id_fkey" FOREIGN KEY ("report_id") REFERENCES "DailyReport" ("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DailyReportLog"
ADD CONSTRAINT "DailyReportLog_report_id_fkey" FOREIGN KEY ("report_id") REFERENCES "DailyReport" ("id") ON DELETE CASCADE ON UPDATE CASCADE;