/**
 * the stories of the site: each page that opens with a story, the number of its steps, and the one
 * sentence that stands under its title (the English wording, which is also the dictionary key).
 * the pages are named here; the number of steps is read from each page's storyline file, so a
 * rewritten story brings its own count. the tests read this list, so a page left out, a file
 * missing or a story outside the allowed number of steps fails them.
 */
const files = import.meta.glob<{ STEPS: unknown[] }>("./*/*.ts", { eager: true });

export const PAGES: string[] = [
  "series/fourier",
  "probability/dice",
  "probability/birthdays",
  "probability/test",
  "probability/doors",
  "probability/game",
  "probability/hats",
  "probability/galton",
  "probability/poisson",
  "probability/bins",
  "probability/memory",
  "probability/walks",
  "probability/ruin",
  "chaos/speed",
  "chaos/field",
  "chaos/phase",
  "chaos/solvers",
  "chaos/lorenz",
  "chaos/rossler",
  "chaos/logistic",
  "chaos/bifurcation",
];

export const STORIES: Record<string, number> = Object.fromEntries(PAGES.map((key) => [key, files[`./${key}.ts`]?.STEPS.length ?? 0]));

export const JOBS: Record<string, string> = {
  "series/fourier": "How do smoothly turning arrows make a wave with sharp corners?",
  "probability/dice": "Two fair dice are thrown. Why does the sum 7 come up six times as often as 2?",
  "probability/birthdays": "How many people must be in a room for two of them to share a birthday, more likely than not?",
  "probability/test": "An accurate test says \"ill\". How far can that be trusted?",
  "probability/doors": "A prize is behind one of three doors. The host opens an empty door and offers a swap. Does swapping help?",
  "probability/game": "A throw costs 2 coins and a six pays 10. Is the game worth playing?",
  "probability/hats": "10 guests leave their hats, and the hats are handed back at random. How many guests get their own hat?",
  "probability/galton": "A ball falls through rows of pegs and bounces left or right at random. Where does it land?",
  "probability/poisson": "A call centre gets 3 calls a minute on average. How often is a whole minute silent?",
  "probability/bins": "A wait can last any time: 3 minutes, 3.5, 3.52. What is the chance of one exact value?",
  "probability/memory": "Free taxis pass at random, one in 10 minutes on average. Someone has already waited 10 minutes. How much longer?",
  "probability/walks": "A fair coin is tossed again and again: heads adds 1 to the score, tails takes 1 away. How does the score move?",
  "probability/ruin": "A player has 10 coins and bets 1 coin a toss until the coins reach 20 or run out. He wins 49 tosses in 100. What are his chances?",
  "chaos/speed": "A car brakes before a traffic light. The speedometer shows its speed at every moment. Can the distance it covers be found from that alone?",
  "chaos/field": "There are 10 units of a medicine in the blood, and the body removes 8 units an hour. How much is left after an hour?",
  "chaos/solvers": "A computer follows a rule in short straight pieces, and every piece is slightly wrong. How fast does the error shrink when the pieces get shorter?",
  "chaos/phase": "A swing is pushed once and left alone. Where does it end up?",
  "chaos/lorenz": "Can a rule with no chance in it still be impossible to forecast?",
  "chaos/rossler": "How can a path pull its neighbours apart and still never leave a small region?",
  "chaos/logistic": "A number is fed into one rule again and again. Where does it end up?",
  "chaos/bifurcation": "What happens to the rule when its setting r is turned up slowly?",
};
