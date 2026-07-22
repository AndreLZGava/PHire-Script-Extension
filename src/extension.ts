import * as vscode from "vscode";
import * as fs from "fs";
import * as path from "path";

// ---------------------------------------------------------------------------
// Built-in type method signatures for autocomplete
// Source of truth: phirescript/src/Runtime/DefaultOverrideMethods/Types/
// ---------------------------------------------------------------------------

interface MethodSignature {
  label: string;   // shown in the completion list
  detail: string;  // signature shown on the right
  documentation: string;
}

// Methods inherited by every type from GeneralType.php
const GENERAL_METHODS: MethodSignature[] = [
  { label: "destroy!()",   detail: "destroy!(): Void",   documentation: "Destroys the variable (`unset`)." },
  { label: "defined?()",   detail: "defined?(): Bool",   documentation: "Returns true if the variable is defined (`isset`)." },
  { label: "empty?()",     detail: "empty?(): Bool",     documentation: "Returns true if the variable is empty (`empty`)." },
  { label: "getClass()",   detail: "getClass(): String", documentation: "Returns the class name or primitive type name." },
  { label: "show!()",      detail: "show!(): Void",      documentation: "Prints the value (print_r for arrays/objects, echo otherwise)." },
  { label: "display!()",   detail: "display!(): Void",   documentation: "Prints the value using print_r." },
  { label: "is?(type)",    detail: "is?(type: Mixed): Bool", documentation: "Returns true if the value matches the given type." },
];

