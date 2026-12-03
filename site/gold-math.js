(function (root) {
  "use strict";
  const money = value => Math.round((Number(value) + Number.EPSILON) * 100) / 100;
  const number = value => Number.isFinite(Number(value)) ? Number(value) : 0;
  const toFineness = (value, mode) => {
    const n = number(value);
    if (mode === "touch") return n * 10;
    if (mode === "karat") {
      const grades = {14:585,18:750,20:833,22:916,23:958,24:999};
      return grades[n] || (n / 24 * 999);
    }
    return n;
  };
  function calculateEstimate(input) {
    const weight = number(input.weight);
    const touch = number(input.touch);
    const rate = number(input.rate);
    const makingPerGram = number(input.makingPerGram);
    const wastagePercent = number(input.wastagePercent);
    const gstRate = input.gstRegistered ? 3 : 0;
    if (weight <= 0 || weight > 100000) throw new Error("Enter a valid jewellery weight.");
    if (touch <= 0 || touch > 100) throw new Error("Enter purity from 0.01 to 100 Touch.");
    if (rate <= 0 || rate > 100000000) throw new Error("Enter a valid 24K (999) reference rate.");
    if (makingPerGram < 0 || wastagePercent < 0 || wastagePercent > 100) throw new Error("Check the making charge and wastage inputs.");
    const fineness = toFineness(touch,"touch");
    const baseGoldValue = money(weight * (fineness / 999) * rate);
    const wastageWeight = money(weight * wastagePercent / 100);
    const wastageValue = money(wastageWeight * (fineness / 999) * rate);
    const makingValue = money(weight * makingPerGram);
    const subtotal = money(baseGoldValue + wastageValue + makingValue);
    const gstAmount = money(subtotal * gstRate / 100);
    return {
      weight,touch,fineness:money(fineness),fineGoldContent:money(weight*fineness/1000),
      rate,baseGoldValue,wastagePercent,wastageWeight,wastageValue,makingPerGram,makingValue,
      subtotal,gstRate,gstAmount,total:money(subtotal+gstAmount)
    };
  }
  root.GoldMath = {money,toFineness,calculateEstimate};
})(window);
