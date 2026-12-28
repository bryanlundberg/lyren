// A caller of the exports of restored.json that has a number of its own in each register
// that C keeps for it, and looks for all of them after a return, a trap and a stack that
// is full.
#include <stdint.h>
#include <stdio.h>

typedef uint32_t export(const uint64_t *inputs, uint64_t *results);

export share, one, seven, deep;

// x19 to x28 get 19 to 28. The own ones stand in `room` meanwhile.
__attribute__((noinline)) static uint32_t call(export *f, const uint64_t *inputs,
                                               uint64_t *results, uint64_t *left) {
  uint64_t room[12];
  register uint64_t x0 __asm__("x0") = (uintptr_t)inputs;
  register uint64_t x1 __asm__("x1") = (uintptr_t)results;
  register uint64_t x8 __asm__("x8") = (uintptr_t)f;
  register uint64_t x9 __asm__("x9") = (uintptr_t)room;
  register uint64_t x10 __asm__("x10") = (uintptr_t)left;
  __asm__ volatile(
      "stp x19, x20, [x9]\n stp x21, x22, [x9, #16]\n stp x23, x24, [x9, #32]\n"
      "stp x25, x26, [x9, #48]\n stp x27, x28, [x9, #64]\n"
      "stp x9, x10, [sp, #-16]!\n"
      "mov x19, #19\n mov x20, #20\n mov x21, #21\n mov x22, #22\n mov x23, #23\n"
      "mov x24, #24\n mov x25, #25\n mov x26, #26\n mov x27, #27\n mov x28, #28\n"
      "blr x8\n"
      "ldp x9, x10, [sp], #16\n"
      "stp x19, x20, [x10]\n stp x21, x22, [x10, #16]\n stp x23, x24, [x10, #32]\n"
      "stp x25, x26, [x10, #48]\n stp x27, x28, [x10, #64]\n"
      "ldp x19, x20, [x9]\n ldp x21, x22, [x9, #16]\n ldp x23, x24, [x9, #32]\n"
      "ldp x25, x26, [x9, #48]\n ldp x27, x28, [x9, #64]\n"
      : "+r"(x0), "+r"(x1), "+r"(x8), "+r"(x9), "+r"(x10)
      :
      : "x2", "x3", "x4", "x5", "x6", "x7", "x11", "x12", "x13", "x14", "x15", "x16",
        "x17", "x30", "cc", "memory");
  return (uint32_t)x0;
}

static int wrong;

static void expect(const char *name, export *f, const uint64_t *inputs, uint32_t end,
                   uint64_t result) {
  uint64_t results[1] = {0}, left[10];
  uint32_t found = call(f, inputs, results, left);
  if (found != end || results[0] != result) {
    printf("%s: %u %llu\n", name, found, (unsigned long long)results[0]);
    wrong = 1;
  }
  for (unsigned k = 0; k < 10; k++)
    if (left[k] != 19 + k) {
      printf("%s: x%u was not restored\n", name, 19 + k);
      wrong = 1;
    }
}

int main(void) {
  expect("share", share, (uint64_t[]){17, 5}, 0, 3);
  expect("share by 0", share, (uint64_t[]){17, 0}, 1, 0);
  expect("one", one, (uint64_t[]){17, 5}, 0, 20);
  expect("one by 0", one, (uint64_t[]){17, 0}, 1, 0);
  expect("seven", seven, (uint64_t[]){17, 2, 3, 4, 5, 6, 5}, 0, 45);
  expect("seven by 0", seven, (uint64_t[]){17, 2, 3, 4, 5, 6, 0}, 1, 0);
  expect("deep", deep, (uint64_t[]){100}, 0, 5050);
  expect("too deep", deep, (uint64_t[]){20000}, 2, 0);
  return wrong;
}
