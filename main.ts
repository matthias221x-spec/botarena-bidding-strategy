// Strategy note: margin-aware, capacity-selective bidding.
// Cost is 3 points per capacity unit, so an order's headroom is
// ceiling - 3*size and its margin per unit is headroom / size. With
// 24 capacity for 30 orders (average size 3), capacity is the scarce
// resource early, so low margin-per-unit orders are passed while many
// orders remain, and the pass threshold falls as the duel runs out.
// A bid keeps a share of the headroom above cost: the share is larger
// when capacity is scarce relative to the orders left (only win at a
// good margin) and smaller when capacity is plentiful (win volume).
// Seat 1 wins ties, so seat 2 shades one point lower on roomy orders
// to break a tie instead of losing it. Pure arithmetic on the input
// line: no randomness, no clock, fully deterministic.
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

function decide(order: number, size: number, ceiling: number, capacity: number, seat: number): string {
  const cost = 3 * size;
  const headroom = ceiling - cost;
  if (size > capacity || headroom <= 0) return "pass";

  const marginPerUnit = headroom / size;
  const ordersLeft = Math.max(1, 31 - order); // including this order
  // Capacity vs. expected remaining demand (average size 3).
  const abundance = capacity / (3 * ordersLeft);

  // Be picky early when capacity is scarce; take almost anything late.
  let threshold = 1.35 - 0.85 * Math.min(abundance, 1.2);
  if (order >= 26) threshold = Math.min(threshold, 0.34);
  if (order >= 29) threshold = 0;
  if (marginPerUnit < threshold) return "pass";

  // Share of headroom kept as profit if the bid wins.
  let share = 0.62 - 0.28 * Math.min(abundance, 1.2);
  // Fat orders can be won cheaper per unit; thin ones need a low bid.
  if (marginPerUnit >= 3) share -= 0.08;
  if (marginPerUnit < 1) share -= 0.1;
  share = Math.max(0.22, Math.min(0.68, share));

  // Expiring-capacity discount: unused capacity is worthless after
  // order 30, so when capacity exceeds expected remaining demand
  // (abundance > 1), or only a few orders are left to spend it on,
  // shade the bid down to convert capacity into wins instead of
  // stranding it. The 0.15 floor (and the cost+1 clamp below) keeps
  // every bid strictly profitable and valid.
  if (abundance > 1) share -= 0.12 * Math.min(abundance - 1, 1);
  if (order >= 27) share -= 0.08;
  share = Math.max(0.15, share);

  let bid = cost + Math.max(1, Math.round(share * headroom));
  if (seat === 2 && headroom >= 4 && bid > cost + 1) bid -= 1;
  if (bid > ceiling) bid = ceiling;
  if (bid <= cost) bid = cost + 1;
  return String(bid);
}

const inputDir = process.env.MAKEFUN_INPUT_DIR || "/input";
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
mkdirSync(outputDir, { recursive: true });

for (const name of readdirSync(inputDir).sort()) {
  if (!name.endsWith(".in")) continue;
  const text = readFileSync(join(inputDir, name), "utf8");
  const lines = text.split(/\r?\n/).filter((l) => l.trim() !== "");
  const n = Number(lines[0]);
  const answers: string[] = [];
  for (let i = 0; i < n; i++) {
    const parts = (lines[i + 1] || "").trim().split(/\s+/).map(Number);
    const [order, size, ceiling, capacity, seat] = parts;
    answers.push(decide(order, size, ceiling, capacity, seat));
  }
  writeFileSync(join(outputDir, name.replace(/\.in$/, ".out")), answers.join("\n") + "\n");
}
