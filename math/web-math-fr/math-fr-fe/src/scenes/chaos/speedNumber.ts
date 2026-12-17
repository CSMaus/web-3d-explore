/** the number as it is written on the picture: a point for the decimal, the true minus sign; plain code, so a script can load it */
export const plain = (v: number): string => {
  const r = Number(v.toFixed(4));
  return r < 0 ? `−${Math.abs(r)}` : String(Math.abs(r));
};
