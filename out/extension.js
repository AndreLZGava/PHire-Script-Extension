"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.activate = activate;
exports.deactivate = deactivate;
const vscode = __importStar(require("vscode"));
function activate(context) {
    const diagnosticCollection = vscode.languages.createDiagnosticCollection("ps");
    context.subscriptions.push(diagnosticCollection);
    // Validation on save
    context.subscriptions.push(vscode.workspace.onDidSaveTextDocument((document) => {
        if (document.languageId === "phirescript") {
            runValidation(document, diagnosticCollection);
        }
    }));
    // Optimized Formatting
    const formatter = vscode.languages.registerDocumentFormattingEditProvider("phirescript", {
        provideDocumentFormattingEdits(document) {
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
            const fullRange = new vscode.Range(document.positionAt(0), document.positionAt(document.getText().length));
            return [vscode.TextEdit.replace(fullRange, newText.trimEnd() + "\n")];
        },
    });
    // Hover Provider with English documentation
    context.subscriptions.push(vscode.languages.registerHoverProvider("phirescript", {
        provideHover(document, position) {
            const range = document.getWordRangeAtPosition(position);
            if (!range)
                return;
            const word = document.getText(range);
            const hovers = {
                "Card": "**MetaType Card**\n\nRepresents a credit/debit card containing Number, CVV, Holder Name, and Expiry Date.",
                "immutable": "**Object Immutable**\n\nDefines a class whose property values cannot be changed after instantiation.",
                "CardNumber": "**SuperType CardNumber**\n\nNumeric string validated via the Luhn algorithm."
            };
            if (hovers[word])
                return new vscode.Hover(hovers[word]);
        },
    }));
    context.subscriptions.push(formatter);
}
function runValidation(document, collection) {
    const text = document.getText();
    const diagnostics = [];
    // 1. Visibility modifiers
    const visibilityMatches = text.matchAll(/[*+#]{2,}/g);
    for (const match of visibilityMatches) {
        diagnostics.push(new vscode.Diagnostic(new vscode.Range(document.positionAt(match.index), document.positionAt(match.index + match[0].length)), "PHire Script: Use only one visibility modifier (*, + or #).", vscode.DiagnosticSeverity.Error));
    }
    // 2. Single definition per file
    const definitionMatches = Array.from(text.matchAll(/\b(class|interface|immutable|type|trait|enum)\s+([a-zA-Z_]\w*)/g));
    if (definitionMatches.length > 1) {
        definitionMatches.slice(1).forEach(match => {
            diagnostics.push(new vscode.Diagnostic(new vscode.Range(document.positionAt(match.index), document.positionAt(match.index + match[0].length)), `PHire Script: Only one definition per file is allowed.`, vscode.DiagnosticSeverity.Error));
        });
    }
    validateLiterals(document, diagnostics);
    collection.set(document.uri, diagnostics);
}
function validateLiterals(document, diagnostics) {
    const text = document.getText();
    const cardMatches = text.matchAll(/\bCardNumber\b.*?["'](\d+)["']/g);
    for (const match of cardMatches) {
        const value = match[1];
        if (!simpleLuhnCheck(value)) {
            const startPos = match.index + match[0].indexOf(value);
            diagnostics.push(new vscode.Diagnostic(new vscode.Range(document.positionAt(startPos), document.positionAt(startPos + value.length)), "PHire Script: Invalid card number (Luhn check failed).", vscode.DiagnosticSeverity.Warning));
        }
    }
}
function simpleLuhnCheck(num) {
    let sum = 0;
    let shouldDouble = false;
    for (let i = num.length - 1; i >= 0; i--) {
        let digit = parseInt(num.charAt(i));
        if (shouldDouble && (digit *= 2) > 9)
            digit -= 9;
        sum += digit;
        shouldDouble = !shouldDouble;
    }
    return sum % 10 === 0;
}
function deactivate() { }
//# sourceMappingURL=extension.js.map