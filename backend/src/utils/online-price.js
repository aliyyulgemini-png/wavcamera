import { prisma } from "../lib/database.js";

export const getPricePercentages = async () => {
  const setting = await prisma.storeSetting.findUnique({ where: { id: 1 } });

  return {
    online: setting?.online_percentage ?? 0,
    credit: setting?.credit_percentage ?? 0,
  };
};

export const applyPercentage = (price, percentage) =>
  price + Math.round((price * percentage) / 100);
