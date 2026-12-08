import Joi from "joi";

export const updateOnlineSettingValidation = Joi.object({
  online_percentage: Joi.number().min(0).max(100).precision(2).required(),
  credit_percentage: Joi.number().min(0).max(100).precision(2).required(),
});
