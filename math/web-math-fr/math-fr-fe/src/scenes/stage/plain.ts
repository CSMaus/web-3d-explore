import { language } from "@/lib/lang";

/**
 * the number as it is written on the picture: the true minus sign and the decimal sign of the language of the page, the same as in the text of the
 * page (a comma in Russian and French, a point in English and Korean); `lang` names another language, for a test or a script
 */
const COMMA_LANGUAGES = ["ru", "fr"];

/** the decimal sign of a language */
export const decimalOf = (lang: string = language()): string => (COMMA_LANGUAGES.includes(lang) ? "," : ".");

export const plain = (v: number): string => plainTo(v, 4);

/** the same with at most this many digits after the decimal sign */
export const plainTo = (v: number, digits: number, lang?: string): string => {
  const r = Number(v.toFixed(digits));
  const text = String(Math.abs(r)).replace(".", decimalOf(lang));
  return r < 0 ? `−${text}` : text;
};

/** the number with exactly this many digits after the decimal sign, trailing zeros kept: 6,00 in Russian and French, 6.00 in English and Korean, with the true minus sign */
export const fixedTo = (v: number, digits: number, lang?: string): string => {
  const r = Number(v.toFixed(digits));
  const text = Math.abs(r).toFixed(digits).replace(".", decimalOf(lang));
  return r < 0 ? `−${text}` : text;
};

// a number inside a formula: a digit, a decimal sign and a digit
const DECIMAL = /(\d)[.,](\d)/g;
// a colour command keeps its argument (a colour may hold a point), so only the text between such arguments is set again
const COLOUR = /(\\textcolor\{[^}]*\})/;

/**
 * the tex of a formula with its decimal signs in the language of the page: in a language with a comma the sign is set `{,}`, so TeX does not put a space after it
 * and the number reads as one; in a language with a point it is the point. a number written in the tex with a point and a number made by `plain` are set alike
 */
export const localTex = (tex: string, lang?: string): string => {
  const sign = decimalOf(lang) === "," ? "{,}" : ".";
  return tex
    .split(COLOUR)
    .map((part) => (COLOUR.test(part) ? part : part.replace(DECIMAL, `$1${sign}$2`)))
    .join("");
};