const BUILTIN_METHODS: Record<string, MethodSignature[]> = {
  Array: [
    { label: "contains?(item)",        detail: "contains?(item: Mixed): Bool",          documentation: "Returns true if the array contains the item (in_array)." },
    { label: "add(value, key?)",       detail: "add(value: Mixed, key?: Mixed): Array", documentation: "Sets array[@key] = @value. Key is optional." },
    { label: "addEnd!(...items)",      detail: "addEnd!(...items: Mixed): Void",         documentation: "Appends one or more items to the end (array_push)." },
    { label: "addStart!(...items)",    detail: "addStart!(...items: Mixed): Void",       documentation: "Prepends one or more items to the start (array_unshift)." },
    { label: "last()",                 detail: "last(): Mixed",                          documentation: "Returns the last element, or null if empty." },
    { label: "first()",                detail: "first(): Mixed",                         documentation: "Returns the first element, or null if empty." },
    { label: "remove(key)",            detail: "remove(key: Mixed): Array",              documentation: "Removes the element at the given key (unset)." },
    { label: "removeValue(value)",     detail: "removeValue(value: Mixed): Array",       documentation: "Removes all elements matching the given value (array_filter)." },
    { label: "length()",               detail: "length(): Int",                          documentation: "Returns the number of elements (count)." },
    { label: "isEmpty?()",             detail: "isEmpty?(): Bool",                       documentation: "Returns true if the array is empty." },
    { label: "map(callback)",          detail: "map(callback: Arrow): Array",            documentation: "Applies a callback to each element (array_map)." },
    { label: "filter(callback)",       detail: "filter(callback: Arrow): Array",         documentation: "Filters elements using a predicate (array_filter)." },
    { label: "reduce(callback, init)", detail: "reduce(callback: Arrow, init: Mixed): Mixed", documentation: "Reduces the array to a single value (array_reduce)." },
    ...GENERAL_METHODS,
  ],
  List: [
    { label: "contains?(item)",    detail: "contains?(item: Mixed): Bool",   documentation: "Returns true if the list contains the item." },
    { label: "length()",           detail: "length(): Int",                  documentation: "Returns the number of elements." },
    { label: "remove(index)",      detail: "remove(index: Int): List",       documentation: "Removes the element at the given index." },
    { label: "join(separator)",    detail: "join(separator: String): String",documentation: "Joins elements into a string (implode)." },
    { label: "reverse()",         detail: "reverse(): List",                documentation: "Returns a reversed copy (array_reverse)." },
    { label: "sort()",            detail: "sort(): List",                   documentation: "Returns a sorted copy." },
    { label: "clear()",           detail: "clear(): List",                  documentation: "Clears all elements." },
    { label: "hasKey?(index)",    detail: "hasKey?(index: Int): Bool",      documentation: "Returns true if the index exists." },
    { label: "set(value, key)",   detail: "set(value: Mixed, key: Int): List", documentation: "Sets the element at the given index." },
    { label: "append(value)",     detail: "append(value: Mixed): List",     documentation: "Appends an element to the end." },
    { label: "last()",            detail: "last(): Mixed|Null",             documentation: "Returns the last element, or null if empty." },
    { label: "first()",           detail: "first(): Mixed|Null",            documentation: "Returns the first element, or null if empty." },
    ...GENERAL_METHODS,
  ],
  Queue: [
    { label: "enqueue!(...items)", detail: "enqueue!(...items: Mixed): Queue", documentation: "Adds one or more items to the end of the queue (array_push)." },
    { label: "dequeue!()",        detail: "dequeue!(): Mixed|Null",            documentation: "Removes and returns the front item (array_shift). Returns null if empty." },
    { label: "peek()",            detail: "peek(): Mixed|Null",                documentation: "Returns the front item without removing it. Returns null if empty." },
    { label: "contains?(item)",   detail: "contains?(item: Mixed): Bool",      documentation: "Returns true if the queue contains the item." },
    { label: "length()",          detail: "length(): Int",                     documentation: "Returns the number of items." },
    { label: "clear()",           detail: "clear(): Queue",                    documentation: "Clears all items." },
    ...GENERAL_METHODS,
  ],
  Stack: [
    { label: "push!(...items)", detail: "push!(...items: Mixed): Void",  documentation: "Pushes one or more items onto the stack (array_push)." },
    { label: "pop!()",          detail: "pop!(): Mixed",                 documentation: "Removes and returns the top item." },
    { label: "peek()",          detail: "peek(): Mixed",                 documentation: "Returns the top item without removing it (end)." },
    ...GENERAL_METHODS,
  ],
  Map: [
    { label: "length()",               detail: "length(): Int",                        documentation: "Returns the number of entries." },
    { label: "remove(key)",            detail: "remove(key: String): Map",             documentation: "Removes the entry for the given key." },
    { label: "reverse()",             detail: "reverse(): Map",                       documentation: "Returns a reversed copy preserving keys." },
    { label: "sort()",                detail: "sort(): Map",                          documentation: "Returns a sorted copy." },
    { label: "clear()",               detail: "clear(): Map",                         documentation: "Clears all entries." },
    { label: "containsValue?(value)", detail: "containsValue?(value: Mixed): Bool",   documentation: "Returns true if any value equals the given value." },
    { label: "hasKey?(key)",          detail: "hasKey?(key: String): Bool",           documentation: "Returns true if the key exists." },
    { label: "append(value, key)",    detail: "append(value: Mixed, key: String): Map", documentation: "Adds a new key-value pair." },
    { label: "last()",                detail: "last(): Mixed|Null",                   documentation: "Returns the last value, or null if empty." },
    { label: "first()",               detail: "first(): Mixed|Null",                  documentation: "Returns the first value, or null if empty." },
    { label: "keys()",                detail: "keys(): List",                         documentation: "Returns all keys as a List." },
    { label: "values()",              detail: "values(): List",                       documentation: "Returns all values as a List." },
    ...GENERAL_METHODS,
  ],
  String: [
    { label: "length()",                    detail: "length(): Int",                                  documentation: "Returns the length of the string." },
    { label: "toUpperCase(format?)",        detail: "toUpperCase(format?: String): String",            documentation: "Returns uppercase string (mb_strtoupper). Default format: UTF-8." },
    { label: "toLowerCase(format?)",        detail: "toLowerCase(format?: String): String",            documentation: "Returns lowercase string (mb_strtolower). Default format: UTF-8." },
    { label: "replace(from, to)",           detail: "replace(from: String, to: String): String",       documentation: "Replaces occurrences of `from` with `to` (str_replace)." },
    { label: "removeSpaces(chars?)",        detail: "removeSpaces(chars?: String): String",            documentation: "Trims whitespace or given characters from both ends." },
    { label: "removeSpacesLeft(chars?)",    detail: "removeSpacesLeft(chars?: String): String",       documentation: "Trims from the left (ltrim)." },
    { label: "removeSpacesRight(chars?)",   detail: "removeSpacesRight(chars?: String): String",      documentation: "Trims from the right (rtrim)." },
    { label: "removeAllSpaces()",          detail: "removeAllSpaces(): String",                       documentation: "Removes all whitespace (preg_replace)." },
    { label: "contains?(search)",           detail: "contains?(search: String): Bool",                 documentation: "Returns true if the string contains the substring (str_contains)." },
    { label: "endWith?(search)",            detail: "endWith?(search: String): Bool",                  documentation: "Returns true if the string ends with the given suffix (str_ends_with)." },
    { label: "startWith?(search)",          detail: "startWith?(search: String): Bool",               documentation: "Returns true if the string starts with the given prefix (str_starts_with)." },
    { label: "decrement()",                detail: "decrement(): String",                             documentation: "Decrements the string (str_decrement)." },
    { label: "increment()",                detail: "increment(): String",                             documentation: "Increments the string (str_increment)." },
    { label: "getCsv(sep?, enc?, esc?)",    detail: "getCsv(sep?: String, enc?: String, esc?: String): Array", documentation: "Parses CSV string (str_getcsv). Defaults: separator=',', enclosure='\"', escape='\\\\'." },
    { label: "join(...parts)",             detail: "join(...parts: String): String",                  documentation: "Concatenates this string with the given parts." },
    { label: "repeat(times)",              detail: "repeat(times: Int): String",                      documentation: "Repeats the string N times (str_repeat)." },
    ...GENERAL_METHODS,
  ],
  Int: [
    { label: "add(value)",        detail: "add(value: Int|Float): Int|Float",     documentation: "Adds a value to this integer." },
    { label: "subtract(value)",   detail: "subtract(value: Int|Float): Int|Float",documentation: "Subtracts a value from this integer." },
    { label: "multiplyBy(value)", detail: "multiplyBy(value: Int|Float): Int|Float", documentation: "Multiplies this integer by a value." },
    { label: "divideBy(value)",   detail: "divideBy(value: Int|Float): Float|Null", documentation: "Divides this integer. Returns null if divisor is 0." },
    { label: "modBy(value)",      detail: "modBy(value: Int): Int",               documentation: "Returns the modulo (%)." },
    { label: "powerOf(value)",    detail: "powerOf(value: Int|Float): Int|Float", documentation: "Raises to the given power (**)." },
    { label: "increment()",       detail: "increment(): Int",                     documentation: "Returns this + 1." },
    { label: "decrement()",       detail: "decrement(): Int",                     documentation: "Returns this - 1." },
    { label: "greaterThan?(value)",detail: "greaterThan?(value: Int|Float): Bool",documentation: "Returns true if this > value." },
    { label: "lessThan?(value)",  detail: "lessThan?(value: Int|Float): Bool",    documentation: "Returns true if this < value." },
    { label: "equals?(value)",    detail: "equals?(value: Mixed): Bool",          documentation: "Returns true if this === value." },
    { label: "abs()",             detail: "abs(): Int",                           documentation: "Returns the absolute value." },
    { label: "sqrt()",            detail: "sqrt(): Float",                        documentation: "Returns the square root." },
    { label: "isEven?()",         detail: "isEven?(): Bool",                      documentation: "Returns true if the number is even." },
    { label: "isOdd?()",          detail: "isOdd?(): Bool",                       documentation: "Returns true if the number is odd." },
    { label: "isPositive?()",     detail: "isPositive?(): Bool",                  documentation: "Returns true if the number is positive." },
    { label: "isNegative?()",     detail: "isNegative?(): Bool",                  documentation: "Returns true if the number is negative." },
    { label: "clamp(min, max)",   detail: "clamp(min: Int, max: Int): Int",       documentation: "Clamps the value between min and max." },
    { label: "toString()",        detail: "toString(): String",                   documentation: "Converts to string." },
    { label: "toFloat()",         detail: "toFloat(): Float",                     documentation: "Converts to float." },
    { label: "to(end)",           detail: "to(end: Int): Array",                  documentation: "Returns a range from this to end (inclusive)." },
    { label: "upTo(end)",         detail: "upTo(end: Int): Array",                documentation: "Returns ascending range from this to end." },
    { label: "downTo(end)",       detail: "downTo(end: Int): Array",              documentation: "Returns descending range from this to end." },
    { label: "times(callback)",   detail: "times(callback: Arrow): Void",         documentation: "Calls the callback N times, passing the index." },
    { label: "root(n)",           detail: "root(n: Int|Float): Float",            documentation: "Returns the Nth root." },
    { label: "log()",             detail: "log(): Float",                         documentation: "Returns the natural logarithm." },
    { label: "logBase(base)",     detail: "logBase(base: Float): Float",          documentation: "Returns the logarithm in the given base." },
    { label: "round()",           detail: "round(): Int",                         documentation: "Rounds to the nearest integer." },
    { label: "floor()",           detail: "floor(): Int",                         documentation: "Rounds down." },
    { label: "ceil()",            detail: "ceil(): Int",                          documentation: "Rounds up." },
    ...GENERAL_METHODS,
  ],
  Float: [
    { label: "add(value)",         detail: "add(value: Float): Float",        documentation: "Adds a value." },
    { label: "subtract(value)",    detail: "subtract(value: Float): Float",   documentation: "Subtracts a value." },
    { label: "multipliedBy(value)",detail: "multipliedBy(value: Float): Float",documentation: "Multiplies by a value." },
    { label: "dividedBy(value)",   detail: "dividedBy(value: Float): Float",  documentation: "Divides. Returns null if divisor is 0." },
    { label: "abs()",              detail: "abs(): Float",                    documentation: "Returns the absolute value." },
    { label: "floor()",            detail: "floor(): Int",                    documentation: "Rounds down." },
    { label: "ceil()",             detail: "ceil(): Int",                     documentation: "Rounds up." },
    { label: "round(precision?)",  detail: "round(precision?: Int): Float",   documentation: "Rounds to the given decimal precision." },
    { label: "sqrt()",             detail: "sqrt(): Float",                   documentation: "Returns the square root." },
    { label: "powerOf(exp)",       detail: "powerOf(exp: Float): Float",      documentation: "Raises to the given power." },
    { label: "clamp(min, max)",    detail: "clamp(min: Float, max: Float): Float", documentation: "Clamps the value between min and max." },
    { label: "between?(min, max)", detail: "between?(min: Float, max: Float): Bool", documentation: "Returns true if min <= this <= max." },
    { label: "toInt()",            detail: "toInt(): Int",                    documentation: "Truncates to integer." },
    ...GENERAL_METHODS,
  ],
  Bool: [
    { label: "not()",            detail: "not(): Bool",             documentation: "Negates the boolean (!)." },
    { label: "and(value)",       detail: "and(value: Bool): Bool",  documentation: "Returns this && value." },
    { label: "or(value)",        detail: "or(value: Bool): Bool",   documentation: "Returns this || value." },
    { label: "xor(value)",       detail: "xor(value: Bool): Bool",  documentation: "Returns this xor value." },
    { label: "equals?(value)",   detail: "equals?(value: Bool): Bool", documentation: "Returns true if this === value." },
    { label: "toInt()",          detail: "toInt(): Int",             documentation: "Returns 1 if true, 0 if false." },
    { label: "toString()",       detail: "toString(): String",       documentation: "Returns 'true' or 'false'." },
    { label: "toggle()",         detail: "toggle(): Bool",           documentation: "Returns the negated value." },
    { label: "ifTrue(value)",    detail: "ifTrue(value: Mixed): Mixed", documentation: "Returns value if true, null otherwise." },
    { label: "ifFalse(value)",   detail: "ifFalse(value: Mixed): Mixed", documentation: "Returns value if false, null otherwise." },
    { label: "then(value)",      detail: "then(value: Mixed): Mixed",documentation: "Alias for ifTrue." },
    { label: "else(value)",      detail: "else(value: Mixed): Mixed",documentation: "Alias for ifFalse." },
    { label: "map(trueVal, falseVal)", detail: "map(trueVal: Mixed, falseVal: Mixed): Mixed", documentation: "Returns trueVal if true, falseVal if false." },
    ...GENERAL_METHODS,
  ],
  Object: [
    { label: "hasProperty?(prop)",  detail: "hasProperty?(prop: String): Bool",  documentation: "Returns true if the object has the given property (property_exists)." },
    { label: "clone()",             detail: "clone(): Object",                   documentation: "Returns a shallow clone of the object." },
    { label: "getProperties()",     detail: "getProperties(): Array",            documentation: "Returns all public properties as an array (get_object_vars)." },
    { label: "hasMethod?(method)",  detail: "hasMethod?(method: String): Bool",  documentation: "Returns true if the object has the given method (method_exists)." },
    { label: "get(prop, default?)", detail: "get(prop: String, default?: Mixed): Mixed", documentation: "Returns the property value, or default if not set." },
    { label: "set(prop, value)",    detail: "set(prop: String, value: Mixed): Object", documentation: "Sets the property value." },
    { label: "merge(object)",       detail: "merge(object: Object): Object",     documentation: "Merges another object's properties into this one." },
    { label: "remove(prop)",        detail: "remove(prop: String): Object",      documentation: "Removes the given property (unset)." },
    { label: "toArray()",           detail: "toArray(): Array",                  documentation: "Converts the object to an array." },
    { label: "toJson()",            detail: "toJson(): String",                  documentation: "Serializes to JSON (json_encode)." },
    { label: "keys()",              detail: "keys(): Array",                     documentation: "Returns all property names." },
    { label: "values()",            detail: "values(): Array",                   documentation: "Returns all property values." },
    { label: "entries()",           detail: "entries(): Array",                  documentation: "Returns all properties as key-value pairs." },
    ...GENERAL_METHODS,
  ],
};

