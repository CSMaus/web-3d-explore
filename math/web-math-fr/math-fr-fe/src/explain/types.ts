// shapes shared by the explain scripts, the page and the tasks files

export type Lang = "ru" | "en" | "ko" | "fr";

// a term of the topic glossary; `form` is the word of each language, filled by the script from the first approved text that uses the term
export type GlossaryEntry = { id: string; form: Partial<Record<Lang, string>> };

// the glossary words a text reports having used: term id to the word as written in the text
export type Terms = { [termId: string]: string };

export type ExplainLine ={ kind: "say" | "calc"; text: string };

export type ApprovedTexts = {
  page: { title: string; question: string; leads: string; where: string };
  steps: { [stepId: string]: { lines: string[] } };
  labels: { [labelId: string]: string };
  explanations: { [claimId: string]: { step: string; label: string; lines: ExplainLine[] } };
};

export type PageTask = {
  id: "title" | "question" | "leads" | "where";
  point: string;
};

export type StepTask = {
  id: string;
  point: string;
  shows: string[];
  chain: string[];
  terms: string[];
  known: string[];
  avoid: string[];
  built: string[];
  // ids of the glossary notions the text must name: the script holds the text to the recorded word of each
  glossary?: string[];
};

// what a label is: the request, the script check and the critic follow it
// unit: the short sign of a unit; axis, head: the name of a quantity and the sign of its unit (axis of a graph, head of a table column or row);
// name: the name of a thing; side: which intervals a table holds; note: the meaning of a notation; control: what a control is or does;
// line: a full sentence or caption
export type LabelForm = "unit" | "axis" | "head" | "name" | "side" | "note" | "control" | "line";

export type LabelTask = {
  id: string;
  // a task of the site that names no form is a control
  form?: LabelForm;
  // what the thing is, as a fact
  control: string;
  unit: string;
  // the values the label may mention, or "нет"
  bounds: string;
  glossary?: string[];
  // ids of labels that name the same thing or carry the unit sign of this one; their approved texts are given to the request and held to
  agree?: string[];
};

export type Claim = {
  id: string;
  step: string;
  // the model writes the button text; this field is not sent
  label?: string;
  claim: string;
  chain: string[];
  needs: string[];
  known: string[];
  anchor: string;
};

export type Tasks = {
  page: PageTask[];
  steps: StepTask[];
  labels: LabelTask[];
  claims: Claim[];
};
