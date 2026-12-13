// DSA Learning Hub — the 21 roadmap topics (11 + 10, in the order given in roadmap.json).
// The topic explanations below are written for this hub. Practice questions are NOT invented: they are picked from your own DSA Problems list.
import dsaRaw from '../dsaQuestions.json';

export type RoadmapTopic = { id: string; num: number; phase: 1 | 2; name: string; what: string; concepts: string[]; subtopics: string[]; diagramId?: number; match: (q: { section: string; pattern: string; title: string }) => boolean };
const sec = (...r: RegExp[]) => (q: { section: string }) => r.some((x) => x.test(q.section));
const pat = (...r: RegExp[]) => (q: { pattern: string }) => r.some((x) => x.test(q.pattern));
const any = (...f: ((q: any) => boolean)[]) => (q: any) => f.some((x) => x(q));

export const ROADMAP: RoadmapTopic[] = [
  { id: 'arrays', num: 1, phase: 1, name: 'Arrays', diagramId: 1, match: sec(/^Array Data Structures/, /^Arrays & ArrayList/, /^Matrix/),
    what: 'An array stores elements of the same type in contiguous memory, so any element can be reached by its index in O(1).',
    concepts: ['Zero-based indexing and bounds', 'Traversal, insertion, deletion and their cost', 'In-place updates versus extra space', 'Prefix/suffix thinking and frequency counting', '2D arrays (matrix) traversal'],
    subtopics: ['Declaration, initialisation and length', 'Traversal and finding min / max / sum', 'Insert, delete and shift elements', 'Reverse, rotate and swap', 'Kadane-style running best', '2D array traversal'] },
  { id: 'strings', num: 2, phase: 1, name: 'Strings', diagramId: 1, match: sec(/^String$/),
    what: 'A string is a sequence of characters. In Java it is immutable, so every change creates a new string — StringBuilder is used for repeated edits.',
    concepts: ['Immutability and StringBuilder', 'charAt, substring, compareTo, indexOf', 'Character frequency arrays (26 / 256)', 'Palindrome, anagram and reverse checks', 'Pattern matching basics'],
    subtopics: ['Traversal and character counting', 'Reverse and palindrome', 'Anagram and frequency comparison', 'Substring and subsequence', 'StringBuilder operations', 'Simple pattern matching'] },
  { id: 'hashing', num: 3, phase: 1, name: 'Hashing', diagramId: 1, match: any(sec(/^Hashing/), pat(/Hash/)),
    what: 'Hashing maps a key to a slot so that lookup, insert and delete take O(1) on average. HashMap and HashSet are the everyday tools.',
    concepts: ['Hash function and collisions', 'HashMap versus HashSet', 'Frequency map and “seen before” checks', 'Two Sum style complement lookup', 'Time-space trade-off'],
    subtopics: ['HashSet for duplicates', 'HashMap frequency counting', 'Complement lookup (Two Sum)', 'Grouping with a key (anagrams)', 'Prefix sum + HashMap', 'Collision handling idea'] },
  { id: 'two-pointers', num: 4, phase: 1, name: 'Two Pointers', diagramId: 1, match: pat(/Two Pointer/, /Partition/),
    what: 'Two indices walk through the data, usually from both ends or in the same direction, so a nested loop becomes one pass.',
    concepts: ['Opposite-direction pointers on sorted data', 'Same-direction (read / write) pointers', 'Fast and slow pointers', 'Moving the pointer that improves the answer', 'When sorting first makes it possible'],
    subtopics: ['Pair sum in a sorted array', 'Palindrome check', 'Remove duplicates in place', 'Move zeroes / partition', 'Merge two sorted arrays', 'Three-sum idea'] },
  { id: 'sliding-window', num: 5, phase: 1, name: 'Sliding Window', diagramId: 1, match: any(sec(/Sliding Window/), pat(/Sliding Window/, /Variable Window/)),
    what: 'A window of consecutive elements slides over the data; instead of recomputing, you add the new element and remove the old one.',
    concepts: ['Fixed-size window', 'Variable-size (expand / shrink) window', 'Window state: sum, count map, distinct count', 'Contiguous subarray / substring signal', 'Each element enters and leaves once → O(n)'],
    subtopics: ['Fixed window maximum sum', 'Longest substring with a condition', 'Smallest subarray with sum ≥ K', 'Window with a frequency map', 'Anagram / permutation window'] },
  { id: 'prefix-sum', num: 6, phase: 1, name: 'Prefix Sum', diagramId: 1, match: pat(/Prefix Sum/),
    what: 'A prefix array stores running totals so the sum of any range is prefix[r] − prefix[l−1] in O(1).',
    concepts: ['Building the prefix array in O(n)', 'Range sum queries', 'Prefix sum + HashMap for “sum equals K”', 'Difference array idea', '2D prefix sum'],
    subtopics: ['Build prefix sums', 'Range sum query', 'Equilibrium index', 'Subarray sum equals K', 'Difference array for range updates'] },
  { id: 'searching-sorting', num: 7, phase: 1, name: 'Searching & Sorting', match: any(sec(/^Binary Search$/, /^Sorting Algorithm/), pat(/Binary Search/, /Cyclic Sort/)),
    what: 'Searching finds a value; sorting orders the data so that binary search, two pointers and greedy ideas become possible.',
    concepts: ['Linear versus binary search', 'Binary search on a sorted array and on the answer', 'Bubble, selection, insertion sort', 'Merge sort and quick sort (n log n)', 'Stability and in-place sorting'],
    subtopics: ['Linear search', 'Binary search (iterative and recursive)', 'First / last occurrence', 'Binary search on answer', 'Elementary sorts', 'Merge sort and quick sort', 'Cyclic sort'] },
  { id: 'stack', num: 8, phase: 1, name: 'Stack', match: any(pat(/Stack/), (q: any) => /stack|parenthes|bracket/i.test(q.title)),
    what: 'A stack is Last-In-First-Out: the most recent item is removed first. It remembers “what is still open”.',
    concepts: ['push / pop / peek in O(1)', 'Balanced parentheses', 'Expression evaluation', 'Monotonic stack (next greater element)', 'Stack and recursion link'],
    subtopics: ['Stack with an array / ArrayDeque', 'Balanced brackets', 'Next greater element', 'Postfix / infix evaluation', 'Min stack'] },
  { id: 'queue', num: 9, phase: 1, name: 'Queue', match: any((q: any) => /queue/i.test(q.title) || /Queue/.test(q.pattern), sec(/^Stack & Queue/)),
    what: 'A queue is First-In-First-Out: items leave in the order they arrived. It drives level-by-level processing such as BFS.',
    concepts: ['enqueue / dequeue in O(1)', 'Circular queue', 'Deque and priority queue difference', 'Queue using stacks', 'BFS uses a queue'],
    subtopics: ['Queue with LinkedList / ArrayDeque', 'Circular queue', 'Queue using two stacks', 'Sliding window maximum with a deque', 'Level-order traversal'] },
  { id: 'linked-list', num: 10, phase: 1, name: 'Linked List', match: sec(/^Linked List/),
    what: 'Nodes hold a value and a reference to the next node. Insertion and deletion are O(1) once you hold the position, but there is no random access.',
    concepts: ['Node, head and null', 'Singly, doubly and circular lists', 'Pointer rewiring without losing the rest', 'Fast / slow pointers (middle, cycle)', 'Dummy-node trick'],
    subtopics: ['Traversal and length', 'Insert at head / tail / position', 'Delete a node', 'Reverse a list', 'Find the middle', 'Detect a cycle', 'Merge two sorted lists'] },
  { id: 'trees', num: 11, phase: 1, name: 'Trees', diagramId: 2, match: sec(/^Binary Tree/, /^Binary Search Tree/),
    what: 'A tree is a hierarchy of nodes. A binary tree has at most two children per node; a BST keeps left < root < right.',
    concepts: ['Root, leaf, height, depth', 'DFS: preorder, inorder, postorder', 'BFS: level order', 'Recursion on left and right subtrees', 'BST search, insert, delete'],
    subtopics: ['Node and tree construction', 'DFS traversals', 'Level-order traversal', 'Height and diameter', 'Path sum', 'BST operations', 'Lowest common ancestor'] },
  { id: 'recursion', num: 12, phase: 2, name: 'Recursion', diagramId: 3, match: sec(/^Recursion/, /^Memory Areas/),
    what: 'A function solves a problem by calling itself on a smaller version until a base case is reached.',
    concepts: ['Base case and recursive case', 'Call stack and stack overflow', 'Recurrence relation', 'Tail versus non-tail recursion', 'Recursion tree and time complexity'],
    subtopics: ['Factorial / Fibonacci', 'Power and sum of digits', 'Recursion on arrays and strings', 'Divide and conquer', 'Recurrence analysis'] },
  { id: 'backtracking', num: 13, phase: 2, name: 'Backtracking', diagramId: 3, match: any(pat(/Backtracking/), sec(/Backtracking/)),
    what: 'Backtracking builds a solution step by step; when a choice leads nowhere it is undone and the next choice is tried.',
    concepts: ['Choose → explore → un-choose', 'Pruning invalid paths', 'State space tree', 'Subsets, permutations, combinations', 'Constraint problems (N-Queens, Sudoku)'],
    subtopics: ['Subsets', 'Permutations', 'Combination sum', 'N-Queens', 'Word search / grid paths', 'Pruning optimisations'] },
  { id: 'heap', num: 14, phase: 2, name: 'Heap', match: any(sec(/Heap/), pat(/Heap/)),
    what: 'A binary heap is a complete tree stored in an array where the parent is always ≥ (max-heap) or ≤ (min-heap) its children.',
    concepts: ['Min-heap and max-heap', 'Insert and extract in O(log n)', 'Heapify in O(n)', 'PriorityQueue in Java', 'Top-K and k-th largest patterns'],
    subtopics: ['Heap array indices', 'Insert / delete', 'Heapify and heap sort', 'PriorityQueue usage', 'Top K elements', 'Merge K sorted lists'] },
  { id: 'tries', num: 15, phase: 2, name: 'Tries', match: sec(/^Trie/),
    what: 'A trie stores strings character by character along tree edges, so prefix questions are answered in O(length of the word).',
    concepts: ['Node with children[26] and an end marker', 'Insert, search, startsWith', 'Prefix counting', 'Space versus speed', 'Autocomplete idea'],
    subtopics: ['Trie node design', 'Insert a word', 'Search a word', 'Prefix search', 'Delete a word', 'Longest common prefix'] },
  { id: 'graphs', num: 16, phase: 2, name: 'Graphs', match: sec(/^Graph/),
    what: 'A graph is a set of nodes connected by edges. Most graph problems are solved by choosing the right traversal.',
    concepts: ['Adjacency list versus matrix', 'BFS and DFS', 'Visited tracking', 'Connected components', 'Cycle detection and topological order'],
    subtopics: ['Graph representation', 'BFS', 'DFS', 'Connected components / islands', 'Cycle detection', 'Topological sort', 'Bipartite check'] },
  { id: 'greedy', num: 17, phase: 2, name: 'Greedy Algorithms', match: sec(/Greedy/),
    what: 'A greedy algorithm takes the best-looking choice at every step and never reconsiders it — correct only when the local choice is provably safe.',
    concepts: ['Greedy choice property', 'Sort first, then pick', 'Exchange argument', 'When greedy fails (use DP)', 'Interval and scheduling problems'],
    subtopics: ['Activity selection', 'Fractional knapsack', 'Jump game', 'Minimum platforms / meeting rooms', 'Huffman idea'] },
  { id: 'intervals', num: 18, phase: 2, name: 'Intervals', match: (q: any) => /interval|meeting|merge|overlap|platform/i.test(q.title),
    what: 'Interval problems work with [start, end] pairs. Sorting by start (or end) turns most of them into a single scan.',
    concepts: ['Overlap condition: next.start ≤ current.end', 'Sort by start time', 'Merge and insert intervals', 'Sweep line / counting overlaps', 'Greedy with sorted ends'],
    subtopics: ['Merge intervals', 'Insert interval', 'Non-overlapping intervals', 'Meeting rooms', 'Minimum platforms'] },
  { id: 'dp', num: 19, phase: 2, name: 'Dynamic Programming (1D DP, 2D DP)', diagramId: 4, match: sec(/Dynamic Programming/),
    what: 'DP solves a problem by breaking it into overlapping subproblems and storing each answer once (memoisation or tabulation).',
    concepts: ['State definition and transition', 'Overlapping subproblems', 'Top-down (memo) versus bottom-up (table)', '1D DP: climbing stairs, house robber', '2D DP: grid paths, LCS, knapsack'],
    subtopics: ['Fibonacci with memoisation', '1D DP (stairs, robber)', 'Knapsack', 'Grid DP', 'String DP (LCS, edit distance)', 'Space optimisation'] },
  { id: 'bit-manipulation', num: 20, phase: 2, name: 'Bit Manipulation', match: any(sec(/Bit Manipulation/), pat(/Bit/, /XOR/)),
    what: 'Bit tricks work directly on the binary form of numbers using AND, OR, XOR, NOT and shifts — fast and memory-free.',
    concepts: ['&, |, ^, ~, <<, >>', 'Check / set / clear / toggle the i-th bit', 'n & (n − 1) removes the lowest set bit', 'XOR cancels equal numbers', 'Bitmask for subsets'],
    subtopics: ['Binary representation', 'Check and set a bit', 'Count set bits', 'Power of two check', 'Single number with XOR', 'Subsets with a bitmask'] },
  { id: 'advanced-graphs', num: 21, phase: 2, name: 'Advanced Graphs', match: any(pat(/Shortest Path/, /MST/, /Cycle Detection/, /Topolog/), (q: any) => /dijkstra|spanning|topolog|bellman|union|disjoint|shortest/i.test(q.title)),
    what: 'Weighted and directed graph algorithms: shortest paths, minimum spanning trees and union-find.',
    concepts: ['Dijkstra with a priority queue', 'Bellman-Ford and negative edges', 'Minimum spanning tree (Prim, Kruskal)', 'Union-Find (disjoint set)', 'Topological sort (Kahn / DFS)'],
    subtopics: ['Dijkstra', 'Bellman-Ford', 'Prim and Kruskal', 'Union-Find', 'Topological sort', 'Strongly connected components'] },
];
export const ROADMAP_PHASES = [{ n: 1 as const, title: 'PHASE 1 — Fundamentals' }, { n: 2 as const, title: 'PHASE 2 — Advanced DSA' }];
export const roadmapKey = (id: string) => `roadmap:${id}`;

type DsaQ = { id: number; section: string; title: string; difficulty: string; pattern: string };
export type Practice = { Easy: DsaQ[]; Medium: DsaQ[]; Hard: DsaQ[] };
export function practiceFor(t: RoadmapTopic, limit = 5): Practice {
  const hit = (dsaRaw as DsaQ[]).filter((q) => t.match(q));
  const by = (d: string) => hit.filter((q) => q.difficulty === d);
  return { Easy: by('Easy').slice(0, limit), Medium: by('Medium').slice(0, limit), Hard: by('Hard').slice(0, limit) };
}