// ---------------------------------------------------------------------------
// Hover documentation
// ---------------------------------------------------------------------------

const HOVER_DOCS: Record<string, string> = {
  Card: "**MetaType Card**\n\nRepresents a credit/debit card containing Number, CVV, Holder Name, and Expiry Date.",
  immutable: "**Keyword `immutable`**\n\nDefines a class whose property values cannot be changed after instantiation.",
  CardNumber: "**SuperType CardNumber**\n\nNumeric string validated via the Luhn algorithm.",
  try: "**Keyword `try`**\n\nBegins an exception-handling block. Pair with `handle` (catch) and `always` (finally).",
  handle: "**Keyword `handle`**\n\nCatches an exception from a `try` block. Equivalent to PHP `catch`.\n\n```\ntry {\n  ...\n} handle (SomeException e) {\n  ...\n}\n```",
  always: "**Keyword `always`**\n\nExecuted after a `try`/`handle` block regardless of outcome. Equivalent to PHP `finally`.",
  readonly: "**Modifier `readonly`**\n\nMarks a property as read-only — it can only be set during construction.",
  static: "**Modifier `static`**\n\nMarks a property or method as belonging to the class rather than instances.",
  package: "**Keyword `package`**\n\nAlternative form of `pkg` for declaring the current file's namespace package.",
  newable: "**Dependency Scope `newable`**\n\nThe class is instantiated fresh on every injection (no singleton caching).",
  singleton: "**Dependency Scope `singleton`**\n\nOnly one instance is created and shared across the application.",
  scoped: "**Dependency Scope `scoped`**\n\nOne instance per request/scope cycle.",
  transient: "**Dependency Scope `transient`**\n\nA new instance is created on every use within the same scope.",
  onCreate: "**Magic Method `onCreate`**\n\nCalled when the object is constructed. Equivalent to PHP `__construct`.",
  onDestroy: "**Magic Method `onDestroy`**\n\nCalled when the object is destroyed. Equivalent to PHP `__destruct`.",
  onGet: "**Magic Method `onGet`**\n\nCalled on property read access. Equivalent to PHP `__get`.",
  onSet: "**Magic Method `onSet`**\n\nCalled on property write access. Equivalent to PHP `__set`.",
  onHas: "**Magic Method `onHas`**\n\nCalled when checking if a property is set. Equivalent to PHP `__isset`.",
  onUnset: "**Magic Method `onUnset`**\n\nCalled when unsetting a property. Equivalent to PHP `__unset`.",
  onCall: "**Magic Method `onCall`**\n\nCalled when an inaccessible method is called. Equivalent to PHP `__call`.",
  onStaticCall: "**Magic Method `onStaticCall`**\n\nCalled when an inaccessible static method is called. Equivalent to PHP `__callStatic`.",
  toString: "**Magic Method `toString`**\n\nDefines the string representation of the object. Equivalent to PHP `__toString`.",
  toSerialize: "**Magic Method `toSerialize`**\n\nCalled during serialization. Equivalent to PHP `__sleep`.",
  toUnserialize: "**Magic Method `toUnserialize`**\n\nCalled during unserialization. Equivalent to PHP `__wakeup`.",
  beforeSerialize: "**Magic Method `beforeSerialize`**\n\nCalled before serialization. Equivalent to PHP `__serialize`.",
  afterUnserialize: "**Magic Method `afterUnserialize`**\n\nCalled after unserialization. Equivalent to PHP `__unserialize`.",
  onClone: "**Magic Method `onClone`**\n\nCalled when the object is cloned. Equivalent to PHP `__clone`.",
  toInspect: "**Magic Method `toInspect`**\n\nReturns a debug representation of the object. Equivalent to PHP `__debugInfo`.",
  Queue: "**Type `Queue`**\n\nFIFO collection. Methods: `enqueue`, `dequeue`, `peek`, `length`, `isEmpty`.",
  List: "**Type `List`**\n\nOrdered collection with index access. Methods: `add`, `remove`, `get`, `length`, `contains`, `isEmpty`.",
  Stack: "**Type `Stack`**\n\nLIFO collection. Methods: `push`, `pop`, `peek`, `length`, `isEmpty`.",
  Map: "**Type `Map`**\n\nKey-value collection. Methods: `set`, `get`, `has`, `remove`, `keys`, `values`, `length`, `isEmpty`.",
  Struct: "**Type `Struct`**\n\nFixed-shape data structure similar to a record type.",
};

