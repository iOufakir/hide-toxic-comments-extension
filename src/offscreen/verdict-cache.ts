export class VerdictCache {
  private readonly verdicts = new Map<string, boolean>();

  constructor(private readonly limit: number) {}

  get(text: string): boolean | undefined {
    return this.verdicts.get(text);
  }

  set(text: string, verdict: boolean): void {
    this.verdicts.delete(text);
    this.verdicts.set(text, verdict);
    this.evictOldest();
  }

  private evictOldest(): void {
    while (this.verdicts.size > this.limit) {
      const oldest = this.verdicts.keys().next().value as string;
      this.verdicts.delete(oldest);
    }
  }
}
