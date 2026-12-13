// Java code suggestions for Monaco (Monaco ships Java colouring but no Java completions). Registered once per page.
const KEYWORDS = 'abstract assert boolean break byte case catch char class continue default do double else enum extends final finally float for if implements import instanceof int interface long new null package private protected public return short static super switch this throw throws try var void while true false'.split(' ');
const TYPES = 'String StringBuilder Integer Long Double Character Boolean Math System Scanner ArrayList List LinkedList HashMap Map HashSet Set TreeMap TreeSet Arrays Collections Queue Deque ArrayDeque Stack PriorityQueue Optional Random Objects Iterator Comparable Comparator Exception RuntimeException Thread'.split(' ');
const MEMBERS = 'length size add addAll get set put putIfAbsent containsKey containsValue getOrDefault charAt substring indexOf lastIndexOf equals equalsIgnoreCase compareTo toString append insert reverse sort push pop peek poll offer isEmpty contains remove clear keySet values entrySet toCharArray split trim toUpperCase toLowerCase parseInt valueOf max min abs pow sqrt floor ceil round println print printf format nextInt nextLong nextDouble nextLine next hasNext hasNextInt hasNextLine fill asList copyOf copyOfRange toArray stream hashCode getClass isPresent forEach'.split(' ');
const SNIPPETS: { label: string; detail: string; body: string }[] = [
  { label: 'main', detail: 'public static void main', body: 'public static void main(String[] args) {\n\t${0}\n}' },
  { label: 'sout', detail: 'System.out.println', body: 'System.out.println(${1});' },
  { label: 'fori', detail: 'for loop over an index', body: 'for (int ${1:i} = 0; ${1:i} < ${2:n}; ${1:i}++) {\n\t${0}\n}' },
  { label: 'foreach', detail: 'enhanced for loop', body: 'for (${1:int} ${2:x} : ${3:array}) {\n\t${0}\n}' },
  { label: 'while', detail: 'while loop', body: 'while (${1:condition}) {\n\t${0}\n}' },
  { label: 'ifelse', detail: 'if / else', body: 'if (${1:condition}) {\n\t${2}\n} else {\n\t${0}\n}' },
  { label: 'switch', detail: 'switch statement', body: 'switch (${1:value}) {\n\tcase ${2:1}:\n\t\t${3}\n\t\tbreak;\n\tdefault:\n\t\t${0}\n}' },
  { label: 'trycatch', detail: 'try / catch', body: 'try {\n\t${1}\n} catch (${2:Exception} e) {\n\t${0}\n}' },
  { label: 'scanner', detail: 'Scanner on System.in', body: 'Scanner sc = new Scanner(System.in);' },
  { label: 'class', detail: 'class declaration', body: 'class ${1:Name} {\n\t${0}\n}' },
  { label: 'method', detail: 'static method', body: 'static ${1:int} ${2:name}(${3}) {\n\t${0}\n}' },
  { label: 'arraylist', detail: 'ArrayList<Integer>', body: 'List<${1:Integer}> ${2:list} = new ArrayList<>();' },
  { label: 'hashmap', detail: 'HashMap<K,V>', body: 'Map<${1:Integer}, ${2:Integer}> ${3:map} = new HashMap<>();' },
  { label: 'psvm', detail: 'public static void main', body: 'public static void main(String[] args) {\n\t${0}\n}' },
];
export function registerJavaCompletions(monaco: any) {
  if (!monaco || monaco.__javaLabCompletions) return; monaco.__javaLabCompletions = true;
  const K = monaco.languages.CompletionItemKind, R = monaco.languages.CompletionItemInsertTextRule;
  monaco.languages.registerCompletionItemProvider('java', {
    triggerCharacters: ['.'],
    provideCompletionItems(model: any, position: any) {
      const w = model.getWordUntilPosition(position); const range = { startLineNumber: position.lineNumber, endLineNumber: position.lineNumber, startColumn: w.startColumn, endColumn: w.endColumn };
      const before = model.getValueInRange({ startLineNumber: position.lineNumber, startColumn: 1, endLineNumber: position.lineNumber, endColumn: w.startColumn });
      if (/\.\s*$/.test(before)) return { suggestions: MEMBERS.map((m) => ({ label: m, kind: K.Method, insertText: m, range, detail: 'method / field' })) };
      return { suggestions: [
        ...SNIPPETS.map((s) => ({ label: s.label, kind: K.Snippet, insertText: s.body, insertTextRules: R.InsertAsSnippet, detail: s.detail, range })),
        ...KEYWORDS.map((k) => ({ label: k, kind: K.Keyword, insertText: k, range })),
        ...TYPES.map((t) => ({ label: t, kind: K.Class, insertText: t, range })),
      ] };
    },
  });
}
export const JAVA_EDITOR_OPTIONS = {
  fontSize: 14, minimap: { enabled: false }, tabSize: 4, insertSpaces: true, detectIndentation: false, automaticLayout: true, scrollBeyondLastLine: false,
  lineNumbers: 'on', renderLineHighlight: 'all', bracketPairColorization: { enabled: true }, autoClosingBrackets: 'always', autoClosingQuotes: 'always', autoIndent: 'full',
  formatOnType: true, formatOnPaste: true, quickSuggestions: { other: true, comments: false, strings: false }, suggestOnTriggerCharacters: true, acceptSuggestionOnEnter: 'on',
  wordBasedSuggestions: 'currentDocument', parameterHints: { enabled: true }, snippetSuggestions: 'top', padding: { top: 10, bottom: 10 }, fontLigatures: true, smoothScrolling: true, cursorBlinking: 'smooth',
} as const;