// ---------------------------------------------------------------------------
// External (PHP class) resolution
// ---------------------------------------------------------------------------

// Maps PHP built-in class names to stub file paths relative to the intelephense
// stub directory. Covers the most common classes.
const PHP_STUB_MAP: Record<string, string> = {
  DateTime:          "date/date_c.php",
  DateTimeImmutable: "date/date_c.php",
  DateTimeInterface: "date/date_c.php",
  DateTimeZone:      "date/date_c.php",
  DateInterval:      "date/date_c.php",
  DatePeriod:        "date/date_c.php",
  PDO:               "pdo/pdo.php",
  PDOStatement:      "pdo/pdo.php",
  PDOException:      "pdo/pdo.php",
  Exception:         "Core/Core_c.php",
  Error:             "Core/Core_c.php",
  Throwable:         "Core/Core_c.php",
  RuntimeException:  "Core/Core_c.php",
  LogicException:    "Core/Core_c.php",
  InvalidArgumentException: "Core/Core_c.php",
  BadMethodCallException:   "Core/Core_c.php",
  ArrayObject:       "Core/Core_c.php",
  SplStack:          "spl/spl_c.php",
  SplQueue:          "spl/spl_c.php",
  SplFixedArray:     "spl/spl_c.php",
  SplMinHeap:        "spl/spl_c.php",
  SplMaxHeap:        "spl/spl_c.php",
  Iterator:          "Core/Core_c.php",
  Countable:         "Core/Core_c.php",
  Closure:           "Core/Core_c.php",
  Generator:         "Core/Core_c.php",
  stdClass:          "Core/Core_c.php",
  ArrayAccess:       "Core/Core_c.php",
};

function findIntelephenseStubDir(): string | null {
  const extDir = path.join(
    require("os").homedir(),
    ".vscode",
    "extensions"
  );
  if (!fs.existsSync(extDir)) return null;

  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(extDir, { withFileTypes: true });
  } catch {
    return null;
  }

  for (const entry of entries) {
    if (entry.isDirectory() && entry.name.startsWith("bmewburn.vscode-intelephense-client")) {
      const stubDir = path.join(extDir, entry.name, "node_modules", "intelephense", "lib", "stub");
      if (fs.existsSync(stubDir)) return stubDir;
    }
  }
  return null;
}

// Parses the `external` line under the cursor/word and returns resolution info.
// Returns { phpClass, alias } or null if the position is not on an external line.
function parseExternalLine(
  document: vscode.TextDocument,
  position: vscode.Position
): { phpClass: string; alias: string } | null {
  const line = document.lineAt(position.line).text;
  // external Full\Class\Name as Alias   OR   external ClassName
  const m = line.match(/^\s*external\s+([\w\\]+)(?:\s+as\s+(\w+))?/);
  if (!m) return null;
  const phpClass = m[1];
  const alias = m[2] ?? phpClass.split("\\").pop() ?? phpClass;
  return { phpClass, alias };
}

// Also matches when cursor is on an aliased name used elsewhere in the file —
// finds the `external X as <word>` or `external X` line and returns phpClass.
function findExternalForWord(document: vscode.TextDocument, word: string): string | null {
  const lines = document.getText().split("\n");
  for (const line of lines) {
    const m = line.match(/^\s*external\s+([\w\\]+)(?:\s+as\s+(\w+))?/);
    if (!m) continue;
    const phpClass = m[1];
    const alias = m[2] ?? phpClass.split("\\").pop() ?? phpClass;
    if (alias === word || phpClass.split("\\").pop() === word) return phpClass;
  }
  return null;
}

// Resolves a PHP class (backslash-separated) to a file to open.
// Priority: intelephense stub → vendor/ (Composer).
function resolvePhpClassToFile(phpClass: string, wsRoot: string): vscode.Location | null {
  const className = phpClass.split("\\").pop() ?? phpClass;

  // 1. Try intelephense stub
  const stubDir = findIntelephenseStubDir();
  if (stubDir) {
    const relative = PHP_STUB_MAP[className];
    if (relative) {
      const stubFile = path.join(stubDir, relative);
      if (fs.existsSync(stubFile)) {
        // Find the exact line where the class is declared inside the stub
        const line = findClassLineInFile(stubFile, className);
        return new vscode.Location(vscode.Uri.file(stubFile), new vscode.Position(line, 0));
      }
    }

    // Fallback: search stubs for any file that declares this class
    const found = searchStubForClass(className, stubDir);
    if (found) {
      const line = findClassLineInFile(found, className);
      return new vscode.Location(vscode.Uri.file(found), new vscode.Position(line, 0));
    }
  }

  // 2. Try Composer vendor/
  const vendorFile = resolveComposerClass(phpClass, wsRoot);
  if (vendorFile) {
    return new vscode.Location(vscode.Uri.file(vendorFile), new vscode.Position(0, 0));
  }

  return null;
}

