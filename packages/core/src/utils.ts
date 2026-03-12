import type { FieldType } from "./types.js";

const xlsMap: Record<FieldType, string> = {
  text: "text",
  integer: "integer",
  decimal: "decimal",
  date: "date",
  time: "time",
  geopoint: "geopoint",
  geotrace: "geotrace",
  geoshape: "geoshape",
  note: "note",
  image: "image",
  barcode: "barcode",
  select_one: "select_one",
  select_multiple: "select_multiple"
};

type TokenType =
  | "number"
  | "string"
  | "identifier"
  | "ref"
  | "operator"
  | "lparen"
  | "rparen"
  | "lbracket"
  | "rbracket"
  | "comma"
  | "eof";

interface Token {
  type: TokenType;
  value: string;
}

export function toXlsType(type: FieldType, listName?: string): string {
  if ((type === "select_one" || type === "select_multiple") && listName) {
    return `${xlsMap[type]} ${listName}`;
  }

  return xlsMap[type];
}

export function isBlank(value: string | undefined | null): boolean {
  return !value || !value.trim();
}

export function validFieldName(name: string): boolean {
  return /^[a-zA-Z][a-zA-Z0-9_]*$/.test(name);
}

function tokenize(expr: string): Token[] {
  const out: Token[] = [];
  let i = 0;

  while (i < expr.length) {
    const ch = expr[i];

    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }

    if (ch === "$" && expr[i + 1] === "{") {
      i += 2;
      let name = "";
      while (i < expr.length && expr[i] !== "}") {
        name += expr[i];
        i += 1;
      }
      if (expr[i] !== "}" || !/^[a-zA-Z][a-zA-Z0-9_]*$/.test(name)) {
        throw new Error("Invalid field reference");
      }
      i += 1;
      out.push({ type: "ref", value: name });
      continue;
    }

    if (ch === "'" || ch === '"') {
      const quote = ch;
      i += 1;
      let value = "";
      while (i < expr.length && expr[i] !== quote) {
        if (expr[i] === "\\" && i + 1 < expr.length) {
          value += expr[i + 1];
          i += 2;
          continue;
        }
        value += expr[i];
        i += 1;
      }
      if (expr[i] !== quote) {
        throw new Error("Unterminated string");
      }
      i += 1;
      out.push({ type: "string", value });
      continue;
    }

    if (/\d/.test(ch)) {
      let value = ch;
      i += 1;
      while (i < expr.length && /[\d.]/.test(expr[i])) {
        value += expr[i];
        i += 1;
      }
      if (!/^\d+(\.\d+)?$/.test(value)) {
        throw new Error("Invalid number");
      }
      out.push({ type: "number", value });
      continue;
    }

    if (/[a-zA-Z_]/.test(ch)) {
      let value = ch;
      i += 1;
      while (i < expr.length && /[a-zA-Z0-9_]/.test(expr[i])) {
        value += expr[i];
        i += 1;
      }
      if (value === "and" || value === "or" || value === "not") {
        out.push({ type: "operator", value });
      } else {
        out.push({ type: "identifier", value });
      }
      continue;
    }

    const two = expr.slice(i, i + 2);
    if (["<=", ">=", "!=", "&&", "||"].includes(two)) {
      out.push({ type: "operator", value: two });
      i += 2;
      continue;
    }

    if (["+", "-", "*", "/", "%", "=", "<", ">", "!"].includes(ch)) {
      out.push({ type: "operator", value: ch });
      i += 1;
      continue;
    }

    if (ch === "(") {
      out.push({ type: "lparen", value: ch });
      i += 1;
      continue;
    }

    if (ch === ")") {
      out.push({ type: "rparen", value: ch });
      i += 1;
      continue;
    }

    if (ch === "[") {
      out.push({ type: "lbracket", value: ch });
      i += 1;
      continue;
    }

    if (ch === "]") {
      out.push({ type: "rbracket", value: ch });
      i += 1;
      continue;
    }

    if (ch === ",") {
      out.push({ type: "comma", value: ch });
      i += 1;
      continue;
    }

    throw new Error(`Unexpected character '${ch}'`);
  }

  out.push({ type: "eof", value: "" });
  return out;
}

class Parser {
  private readonly tokens: Token[];

  private index = 0;

  constructor(tokens: Token[]) {
    this.tokens = tokens;
  }

  parse(): boolean {
    this.parseExpression();
    this.expect("eof");
    return true;
  }

  private current(): Token {
    return this.tokens[this.index];
  }

  private consume(): Token {
    const token = this.tokens[this.index];
    this.index += 1;
    return token;
  }

  private expect(type: TokenType, value?: string): Token {
    const token = this.current();
    if (token.type !== type || (value !== undefined && token.value !== value)) {
      throw new Error(`Expected ${value ?? type}`);
    }
    return this.consume();
  }

  private match(type: TokenType, value?: string): boolean {
    const token = this.current();
    if (token.type !== type) {
      return false;
    }
    if (value !== undefined && token.value !== value) {
      return false;
    }
    this.consume();
    return true;
  }

  private parseExpression(): void {
    this.parseOr();
  }

  private parseOr(): void {
    this.parseAnd();
    while (this.match("operator", "or") || this.match("operator", "||")) {
      this.parseAnd();
    }
  }

  private parseAnd(): void {
    this.parseEquality();
    while (this.match("operator", "and") || this.match("operator", "&&")) {
      this.parseEquality();
    }
  }

  private parseEquality(): void {
    this.parseComparison();
    while (this.match("operator", "=") || this.match("operator", "!=")) {
      this.parseComparison();
    }
  }

  private parseComparison(): void {
    this.parseTerm();
    while (
      this.match("operator", "<") ||
      this.match("operator", ">") ||
      this.match("operator", "<=") ||
      this.match("operator", ">=")
    ) {
      this.parseTerm();
    }
  }

  private parseTerm(): void {
    this.parseFactor();
    while (this.match("operator", "+") || this.match("operator", "-")) {
      this.parseFactor();
    }
  }

  private parseFactor(): void {
    this.parseUnary();
    while (this.match("operator", "*") || this.match("operator", "/") || this.match("operator", "%")) {
      this.parseUnary();
    }
  }

  private parseUnary(): void {
    if (this.match("operator", "!") || this.match("operator", "not") || this.match("operator", "-")) {
      this.parseUnary();
      return;
    }
    this.parsePrimary();
  }

  private parsePrimary(): void {
    const token = this.current();
    if (token.type === "number" || token.type === "string" || token.type === "ref") {
      this.consume();
      return;
    }

    if (token.type === "identifier") {
      this.consume();
      if (this.match("lparen")) {
        if (!this.match("rparen")) {
          this.parseExpression();
          while (this.match("comma")) {
            this.parseExpression();
          }
          this.expect("rparen");
        }
      }
      return;
    }

    if (this.match("lparen")) {
      this.parseExpression();
      this.expect("rparen");
      return;
    }

    if (this.match("lbracket")) {
      this.parseExpression();
      this.expect("rbracket");
      return;
    }

    throw new Error("Expected expression");
  }
}

export function validateExpression(expr: string): boolean {
  if (!expr.trim()) {
    return true;
  }

  try {
    const tokens = tokenize(expr);
    const parser = new Parser(tokens);
    return parser.parse();
  } catch {
    return false;
  }
}
