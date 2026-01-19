# PHire Script Support

Professional language support for **PHire Script** (`.ps`) and **PHire Script Test** (`.pst`). This extension provides a rich development environment for the PHire ecosystem, focusing on safety, clean syntax, and performance.

## 🌟 Features

### 🎨 Semantic Syntax Highlighting
- Custom-built grammar for PHire Script entities: `immutable`, `type`, `trait`, `pkg`, and more.
- Special handling for **SuperTypes** (e.g., `CardNumber`) and **MetaTypes**.
- Support for PHP external namespaces using the `external` keyword.
- Clear distinction between functional code and test files.

### 🛡️ Smart Validation (Linting)
- **Visibility Control**: Errors if multiple modifiers (`*`, `+`, `#`) are used.
- **Single Definition Rule**: Ensures only one class/type is defined per file (PHire Script best practice).
- **Luhn Algorithm Check**: Real-time warning for invalid `CardNumber` literals.

### 🧹 Automatic Formatting
- Built-in formatter to handle indentation and clean up whitespace.
- Support for "Format on Save".
- **Shortcuts**: `Shift + Alt + F` (Windows/Linux) or `Shift + Option + F` (macOS).

### 🐺 Custom File Icons
- **Unique Branding**: Custom Wolf head icons to differentiate your files.
- **Visual Context**: Light Wolf icon for `.ps` files and Dark (Night) Wolf icon for `.pst` test files.

### 💡 Hover Information
- Quick documentation when hovering over keywords like `immutable`, `Card`, or `CardNumber`.

---

## 🛠 Extension Settings

This extension contributes the following settings:

* `editor.formatOnSave`: (Recommended) Enable this to keep your PHire Script files tidy automatically.

## 📋 Requirements

* VS Code version `^1.80.0`
* For code execution: PHP 8.x installed on your system (optional for the extension's core features).

## 🚀 Known Issues

- Nested union types in method returns are still being optimized for highlighting.

## 📝 Release Notes

### 0.1.0
- Initial beta release.
- Added Syntax Highlighting for `.ps` and `.pst`.
- Implemented basic Linting and Luhn validation.
- Added Document Formatter.
- Custom Wolf Icons integration.

---

**Enjoy coding with PHire Script!**