function findClassLineInFile(filePath: string, className: string): number {
  try {
    const lines = fs.readFileSync(filePath, "utf-8").split("\n");
    const pattern = new RegExp(`\\b(class|interface|trait|abstract class)\\s+${escapeRegex(className)}\\b`);
    const idx = lines.findIndex((l) => pattern.test(l));
    return idx >= 0 ? idx : 0;
  } catch {
    return 0;
  }
}

function searchStubForClass(className: string, dir: string, depth = 0): string | null {
  if (depth > 3) return null;
  let entries: fs.Dirent[];
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return null; }

  const pattern = new RegExp(`\\b(class|interface|trait|abstract class)\\s+${escapeRegex(className)}\\b`);
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const found = searchStubForClass(className, full, depth + 1);
      if (found) return found;
    } else if (entry.name.endsWith(".php")) {
      try {
        if (pattern.test(fs.readFileSync(full, "utf-8"))) return full;
      } catch { /* skip */ }
    }
  }
  return null;
}

function resolveComposerClass(phpClass: string, wsRoot: string): string | null {
  // Try PSR-4 mapping from vendor/composer/autoload_psr4.php
  const psr4File = path.join(wsRoot, "vendor", "composer", "autoload_psr4.php");
  if (!fs.existsSync(psr4File)) return null;

  try {
    const content = fs.readFileSync(psr4File, "utf-8");
    // Extract entries like 'Symfony\\Component\\' => [baseDir]
    const entryPattern = /'([^']+)'\s*=>\s*array\s*\(\s*\$baseDir\s*\.\s*'([^']+)'/g;
    const segments = phpClass.split("\\");
    let match: RegExpExecArray | null;

    while ((match = entryPattern.exec(content)) !== null) {
      const ns = match[1].replace(/\\\\/g, "\\");
      const dir = match[2];
      if (phpClass.startsWith(ns.replace(/\\\\/g, "\\"))) {
        const relative = segments.slice(ns.split("\\").filter(Boolean).length).join("/");
        const candidate = path.join(wsRoot, "vendor", dir, relative + ".php");
        if (fs.existsSync(candidate)) return candidate;
      }
    }
  } catch { /* skip */ }
  return null;
}

// ---------------------------------------------------------------------------
// Package-to-file resolution
// ---------------------------------------------------------------------------

// Dirs that are never useful to scan (compiled output, dependencies, etc.)
const SKIP_DIRS = new Set(["node_modules", "vendor", ".git", "src", "out"]);

// Finds the workspace folder that contains a PHireScript.json, preferring
// the one whose PHireScript.json `source` field points to a real directory
// with .phs files. Falls back to the first folder that has a PHireScript.json.
// Returns the workspace root, not the source subdirectory.
function findWorkspaceRoot(): string | null {
  const folders = vscode.workspace.workspaceFolders;
  if (!folders?.length) return null;

  for (const folder of folders) {
    const wsPath = folder.uri.fsPath;
    if (fs.existsSync(path.join(wsPath, "PHireScript.json"))) {
      return wsPath;
    }
  }
  // If no PHireScript.json found, return the first folder as best guess
  return folders[0].uri.fsPath;
}

// Resolves a fully-qualified package+class name to a .phs file path.
// Strategy: full-workspace scan by pkg declaration — does not rely on the
// `paths.source` field of PHireScript.json (which is often set to a transient
// compiled-output directory during development).
function resolvePackageToFile(packageName: string, wsRoot: string): string | null {
  const segments = packageName.split(".");
  if (segments.length < 2) return null;

  // Last segment = class name; everything before = pkg name
  const pkgName = segments.slice(0, -1).join(".");
  const className = segments[segments.length - 1];

  return searchPsFileByPkg(pkgName, className, wsRoot);
}

// Recursively scans `dir` for .phs files whose `pkg` declaration matches pkgName
// and that declare the given className as an entity.
function searchPsFileByPkg(pkgName: string, className: string, dir: string): string | null {
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return null;
  }

  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name)) continue;
      const found = searchPsFileByPkg(pkgName, className, full);
      if (found) return found;
    } else if (entry.name.endsWith(".phs")) {
      try {
        const content = fs.readFileSync(full, "utf-8");
        const pkgMatch = content.match(/^\s*pkg\s+([\w.]+)/m);
        if (!pkgMatch || pkgMatch[1] !== pkgName) continue;

        // pkg matches — confirm the entity is declared in this exact file
        const entityPattern = new RegExp(
          `\\b(class|interface|immutable|type|trait|enum)\\s+${escapeRegex(className)}\\b`
        );
        if (entityPattern.test(content)) return full;
      } catch {
        // skip unreadable files
      }
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// Helpers to extract token context at a position
// ---------------------------------------------------------------------------

// Returns the package path under a `use` line that contains the given position.
// e.g. `use PHireScript.Samples28.{Person, Address}` → at "Person" returns "PHireScript.Samples28.Person"
function resolveUsePackageAtPosition(
  document: vscode.TextDocument,
  position: vscode.Position
): string | null {
  const line = document.lineAt(position.line).text;

  // Must be a `use` line
  const useMatch = line.match(/^\s*use\s+([\w.]+)(?:\.\{([^}]+)\})?/);
  if (!useMatch) return null;

  const basePkg = useMatch[1]; // e.g. "PHireScript.Samples28"
  const groupList = useMatch[2]; // e.g. "Person, Address" or undefined

  const wordRange = document.getWordRangeAtPosition(position, /[\w.]+/);
  if (!wordRange) return null;
  const word = document.getText(wordRange);

  if (groupList) {
    // Cursor is on one of the grouped names
    const names = groupList.split(",").map((s) => s.trim());
    if (names.includes(word)) {
      return `${basePkg}.${word}`;
    }
    // Cursor might be on the base package itself
    if (basePkg.includes(word)) return basePkg;
    return null;
  }

  // No group — whole identifier after `use`
  return basePkg.endsWith(`.${word}`) || basePkg === word ? basePkg : null;
}

