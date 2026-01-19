import * as vscode from "vscode";
// import { exec } from 'child_process'; // Você usará isso para chamar o transpiler PHP em breve

export function activate(context: vscode.ExtensionContext) {
  const diagnosticCollection =
    vscode.languages.createDiagnosticCollection("ps");
  context.subscriptions.push(diagnosticCollection);

  context.subscriptions.push(
    vscode.workspace.onDidSaveTextDocument((document) => {
      if (
        document.languageId === "phirescript" ||
        document.fileName.endsWith(".ps")
      ) {
        runValidation(document, diagnosticCollection);
      }
    })
  );
}

function runValidation(
  document: vscode.TextDocument,
  collection: vscode.DiagnosticCollection
) {
  vscode.window.showInformationMessage(
    `Validating PHire Script (.ps): ${document.fileName}`
  );

  collection.clear();
}

export function deactivate() {}
