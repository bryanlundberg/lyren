// The system refuses some of the calls that a spawn makes. REFUSED names the function, and
// FIRST and LAST are the first and the last of its calls that fail.
#include <dlfcn.h>
#include <errno.h>
#include <pthread.h>
#include <stdlib.h>
#include <string.h>
#include <sys/mman.h>

static int refuses(const char *name, int *calls) {
  const char *refused = getenv("REFUSED");
  if (!refused || strcmp(refused, name)) return 0;
  int call = ++*calls;
  return atoi(getenv("FIRST")) <= call && call <= atoi(getenv("LAST"));
}

int pthread_create(pthread_t *thread, const pthread_attr_t *attributes,
                   void *(*start)(void *), void *input) {
  static int calls;
  if (refuses("pthread_create", &calls)) return EAGAIN;
  int (*real)(pthread_t *, const pthread_attr_t *, void *(*)(void *), void *) =
      dlsym(RTLD_NEXT, "pthread_create");
  return real(thread, attributes, start, input);
}

void *mmap(void *at, size_t size, int access, int flags, int file, off_t offset) {
  static int calls;
  if (refuses("mmap", &calls)) return errno = ENOMEM, MAP_FAILED;
  void *(*real)(void *, size_t, int, int, int, off_t) = dlsym(RTLD_NEXT, "mmap");
  return real(at, size, access, flags, file, offset);
}

int mprotect(void *at, size_t size, int access) {
  static int calls;
  if (refuses("mprotect", &calls)) return errno = ENOMEM, -1;
  int (*real)(void *, size_t, int) = dlsym(RTLD_NEXT, "mprotect");
  return real(at, size, access);
}
