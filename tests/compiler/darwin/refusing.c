// The system refuses some of the calls that threads need. REFUSED names the function, and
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

int pthread_attr_init(pthread_attr_t *attributes) {
  static int calls;
  if (refuses("pthread_attr_init", &calls)) return ENOMEM;
  int (*real)(pthread_attr_t *) = dlsym(RTLD_NEXT, "pthread_attr_init");
  return real(attributes);
}

int pthread_attr_setstacksize(pthread_attr_t *attributes, size_t size) {
  static int calls;
  if (refuses("pthread_attr_setstacksize", &calls)) return EINVAL;
  int (*real)(pthread_attr_t *, size_t) = dlsym(RTLD_NEXT, "pthread_attr_setstacksize");
  return real(attributes, size);
}

int pthread_join(pthread_t thread, void **result) {
  static int calls;
  if (refuses("pthread_join", &calls)) return ESRCH;
  int (*real)(pthread_t, void **) = dlsym(RTLD_NEXT, "pthread_join");
  return real(thread, result);
}
