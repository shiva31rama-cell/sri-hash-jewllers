(function (root) {
  "use strict";
  const round = value => Math.round((Number(value) + Number.EPSILON) * 100) / 100;
  const number = value => {
    const parsed = Number(value);
    if (!Number.isFinite(parsed)) throw new Error("Enter valid numbers in every calculation field.");
    return parsed;
  };
  function calculateEstimate(input) {
    const weight = number(input.weight);
    const touch = number(input.touch);
    const rate = number(input.rate);
    const makingPerGram = number(input.makingPerGram || 0);
    const wastagePercent = number(input.wastagePercent || 0);
    if (weight <= 0 || weight > 100000) throw new Error("Gold weight must be greater than zero.");
    if (touch <= 0 || touch > 100) throw new Error("Touch must be between 0 and 100.");
    if (rate <= 0 || rate > 100000000) throw new Error("Enter a valid 24K / 999 reference rate.");
    if (makingPerGram < 0 || wastagePercent < 0 || wastagePercent > 100) throw new Error("Check the making charge and wastage percentage.");
    const fineness = Math.round(touch * 10);
    const baseGoldValue = round(weight * fineness / 999 * rate);
    const wastageWeight = round(weight * wastagePercent / 100);
    const wastageValue = round(wastageWeight * fineness / 999 * rate);
    const makingValue = round(weight * makingPerGram);
    const estimatedTotal = round(baseGoldValue + wastageValue + makingValue);
    return {weight,touch,fineness,fineGoldContent:round(weight*fineness/1000),rate,baseGoldValue,wastagePercent,wastageWeight,wastageValue,makingPerGram,makingValue,estimatedTotal};
  }
  root.SriHashGoldMath = { round, calculateEstimate };
})(window);
