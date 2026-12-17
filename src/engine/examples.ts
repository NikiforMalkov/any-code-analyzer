import type { SupportedLanguage } from './types';

export interface CodeExample {
  id: string;
  title: string;
  language: SupportedLanguage;
  badge: string;
  code: string;
}

export const CODE_EXAMPLES: CodeExample[] = [
  {
    id: 'js-bubble-sort',
    title: 'Bubble Sort',
    language: 'javascript',
    badge: 'O(n²)',
    code: `let arr = [5, 2, 8, 1];
let n = arr.length;
let swaps = 0;

for (let i = 0; i < n - 1; i++) {
  for (let j = 0; j < n - i - 1; j++) {
    if (arr[j] > arr[j + 1]) {
      let temp = arr[j];
      arr[j] = arr[j + 1];
      arr[j + 1] = temp;
      swaps = swaps + 1;
    }
  }
}

console.log("Sorted:", arr, "Swaps:", swaps);`,
  },
  {
    id: 'php-cow',
    title: 'PHP Copy-on-Write',
    language: 'php',
    badge: 'CoW',
    code: `<?php
$a = [10, 20, 30, 40];
$b = $a;
$c = $a;

// Память не копируется: $a, $b, $c делят один массив (refcount = 3)
$b[1] = 99;
// Copy-on-Write: при записи $b получает копию, $a и $c всё ещё общие

$c[3] = 77;
echo $a, $b, $c;`,
  },
  {
    id: 'js-objects-refs',
    title: 'JS Objects & Refs',
    language: 'javascript',
    badge: 'Refs',
    code: `let user = { name: "Ada", score: 10, level: 1 };
let alias = user;

// Общая ссылка (#1): изменение alias меняет и user!
alias.score = 25;

// Поверхностная копия через spread: новый объект (#2) в куче
let clone = { ...user, level: 2 };
clone.score = 99;

console.log(user.score, alias.score, clone.score);`,
  },
  {
    id: 'float-money-ieee754',
    title: 'Float vs Money (All langs)',
    language: 'javascript',
    badge: 'IEEE 754',
    code: `// IEEE 754 float (JS, Python, PHP, C++, Java, Go, Rust)
let priceA = 0.1;
let priceB = 0.2;
let sumFloat = priceA + priceB;
let isExact = sumFloat === 0.3;

// Накопление ошибки в цикле (10 × $0.10 ≠ $1.00)
let wallet = 0.0;
for (let i = 0; i < 10; i++) {
  wallet = wallet + 0.1;
}

// Правильно: хранить деньги в целых копейках / центах
let centsA = 10;
let centsB = 20;
let totalCents = centsA + centsB;
let isCentsExact = totalCents === 30;

console.log("0.1 + 0.2 =", sumFloat, "=== 0.3?", isExact);
console.log("10 * 0.1 =", wallet);
console.log("Cents:", totalCents, "=== 30?", isCentsExact);`,
  },
  {
    id: 'py-binary-search',
    title: 'Binary Search',
    language: 'python',
    badge: 'O(log n)',
    code: `nums = [2, 5, 8, 12, 16, 23, 38]
target = 16
left = 0
right = 6
found = -1

while left <= right:
    mid = (left + right) // 2
    if nums[mid] == target:
        found = mid
        break
    elif nums[mid] < target:
        left = mid + 1
    else:
        right = mid - 1

print("Found at index:", found)`,
  },
  {
    id: 'js-fibonacci',
    title: 'Fibonacci (Recursion)',
    language: 'javascript',
    badge: 'O(2ⁿ)',
    code: `function fib(n) {
  if (n <= 1) {
    return n;
  }
  return fib(n - 1) + fib(n - 2);
}

let input = 4;
let result = fib(input);
console.log("fib(4) =", result);`,
  },
  {
    id: 'cpp-sum-max',
    title: 'Max & Sum',
    language: 'cpp',
    badge: 'O(n)',
    code: `#include <iostream>
using namespace std;

int main() {
  int nums[5] = {3, 9, 2, 11, 6};
  int sum = 0;
  int maxVal = nums[0];

  for (int i = 0; i < 5; i++) {
    sum = sum + nums[i];
    if (nums[i] > maxVal) {
      maxVal = nums[i];
    }
  }

  cout << sum << maxVal;
  return 0;
}`,
  },
  {
    id: 'go-factorial',
    title: 'Factorial',
    language: 'go',
    badge: 'O(n)',
    code: `package main

func main() {
  n := 5
  fact := 1

  for i := 1; i <= n; i++ {
    fact = fact * i
  }

  fmt.Println(fact)
}`,
  },
  {
    id: 'js-heap-closure',
    title: 'Heap Refs & Closure',
    language: 'javascript',
    badge: 'Stack → Heap',
    code: `// Shared Heap reference + Closure
let a = [10, 20];
let b = a;
b[0] = 99;
console.log(a[0]);

function makeCounter() {
  let count = 0;
  return function inc() {
    count += 1;
    return count;
  };
}

const counter = makeCounter();
console.log(counter());
console.log(counter());`,
  },
];
