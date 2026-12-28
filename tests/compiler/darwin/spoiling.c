// The functions for a lock may change every register that a C function may, but those of
// macOS leave the wide ones alone. Here they change them all, so a program that relies on
// one is noticed.
#include <dlfcn.h>
#include <os/lock.h>

static inline __attribute__((always_inline)) void spoil(void) {
  __asm__ volatile(
      "movi v0.16b, #85\n movi v1.16b, #85\n movi v2.16b, #85\n movi v3.16b, #85\n"
      "movi v4.16b, #85\n movi v5.16b, #85\n movi v6.16b, #85\n movi v7.16b, #85\n"
      "movi v16.16b, #85\n movi v17.16b, #85\n movi v18.16b, #85\n movi v19.16b, #85\n"
      "movi v20.16b, #85\n movi v21.16b, #85\n movi v22.16b, #85\n movi v23.16b, #85\n"
      "movi v24.16b, #85\n movi v25.16b, #85\n movi v26.16b, #85\n movi v27.16b, #85\n"
      "movi v28.16b, #85\n movi v29.16b, #85\n movi v30.16b, #85\n movi v31.16b, #85\n"
      "mov x0, #85\n mov x1, #85\n mov x2, #85\n mov x3, #85\n mov x4, #85\n"
      "mov x5, #85\n mov x6, #85\n mov x7, #85\n mov x8, #85\n mov x9, #85\n"
      "mov x10, #85\n mov x11, #85\n mov x12, #85\n mov x13, #85\n mov x14, #85\n"
      "mov x15, #85\n mov x16, #85\n mov x17, #85\n"
      ::: "v0", "v1", "v2", "v3", "v4", "v5", "v6", "v7", "v16", "v17", "v18", "v19",
      "v20", "v21", "v22", "v23", "v24", "v25", "v26", "v27", "v28", "v29", "v30", "v31",
      "x0", "x1", "x2", "x3", "x4", "x5", "x6", "x7", "x8", "x9", "x10", "x11", "x12",
      "x13", "x14", "x15", "x16", "x17", "memory");
}

void os_unfair_lock_lock(os_unfair_lock_t lock) {
  void (*real)(os_unfair_lock_t) = dlsym(RTLD_NEXT, "os_unfair_lock_lock");
  real(lock);
  spoil();
}

void os_unfair_lock_unlock(os_unfair_lock_t lock) {
  void (*real)(os_unfair_lock_t) = dlsym(RTLD_NEXT, "os_unfair_lock_unlock");
  real(lock);
  spoil();
}
