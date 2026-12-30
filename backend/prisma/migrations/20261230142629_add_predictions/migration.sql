-- CreateTable
CREATE TABLE "Prediction" (
    "playerId" INTEGER NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "estimateEur" INTEGER NOT NULL,
    "listedEur" INTEGER NOT NULL,

    CONSTRAINT "Prediction_pkey" PRIMARY KEY ("playerId")
);

-- AddForeignKey
ALTER TABLE "Prediction" ADD CONSTRAINT "Prediction_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "Player"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
