// settings of the explain scripts; the model is a setting (env EXPLAIN_MODEL overrides the default)

export const DEFAULT_MODEL = "gpt-6.1-terra";
export const MAX_ATTEMPTS = 3;
export const MAX_ROUNDS = 3;
export const PREVIOUS_STEPS = 2;
export const RESPONSES_URL = "https://api.openai.com/v1/responses";

// the shape of a button that opens an explanation
export const NAME_WORDS = { button: 3 } as const;

// the word cap of each form of a label; a form with no cap has none. `axis` and `head` count the words of the name, the unit sign is one more
export const FORM_WORDS = { unit: 1, axis: 3, head: 3, name: 3, side: 5, control: 6 } as const;

// numbers a step text may always write, beside those of its point, chain and shows
export const FREE_NUMBERS = ["0", "1"];

// the word of the tasks files for a label with no unit
export const NO_UNIT = "нет";

// a unit sign is one short token
export const SIGN_CHARS = 6;

export function modelName(): string {
  return process.env.EXPLAIN_MODEL || DEFAULT_MODEL;
}
