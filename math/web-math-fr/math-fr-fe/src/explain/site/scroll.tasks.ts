import type { Tasks } from "../types.ts";

// the texts of the site itself, not of a topic page: the name that a screen reader reads for a block that scrolls sideways
export const tasks: Tasks = {
  page: [],
  steps: [],
  labels: [
    {
      id: "scroll",
      control:
        "Имя блока для программы чтения с экрана. Блок: таблица, которая может быть шире экрана. Блок получает фокус с клавиатуры, стрелки влево и вправо двигают его содержимое вбок. Имя говорит, что это за блок и что с ним можно делать.",
      unit: "нет",
      bounds: "до шести слов",
    },
  ],
  claims: [],
};
