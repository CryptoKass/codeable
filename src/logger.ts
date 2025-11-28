import util from "node:util";

// StringLogger replaces the default console logger during evaluation.
export class StringLogger {
  private logs: string[] = [];
  private maxEntries = 1000;

  push(args: any[]) {
    const message = util.format(...args);
    this.logs.push(message);
    if (this.logs.length > this.maxEntries) this.logs.shift();
  }

  log(...args: any[]) {
    this.push(args);
  }
  info(...args: any[]) {
    this.push(args);
  }
  warn(...args: any[]) {
    this.push(["[warn]", ...args]);
  }
  error(...args: any[]) {
    this.push(["[error]", ...args]);
  }
  debug(...args: any[]) {
    this.push(["[debug]", ...args]);
  }

  toString() {
    return this.logs.join("\n");
  }
}