// Returns the class name and its package from a `use` statement in the file,
// given just the class name that appears at the cursor elsewhere in the file.
function findImportForWord(
  document: vscode.TextDocument,
  word: string
): string | null {
  const text = document.getText();
  const lines = text.split("\n");

  for (const line of lines) {
    // use Pkg.Sub.{ClassName, ...}
    const groupMatch = line.match(/^\s*use\s+([\w.]+)\.\{([^}]+)\}/);
    if (groupMatch) {
      const base = groupMatch[1];
      const names = groupMatch[2].split(",").map((s) => s.trim());
      if (names.includes(word)) return `${base}.${word}`;
    }

    // use Pkg.Sub.ClassName (no braces, last segment is class)
    const simpleMatch = line.match(/^\s*use\s+([\w.]+)/);
    if (simpleMatch) {
      const full = simpleMatch[1];
      if (full.endsWith(`.${word}`)) return full;
    }
  }
  return null;
}

// Returns the line number (0-indexed) of the `use` statement that imports the given class.
function findUseLineForWord(document: vscode.TextDocument, word: string): number | null {
  const lines = document.getText().split("\n");
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const groupMatch = line.match(/^\s*use\s+([\w.]+)\.\{([^}]+)\}/);
    if (groupMatch) {
      const names = groupMatch[2].split(",").map((s) => s.trim());
      if (names.includes(word)) return i;
    }
    const simpleMatch = line.match(/^\s*use\s+([\w.]+)/);
    if (simpleMatch) {
      const full = simpleMatch[1];
      if (full.endsWith(`.${word}`)) return i;
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// Method return-type table
// Built from phirescript/src/Runtime/DefaultOverrideMethods/Types/*.php
// Used to infer type mutations when varName.method() is called without
// explicit assignment (e.g. myString.split(' ') mutates myString → Array).
// ---------------------------------------------------------------------------

// Maps "TypeName.methodName" → return type (first entry of returnOfPhpExecution)
// Only entries where the return type DIFFERS from the source type are relevant
// for mutation detection, but we store all for completeness.
const METHOD_RETURN_TYPE: Record<string, string> = {
  // String methods
  "String.length":          "Int",
  "String.toUpperCase":     "String",
  "String.toLowerCase":     "String",
  "String.replace":         "String",
  "String.removeSpaces":    "String",
  "String.removeSpacesLeft":"String",
  "String.removeSpacesRight":"String",
  "String.removeAllSpaces": "String",
  "String.contains?":       "Bool",
  "String.endWith?":        "Bool",
  "String.startWith?":      "Bool",
  "String.decrement":       "String",
  "String.increment":       "String",
  "String.getCsv":          "Array",
  "String.join":            "String",
  "String.repeat":          "String",
  "String.split":           "Array",   // split mutates String → Array
  // Array methods
  "Array.contains?":        "Bool",
  "Array.add":              "Array",
  "Array.addEnd!":          "Void",
  "Array.addStart!":        "Void",
  "Array.last":             "Mixed",
  "Array.first":            "Mixed",
  "Array.remove":           "Array",
  "Array.removeValue":      "Array",
  "Array.length":           "Int",
  "Array.isEmpty?":         "Bool",
  "Array.map":              "Array",
  "Array.filter":           "Array",
  "Array.reduce":           "Mixed",
  // List methods
  "List.contains?":         "Bool",
  "List.length":            "Int",
  "List.remove":            "List",
  "List.join":              "String",
  "List.reverse":           "List",
  "List.sort":              "List",
  "List.clear":             "List",
  "List.hasKey?":           "Bool",
  "List.set":               "List",
  "List.append":            "List",
  "List.last":              "Mixed",
  "List.first":             "Mixed",
  // Queue methods
  "Queue.enqueue!":         "Queue",
  "Queue.dequeue!":         "Mixed",
  "Queue.peek":             "Mixed",
  "Queue.contains?":        "Bool",
  "Queue.length":           "Int",
  "Queue.clear":            "Queue",
  // Stack methods
  "Stack.push!":            "Void",
  "Stack.pop!":             "Mixed",
  "Stack.peek":             "Mixed",
  // Map methods
  "Map.length":             "Int",
  "Map.remove":             "Map",
  "Map.reverse":            "Map",
  "Map.sort":               "Map",
  "Map.clear":              "Map",
  "Map.containsValue?":     "Bool",
  "Map.hasKey?":            "Bool",
  "Map.append":             "Map",
  "Map.last":               "Mixed",
  "Map.first":              "Mixed",
  "Map.keys":               "List",
  "Map.values":             "List",
  // Int methods
  "Int.add":                "Int",
  "Int.subtract":           "Int",
  "Int.multiplyBy":         "Int",
  "Int.divideBy":           "Float",
  "Int.modBy":              "Int",
  "Int.powerOf":            "Int",
  "Int.increment":          "Int",
  "Int.decrement":          "Int",
  "Int.greaterThan?":       "Bool",
  "Int.lessThan?":          "Bool",
  "Int.equals?":            "Bool",
  "Int.abs":                "Int",
  "Int.sqrt":               "Float",
  "Int.isEven?":            "Bool",
  "Int.isOdd?":             "Bool",
  "Int.isPositive?":        "Bool",
  "Int.isNegative?":        "Bool",
  "Int.clamp":              "Int",
  "Int.toString":           "String",
  "Int.toFloat":            "Float",
  "Int.to":                 "Array",
  "Int.upTo":               "Array",
  "Int.downTo":             "Array",
  "Int.times":              "Void",
  "Int.root":               "Float",
  "Int.log":                "Float",
  "Int.logBase":            "Float",
  "Int.round":              "Int",
  "Int.floor":              "Int",
  "Int.ceil":               "Int",
  // Float methods
  "Float.add":              "Float",
  "Float.subtract":         "Float",
  "Float.multipliedBy":     "Float",
  "Float.dividedBy":        "Float",
  "Float.abs":              "Float",
  "Float.floor":            "Int",
  "Float.ceil":             "Int",
  "Float.round":            "Float",
  "Float.sqrt":             "Float",
  "Float.powerOf":          "Float",
  "Float.clamp":            "Float",
  "Float.between?":         "Bool",
  "Float.toInt":            "Int",
  // Bool methods
  "Bool.not":               "Bool",
  "Bool.and":               "Bool",
  "Bool.or":                "Bool",
  "Bool.xor":               "Bool",
  "Bool.equals?":           "Bool",
  "Bool.toInt":             "Int",
  "Bool.toString":          "String",
  "Bool.toggle":            "Bool",
  "Bool.ifTrue":            "Mixed",
  "Bool.ifFalse":           "Mixed",
  "Bool.then":              "Mixed",
  "Bool.else":              "Mixed",
  "Bool.map":               "Mixed",
  // GeneralType (all types inherit)
  "*.destroy!":             "Void",
  "*.defined?":             "Bool",
  "*.empty?":               "Bool",
  "*.getClass":             "String",
  "*.show!":                "Void",
  "*.display!":             "Void",
  "*.is?":                  "Bool",
};

// Looks at every `varName.method(...)` call in the document (in order) and
// returns the type that varName holds AFTER the last such call that changes it,
// considering only calls BEFORE the given line number.
// Returns null if no mutation is found.
function inferTypeFromMutatingCall(
  text: string,
  varName: string,
  beforeLine: number,
  initialType: string | null
): string | null {
  const lines = text.split("\n");
  const vn = escapeRegex(varName);
  const linePattern = new RegExp(
    `^[ \\t]*${vn}\\s*\\.\\s*([a-zA-Z_][a-zA-Z0-9_]*[!?]?)\\s*\\(`
  );

  let currentType: string | null = initialType;
  let lastMutatedType: string | null = null;

  for (let i = 0; i < beforeLine && i < lines.length; i++) {
    const m = lines[i].match(linePattern);
    if (!m) continue;

    const method = m[1];
    const methodBase = method.replace(/[!?]$/, "");

    // Lookup: specific type first, then wildcard; try with and without ! or ?
    const candidates: string[] = [];
    if (currentType) {
      candidates.push(`${currentType}.${method}`, `${currentType}.${methodBase}`);
    }
    candidates.push(`*.${method}`, `*.${methodBase}`);

    let retType: string | undefined;
    for (const key of candidates) {
      retType = METHOD_RETURN_TYPE[key];
      if (retType) break;
    }

    if (retType && retType !== "Void" && retType !== "Mixed") {
      currentType = retType;
      lastMutatedType = retType;
    }
  }

  return lastMutatedType;
}

// Returns the inferred type of a variable. Follows the assignment chain up to
// 3 hops to resolve references (e.g. c = b, b = a, a = 'hello' → String).
function inferVariableType(
  document: vscode.TextDocument,
  varName: string,
  _visited: Set<string> = new Set()
): string | null {
  if (_visited.has(varName)) return null;
  _visited.add(varName);

  const text = document.getText();
  const typeNames = Object.keys(BUILTIN_METHODS).join("|");
  const vn = escapeRegex(varName);

  // 1. varName = Type<Generic>  or  varName = Type (built-in name, not a cast)
  //    e.g. myQueue = Queue<String>   myList = List
  const assignTyped = new RegExp(
    `^[ \\t]*${vn}\\s*=\\s*(${typeNames})(?:<[^>]*>)?[ \\t]*$`,
    "m"
  );
  const m1 = text.match(assignTyped);
  if (m1) return m1[1];

  // 2. varName = Type(...)  — casting call, e.g. variables2 = String(12.020)
  const assignCast = new RegExp(
    `^[ \\t]*${vn}\\s*=\\s*(${typeNames})\\s*\\(`,
    "m"
  );
  const m2 = text.match(assignCast);
  if (m2) return m2[1];

  // 3. varName = [ ... ]  — array literal
  const assignArrayLiteral = new RegExp(
    `^[ \\t]*${vn}\\s*=\\s*\\[`,
    "m"
  );
  if (assignArrayLiteral.test(text)) return "Array";

  // 3b. varName = 'string literal'  or  varName = "string literal"
  const assignStrLiteral = new RegExp(
    `^[ \\t]*${vn}\\s*=\\s*['"]`,
    "m"
  );
  if (assignStrLiteral.test(text)) return "String";

  // 4. varName = integer literal  e.g. count = 42
  const assignIntLiteral = new RegExp(
    `^[ \\t]*${vn}\\s*=\\s*\\d+[ \\t]*$`,
    "m"
  );
  if (assignIntLiteral.test(text)) return "Int";

  // 5. varName = float literal  e.g. ratio = 3.14
  const assignFloatLiteral = new RegExp(
    `^[ \\t]*${vn}\\s*=\\s*\\d+\\.\\d+[ \\t]*$`,
    "m"
  );
  if (assignFloatLiteral.test(text)) return "Float";

  // 6. varName = true | false
  const assignBool = new RegExp(
    `^[ \\t]*${vn}\\s*=\\s*(true|false)[ \\t]*$`,
    "m"
  );
  if (assignBool.test(text)) return "Bool";

  // 7. TypeName? varName  or  TypeName varName  (typed param / property declaration)
  const declPattern = new RegExp(`\\b(${typeNames})\\??\\s+${vn}\\b`);
  const m7 = text.match(declPattern);
  if (m7) return m7[1];

  // 8. varName = anotherVar  — follow the reference (max 3 hops via _visited)
  if (_visited.size <= 3) {
    const assignRef = new RegExp(
      `^[ \\t]*${vn}\\s*=\\s*([a-zA-Z_][a-zA-Z0-9_]*)[ \\t]*$`,
      "m"
    );
    const m8 = text.match(assignRef);
    if (m8) return inferVariableType(document, m8[1], _visited);
  }

  return null;
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// ---------------------------------------------------------------------------
// Activate
// ---------------------------------------------------------------------------

export function activate(context: vscode.ExtensionContext) {
  const diagnosticCollection = vscode.languages.createDiagnosticCollection("phs");
  context.subscriptions.push(diagnosticCollection);

  // Validation on save
  context.subscriptions.push(
    vscode.workspace.onDidSaveTextDocument((document) => {
      if (document.languageId === "phirescript") {
        runValidation(document, diagnosticCollection);
      }
    })
  );

  // Formatter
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
          const lineText = line.text.trim();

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
  context.subscriptions.push(formatter);

  // -------------------------------------------------------------------------
  // Hover provider
  // -------------------------------------------------------------------------
  context.subscriptions.push(
    vscode.languages.registerHoverProvider("phirescript", {
      provideHover(document, position) {
        const range = document.getWordRangeAtPosition(position);
        if (!range) return;
        const word = document.getText(range);
        const doc = HOVER_DOCS[word];
        if (doc) return new vscode.Hover(doc);
      },
    })
  );

  // -------------------------------------------------------------------------
  // Go-to-definition (ctrl+click): resolve package to .phs file
  // -------------------------------------------------------------------------
  context.subscriptions.push(
    vscode.languages.registerDefinitionProvider("phirescript", {
      provideDefinition(document, position) {
        const wsRoot = findWorkspaceRoot();
        if (!wsRoot) return null;

        const line = document.lineAt(position.line).text;

        // ── external line: resolve to PHP stub or Composer vendor ──
        if (/^\s*external\b/.test(line)) {
          const ext = parseExternalLine(document, position);
          if (!ext) return null;
          return resolvePhpClassToFile(ext.phpClass, wsRoot);
        }

        // ── cursor on an aliased external name used in the body ──
        const wordRange = document.getWordRangeAtPosition(position, /[A-Z][a-zA-Z0-9_]*/);
        if (wordRange) {
          const word = document.getText(wordRange);
          const phpClass = findExternalForWord(document, word);
          if (phpClass) {
            return resolvePhpClassToFile(phpClass, wsRoot);
          }
        }

        // ── use line: resolve to .phs source file ──
        const isUseLine = /^\s*use\b/.test(line);
        let packagePath: string | null = null;

        if (isUseLine) {
          packagePath = resolveUsePackageAtPosition(document, position);
        } else {
          const wr = document.getWordRangeAtPosition(position, /[A-Z][a-zA-Z0-9_]*/);
          if (!wr) return null;
          const word = document.getText(wr);
          packagePath = findImportForWord(document, word);
        }

        if (!packagePath) return null;

        const filePath = resolvePackageToFile(packagePath, wsRoot);
        if (!filePath || !fs.existsSync(filePath)) return null;

        return new vscode.Location(vscode.Uri.file(filePath), new vscode.Position(0, 0));
      },
    })
  );

  // -------------------------------------------------------------------------
  // Alt+click "go to import": navigate to the `use` line in the current file
  // -------------------------------------------------------------------------
  context.subscriptions.push(
    vscode.commands.registerCommand("phirescript.goToImport", () => {
      const editor = vscode.window.activeTextEditor;
      if (!editor || editor.document.languageId !== "phirescript") return;

      const position = editor.selection.active;
      const wordRange = editor.document.getWordRangeAtPosition(position, /[A-Z][a-zA-Z0-9_]*/);
      if (!wordRange) {
        vscode.window.showInformationMessage("PHireScript: Place cursor on a class name.");
        return;
      }

      const word = editor.document.getText(wordRange);
      const useLine = findUseLineForWord(editor.document, word);

      if (useLine === null) {
        vscode.window.showInformationMessage(`PHireScript: No 'use' import found for '${word}'.`);
        return;
      }

      const targetPos = new vscode.Position(useLine, 0);
      editor.selection = new vscode.Selection(targetPos, targetPos);
      editor.revealRange(new vscode.Range(targetPos, targetPos), vscode.TextEditorRevealType.InCenter);
    })
  );

  // -------------------------------------------------------------------------
  // Completion provider: method autocomplete based on inferred variable type
  // Triggers on "." (auto) and on Ctrl+Space (invoked) when cursor is after "varName."
  // -------------------------------------------------------------------------
  context.subscriptions.push(
    vscode.languages.registerCompletionItemProvider(
      "phirescript",
      {
        provideCompletionItems(document, position, _token, context) {
          const linePrefix = document.lineAt(position).text.slice(0, position.character);

          // Match `varName.` or `varName.partialMethod` before the cursor
          const dotMatch = linePrefix.match(/\b([a-zA-Z_][a-zA-Z0-9_]*)\.([a-zA-Z_][a-zA-Z0-9_]*)?$/);
          if (!dotMatch) return undefined;

          const varName = dotMatch[1];
          const text = document.getText();

          // Start with the declared/literal type
          let inferredType = inferVariableType(document, varName);

          // Check if any mutating method call before the cursor changed the type.
          // e.g. myString.split(' ') without assignment → myString becomes Array.
          // Pass initialType so the first lookup uses the correct type key (String.split, not *.split).
          const mutatedType = inferTypeFromMutatingCall(text, varName, position.line, inferredType);
          if (mutatedType) inferredType = mutatedType;

          if (!inferredType) return undefined;

          const methods = BUILTIN_METHODS[inferredType];
          if (!methods) return undefined;

          // Replace the partial method name already typed (if any)
          const partialLen = dotMatch[2]?.length ?? 0;
          const replaceRange = new vscode.Range(
            position.translate(0, -partialLen),
            position
          );

          return methods.map((m) => {
            // label format: "methodName!(param, ...)" or "methodName?()" etc.
            const methodName = m.label.split("(")[0];
            const paramsInLabel = m.label.slice(methodName.length + 1, -1).trim();
            const hasParams = paramsInLabel.length > 0;

            const item = new vscode.CompletionItem(methodName, vscode.CompletionItemKind.Method);
            item.detail = m.detail;
            item.documentation = new vscode.MarkdownString(m.documentation);
            item.insertText = new vscode.SnippetString(
              hasParams ? `${methodName}(\${1})` : `${methodName}()`
            );
            item.range = replaceRange;
            // Always show — both on "." trigger and on Ctrl+Space invocation
            item.preselect = false;
            return item;
          });
        },
      },
      "." // trigger character — also fires on Ctrl+Space when cursor is after "."
    )
  );
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

function runValidation(
  document: vscode.TextDocument,
  collection: vscode.DiagnosticCollection
) {
  const text = document.getText();
  const diagnostics: vscode.Diagnostic[] = [];

  // 1. Multiple visibility modifiers in sequence
  const visibilityMatches = text.matchAll(/[*+#]{2,}/g);
  for (const match of visibilityMatches) {
    diagnostics.push(
      new vscode.Diagnostic(
        new vscode.Range(
          document.positionAt(match.index!),
          document.positionAt(match.index! + match[0].length)
        ),
        "PHire Script: Use only one visibility modifier (*, + or #).",
        vscode.DiagnosticSeverity.Error
      )
    );
  }

  // 2. Single entity definition per file
  const definitionMatches = Array.from(
    text.matchAll(/\b(class|interface|immutable|type|trait|enum)\s+([a-zA-Z_]\w*)/g)
  );
  if (definitionMatches.length > 1) {
    definitionMatches.slice(1).forEach((match) => {
      diagnostics.push(
        new vscode.Diagnostic(
          new vscode.Range(
            document.positionAt(match.index!),
            document.positionAt(match.index! + match[0].length)
          ),
          "PHire Script: Only one definition per file is allowed.",
          vscode.DiagnosticSeverity.Error
        )
      );
    });
  }

  validateLiterals(document, diagnostics);
  collection.set(document.uri, diagnostics);
}

function validateLiterals(
  document: vscode.TextDocument,
  diagnostics: vscode.Diagnostic[]
) {
  const text = document.getText();
  const cardMatches = text.matchAll(/\bCardNumber\b.*?["'](\d+)["']/g);

  for (const match of cardMatches) {
    const value = match[1];
    if (!simpleLuhnCheck(value)) {
      const startPos = match.index! + match[0].indexOf(value);
      diagnostics.push(
        new vscode.Diagnostic(
          new vscode.Range(
            document.positionAt(startPos),
            document.positionAt(startPos + value.length)
          ),
          "PHire Script: Invalid card number (Luhn check failed).",
          vscode.DiagnosticSeverity.Warning
        )
      );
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
