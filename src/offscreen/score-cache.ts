export class ScoreCache {
  private readonly scores = new Map<string, number>();

  constructor(private readonly limit: number) {}

  get(text: string): number | undefined {
    return this.scores.get(text);
  }

  set(text: string, score: number): void {
    this.scores.delete(text);
    this.scores.set(text, score);
    this.evictOldest();
  }

  private evictOldest(): void {
    while (this.scores.size > this.limit) {
      const oldest = this.scores.keys().next().value as string;
      this.scores.delete(oldest);
    }
  }
}
