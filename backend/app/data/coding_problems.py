"""
Curated coding problem bank for the Coding Assessment Arena.

This replaces the single hardcoded "Merge Overlapping Intervals" problem that
was baked directly into the frontend. A curated static bank (rather than an
AI-generated one) is used deliberately: it's free, has zero Gemini quota
cost, and gives predictable, well-tested problem statements.
"""
from typing import Dict, List, Optional, TypedDict


class CodingProblem(TypedDict):
    id: str
    title: str
    difficulty: str
    description: str
    constraints: List[str]
    starterCode: Dict[str, str]
    functionName: Optional[str]
    testCases: Optional[List[Dict[str, object]]]


CODING_PROBLEMS: List[CodingProblem] = [
    {
        "id": "merge-intervals",
        "title": "56. Merge Overlapping Intervals",
        "difficulty": "Medium",
        "description": (
            "Given an array of intervals where intervals[i] = [start_i, end_i], merge all "
            "overlapping intervals, and return an array of the non-overlapping intervals "
            "that cover all the intervals in the input.\n\n"
            "Example 1:\n"
            "Input: intervals = [[1,3],[2,6],[8,10],[15,18]]\n"
            "Output: [[1,6],[8,10],[15,18]]\n"
            "Explanation: Since intervals [1,3] and [2,6] overlap, merge them into [1,6].\n\n"
            "Example 2:\n"
            "Input: intervals = [[1,4],[4,5]]\n"
            "Output: [[1,5]]\n"
            "Explanation: Intervals [1,4] and [4,5] are considered overlapping."
        ),
        "constraints": [
            "1 <= intervals.length <= 10^4",
            "intervals[i].length == 2",
            "0 <= start_i <= end_i <= 10^4",
        ],
        "starterCode": {
            "python": "def merge_intervals(intervals):\n    # Write Python code here\n    pass",
            "javascript": "function mergeIntervals(intervals) {\n    // Write JavaScript code here\n    return [];\n}",
            "cpp": "#include <vector>\nusing namespace std;\n\nvector<vector<int>> merge(vector<vector<int>>& intervals) {\n    // Write C++ code here\n}",
            "java": "import java.util.*;\n\nclass Solution {\n    public int[][] merge(int[][] intervals) {\n        // Write Java code here\n        return new int[0][0];\n    }\n}",
        },
        "functionName": "mergeIntervals",
        "testCases": [
            {"input": [[[1, 3], [2, 6], [8, 10], [15, 18]]], "expected": [[1, 6], [8, 10], [15, 18]]},
            {"input": [[[1, 4], [4, 5]]], "expected": [[1, 5]]},
            {"input": [[[1, 4], [0, 4]]], "expected": [[0, 4]]},
        ],
    },
    {
        "id": "two-sum",
        "title": "1. Two Sum",
        "difficulty": "Easy",
        "description": (
            "Given an array of integers nums and an integer target, return indices of the "
            "two numbers such that they add up to target. You may assume that each input "
            "has exactly one solution, and you may not use the same element twice.\n\n"
            "Example 1:\n"
            "Input: nums = [2,7,11,15], target = 9\n"
            "Output: [0,1]\n"
            "Explanation: nums[0] + nums[1] == 9.\n\n"
            "Example 2:\n"
            "Input: nums = [3,2,4], target = 6\n"
            "Output: [1,2]"
        ),
        "constraints": [
            "2 <= nums.length <= 10^4",
            "-10^9 <= nums[i] <= 10^9",
            "Only one valid answer exists.",
        ],
        "starterCode": {
            "python": "def two_sum(nums, target):\n    # Write Python code here\n    pass",
            "javascript": "function twoSum(nums, target) {\n    // Write JavaScript code here\n    return [];\n}",
            "cpp": "#include <vector>\nusing namespace std;\n\nvector<int> twoSum(vector<int>& nums, int target) {\n    // Write C++ code here\n}",
            "java": "class Solution {\n    public int[] twoSum(int[] nums, int target) {\n        // Write Java code here\n        return new int[0];\n    }\n}",
        },
        "functionName": "twoSum",
        "testCases": [
            {"input": [[2, 7, 11, 15], 9], "expected": [0, 1]},
            {"input": [[3, 2, 4], 6], "expected": [1, 2]},
            {"input": [[3, 3], 6], "expected": [0, 1]},
        ],
    },
    {
        "id": "valid-parentheses",
        "title": "20. Valid Parentheses",
        "difficulty": "Easy",
        "description": (
            "Given a string s containing just the characters '(', ')', '{', '}', '[' and ']', "
            "determine if the input string is valid. An input string is valid if open brackets "
            "are closed by the same type of bracket and in the correct order.\n\n"
            "Example 1:\nInput: s = \"()[]{}\"\nOutput: true\n\n"
            "Example 2:\nInput: s = \"(]\"\nOutput: false"
        ),
        "constraints": [
            "1 <= s.length <= 10^4",
            "s consists only of parentheses characters '()[]{}'.",
        ],
        "starterCode": {
            "python": "def is_valid(s):\n    # Write Python code here\n    pass",
            "javascript": "function isValid(s) {\n    // Write JavaScript code here\n    return false;\n}",
            "cpp": "#include <string>\nusing namespace std;\n\nbool isValid(string s) {\n    // Write C++ code here\n}",
            "java": "class Solution {\n    public boolean isValid(String s) {\n        // Write Java code here\n        return false;\n    }\n}",
        },
        "functionName": "isValid",
        "testCases": [
            {"input": ["()[]{}"], "expected": True},
            {"input": ["(]"], "expected": False},
            {"input": ["([)]"], "expected": False},
            {"input": ["{[]}"], "expected": True},
        ],
    },
    {
        "id": "longest-substring-no-repeat",
        "title": "3. Longest Substring Without Repeating Characters",
        "difficulty": "Medium",
        "description": (
            "Given a string s, find the length of the longest substring without repeating "
            "characters.\n\n"
            "Example 1:\nInput: s = \"abcabcbb\"\nOutput: 3\n"
            "Explanation: The answer is \"abc\", with length 3.\n\n"
            "Example 2:\nInput: s = \"bbbbb\"\nOutput: 1"
        ),
        "constraints": [
            "0 <= s.length <= 5 * 10^4",
            "s consists of English letters, digits, symbols and spaces.",
        ],
        "starterCode": {
            "python": "def length_of_longest_substring(s):\n    # Write Python code here\n    pass",
            "javascript": "function lengthOfLongestSubstring(s) {\n    // Write JavaScript code here\n    return 0;\n}",
            "cpp": "#include <string>\nusing namespace std;\n\nint lengthOfLongestSubstring(string s) {\n    // Write C++ code here\n}",
            "java": "class Solution {\n    public int lengthOfLongestSubstring(String s) {\n        // Write Java code here\n        return 0;\n    }\n}",
        },
        "functionName": "lengthOfLongestSubstring",
        "testCases": [
            {"input": ["abcabcbb"], "expected": 3},
            {"input": ["bbbbb"], "expected": 1},
            {"input": ["pwwkew"], "expected": 3},
            {"input": [""], "expected": 0},
        ],
    },
    {
        "id": "lru-cache",
        "title": "146. LRU Cache",
        "difficulty": "Medium",
        "description": (
            "Design a data structure that follows the constraints of a Least Recently Used "
            "(LRU) cache. Implement the LRUCache class with get(key) and put(key, value) "
            "operations, both running in O(1) average time complexity.\n\n"
            "Example:\n"
            "LRUCache cache = new LRUCache(2);\n"
            "cache.put(1, 1); cache.put(2, 2);\n"
            "cache.get(1);       // returns 1\n"
            "cache.put(3, 3);    // evicts key 2\n"
            "cache.get(2);       // returns -1 (not found)"
        ),
        "constraints": [
            "1 <= capacity <= 3000",
            "0 <= key, value <= 10^4",
            "At most 2 * 10^5 calls will be made to get and put.",
        ],
        "starterCode": {
            "python": "class LRUCache:\n    def __init__(self, capacity):\n        # Write Python code here\n        pass\n\n    def get(self, key):\n        pass\n\n    def put(self, key, value):\n        pass",
            "javascript": "class LRUCache {\n    constructor(capacity) {\n        // Write JavaScript code here\n    }\n    get(key) {}\n    put(key, value) {}\n}",
            "cpp": "class LRUCache {\npublic:\n    LRUCache(int capacity) {\n        // Write C++ code here\n    }\n    int get(int key) {}\n    void put(int key, int value) {}\n};",
            "java": "class LRUCache {\n    public LRUCache(int capacity) {\n        // Write Java code here\n    }\n    public int get(int key) { return -1; }\n    public void put(int key, int value) {}\n}",
        },
        "functionName": None,
        "testCases": None,
    },
    {
        "id": "binary-tree-level-order",
        "title": "102. Binary Tree Level Order Traversal",
        "difficulty": "Medium",
        "description": (
            "Given the root of a binary tree, return the level order traversal of its nodes' "
            "values (i.e., from left to right, level by level).\n\n"
            "Example:\nInput: root = [3,9,20,null,null,15,7]\nOutput: [[3],[9,20],[15,7]]"
        ),
        "constraints": [
            "The number of nodes in the tree is in the range [0, 2000].",
            "-1000 <= Node.val <= 1000",
        ],
        "starterCode": {
            "python": "def level_order(root):\n    # Write Python code here\n    pass",
            "javascript": "function levelOrder(root) {\n    // Write JavaScript code here\n    return [];\n}",
            "cpp": "#include <vector>\nusing namespace std;\n\nvector<vector<int>> levelOrder(TreeNode* root) {\n    // Write C++ code here\n}",
            "java": "class Solution {\n    public List<List<Integer>> levelOrder(TreeNode root) {\n        // Write Java code here\n        return new ArrayList<>();\n    }\n}",
        },
        "functionName": None,
        "testCases": None,
    },
    {
        "id": "course-schedule",
        "title": "207. Course Schedule",
        "difficulty": "Medium",
        "description": (
            "There are numCourses courses labeled 0 to numCourses - 1. You are given an array "
            "prerequisites where prerequisites[i] = [a, b] indicates you must take course b "
            "before course a. Return true if you can finish all courses (i.e., no cycles).\n\n"
            "Example 1:\nInput: numCourses = 2, prerequisites = [[1,0]]\nOutput: true\n\n"
            "Example 2:\nInput: numCourses = 2, prerequisites = [[1,0],[0,1]]\nOutput: false"
        ),
        "constraints": [
            "1 <= numCourses <= 2000",
            "0 <= prerequisites.length <= 5000",
        ],
        "starterCode": {
            "python": "def can_finish(num_courses, prerequisites):\n    # Write Python code here\n    pass",
            "javascript": "function canFinish(numCourses, prerequisites) {\n    // Write JavaScript code here\n    return false;\n}",
            "cpp": "#include <vector>\nusing namespace std;\n\nbool canFinish(int numCourses, vector<vector<int>>& prerequisites) {\n    // Write C++ code here\n}",
            "java": "class Solution {\n    public boolean canFinish(int numCourses, int[][] prerequisites) {\n        // Write Java code here\n        return false;\n    }\n}",
        },
        "functionName": "canFinish",
        "testCases": [
            {"input": [2, [[1, 0]]], "expected": True},
            {"input": [2, [[1, 0], [0, 1]]], "expected": False},
            {"input": [3, [[1, 0], [2, 1]]], "expected": True},
        ],
    },
    {
        "id": "sql-injection-safe-filter",
        "title": "Custom. Safe Dynamic Query Filter",
        "difficulty": "Hard",
        "description": (
            "Write a function that takes a list of dictionary objects representing database "
            "logs and filters them based on a dynamic set of criteria provided as keyword "
            "arguments, safely handling unvalidated input strings so they can never be used "
            "as an SQL injection vector if this filter logic were later adapted into a raw "
            "SQL WHERE clause builder.\n\n"
            "Example:\nInput: logs=[{'user':'a','status':'ok'}, {'user':'b','status':'fail'}], "
            "status='ok'\nOutput: [{'user':'a','status':'ok'}]"
        ),
        "constraints": [
            "Do not use string concatenation to build any SQL.",
            "Assume the filter may later be reused to build a parameterized query.",
        ],
        "starterCode": {
            "python": "def filter_logs(logs, **criteria):\n    # Write Python code here\n    pass",
            "javascript": "function filterLogs(logs, criteria) {\n    // Write JavaScript code here\n    return [];\n}",
            "cpp": "// C++ starter omitted for this problem -- best suited to Python/JS\n",
            "java": "// Java starter omitted for this problem -- best suited to Python/JS\n",
        },
        "functionName": None,
        "testCases": None,
    },
]

_PROBLEMS_BY_ID: Dict[str, CodingProblem] = {p["id"]: p for p in CODING_PROBLEMS}


def get_problem_by_id(problem_id: str) -> Optional[CodingProblem]:
    return _PROBLEMS_BY_ID.get(problem_id)
