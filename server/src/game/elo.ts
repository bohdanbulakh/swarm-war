const K = 32;

/**
 * New ratings after a battle (Elo). score is player A's result: 1 win, 0.5 draw, 0 loss.
 * A draw between equals changes nothing; beating a stronger player gives more.
 */
export function elo(ratingA: number, ratingB: number, score: number): [number, number] {
  const expectedA = 1 / (1 + 10 ** ((ratingB - ratingA) / 400));
  const change = Math.round(K * (score - expectedA));
  return [ratingA + change, ratingB - change];
}
