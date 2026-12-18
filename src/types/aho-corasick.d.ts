declare module 'aho-corasick' {
  export default class AhoCorasick {
    add(keyword: string): void;
    build_fail(): void;
    search(text: string, callback: (keyword: string, data: unknown, offset: number) => void): void;
  }
}