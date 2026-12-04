export function hasValidEan13CheckDigit(data: string) {
  if (!/^\d{13}$/.test(data)) return false;

  let sum = 0;
  for (let index = 0; index < data.length; index++) {
    const weight = index % 2 === 0 ? 1 : 3;
    sum += Number(data[index]) * weight;
  }

  return sum % 10 === 0;
}
