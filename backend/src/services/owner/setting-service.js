import { prisma } from "../../lib/database.js";
import { validate } from "../../validation/validation.js";
import { updateOnlineSettingValidation } from "../../validation/owner/setting-validation.js";
import { getPricePercentages } from "../../utils/online-price.js";

const getOnlineSetting = async () => {
  const { online, credit } = await getPricePercentages();

  return { online_percentage: online, credit_percentage: credit };
};

const updateOnlineSetting = async (request) => {
  const req = validate(updateOnlineSettingValidation, request);

  const setting = await prisma.storeSetting.upsert({
    where: { id: 1 },
    update: {
      online_percentage: req.online_percentage,
      credit_percentage: req.credit_percentage,
    },
    create: {
      id: 1,
      online_percentage: req.online_percentage,
      credit_percentage: req.credit_percentage,
    },
  });

  return {
    online_percentage: setting.online_percentage,
    credit_percentage: setting.credit_percentage,
  };
};

export default { getOnlineSetting, updateOnlineSetting };
