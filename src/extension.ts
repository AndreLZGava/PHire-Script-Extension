import * as vscode from "vscode";

export function activate(context: vscode.ExtensionContext) {
  const diagnosticCollection = vscode.languages.createDiagnosticCollection("ps");
  context.subscriptions.push(diagnosticCollection);

  // Validation on save
  context.subscriptions.push(
    vscode.workspace.onDidSaveTextDocument((document) => {
      if (document.languageId === "phirescript") {
        runValidation(document, diagnosticCollection);
      }
    })
  );

  // Optimized Formatting
  const formatter = vscode.languages.registerDocumentFormattingEditProvider(
    "phirescript",
    {
      provideDocumentFormattingEdits(document: vscode.TextDocument): vscode.TextEdit[] {
        const lineCount = document.lineCount;
        let newText = "";
        let indentLevel = 0;
        const tabSize = 4;

        for (let i = 0; i < lineCount; i++) {
          const line = document.lineAt(i);
          let lineText = line.text.trim();

          if (lineText.length === 0) {
            newText += "\n";
            continue;
          }

          if (lineText.startsWith("}")) {
            indentLevel = Math.max(0, indentLevel - 1);
          }

          newText += " ".repeat(indentLevel * tabSize) + lineText + "\n";

          if (lineText.endsWith("{")) {
            indentLevel++;
          }
        }

        const fullRange = new vscode.Range(
          document.positionAt(0),
          document.positionAt(document.getText().length)
        );
        return [vscode.TextEdit.replace(fullRange, newText.trimEnd() + "\n")];
      },
    }
  );

  // Hover Provider with English documentation
  context.subscriptions.push(
    vscode.languages.registerHoverProvider("phirescript", {
      provideHover(document, position) {
        const range = document.getWordRangeAtPosition(position);
        if (!range) return;
        const word = document.getText(range);

        const hovers: Record<string, string> = {
          "Card": "**MetaType Card**\n\nRepresents a credit/debit card containing Number, CVV, Holder Name, and Expiry Date.",
          "immutable": "**Object Immutable**\n\nDefines a class whose property values cannot be changed after instantiation.",
          "CardNumber": "**SuperType CardNumber**\n\nNumeric string validated via the Luhn algorithm."
        };

        if (hovers[word]) return new vscode.Hover(hovers[word]);
      },
    })
  );

  context.subscriptions.push(formatter);
}

function runValidation(document: vscode.TextDocument, collection: vscode.DiagnosticCollection) {
  const text = document.getText();
  const diagnostics: vscode.Diagnostic[] = [];

  // 1. Visibility modifiers
  const visibilityMatches = text.matchAll(/[*+#]{2,}/g);
  for (const match of visibilityMatches) {
    diagnostics.push(new vscode.Diagnostic(
      new vscode.Range(document.positionAt(match.index!), document.positionAt(match.index! + match[0].length)),
      "PHire Script: Use only one visibility modifier (*, + or #).",
      vscode.DiagnosticSeverity.Error
    ));
  }

  // 2. Single definition per file
  const definitionMatches = Array.from(text.matchAll(/\b(class|interface|immutable|type|trait|enum)\s+([a-zA-Z_]\w*)/g));
  if (definitionMatches.length > 1) {
    definitionMatches.slice(1).forEach(match => {
      diagnostics.push(new vscode.Diagnostic(
        new vscode.Range(document.positionAt(match.index!), document.positionAt(match.index! + match[0].length)),
        `PHire Script: Only one definition per file is allowed.`,
        vscode.DiagnosticSeverity.Error
      ));
    });
  }

  validateLiterals(document, diagnostics);
  collection.set(document.uri, diagnostics);
}

function validateLiterals(document: vscode.TextDocument, diagnostics: vscode.Diagnostic[]) {
  const text = document.getText();
  const cardMatches = text.matchAll(/\bCardNumber\b.*?["'](\d+)["']/g);

  for (const match of cardMatches) {
    const value = match[1];
    if (!simpleLuhnCheck(value)) {
      const startPos = match.index! + match[0].indexOf(value);
      diagnostics.push(new vscode.Diagnostic(
        new vscode.Range(document.positionAt(startPos), document.positionAt(startPos + value.length)),
        "PHire Script: Invalid card number (Luhn check failed).",
        vscode.DiagnosticSeverity.Warning
      ));
    }
  }
}

function simpleLuhnCheck(num: string): boolean {
  let sum = 0;
  let shouldDouble = false;
  for (let i = num.length - 1; i >= 0; i--) {
    let digit = parseInt(num.charAt(i));
    if (shouldDouble && (digit *= 2) > 9) digit -= 9;
    sum += digit;
    shouldDouble = !shouldDouble;
  }
  return sum % 10 === 0;
}

export function deactivate() {}
