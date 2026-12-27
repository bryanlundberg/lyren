/* Two of three calls of `open` end as if a signal came first. The third one asks the
   library and tells what it got: how many calls there were, the flags in base 16, the
   mode in base 8, and 1 if another program would not get the file. */
#include <dlfcn.h>
#include <errno.h>
#include <fcntl.h>
#include <stdarg.h>
#include <stdio.h>
#include <string.h>

int open(const char *path, int flags, ...) {
    static int calls, first_flags, first_mode;
    static const char *first_path;
    int (*library)(const char *, int, ...) = dlsym(RTLD_NEXT, "open");
    va_list rest;
    va_start(rest, flags);
    int mode = va_arg(rest, int);
    va_end(rest);
    if (calls++ == 0) {
        first_path = path;
        first_flags = flags;
        first_mode = mode;
    }
    if (path != first_path || flags != first_flags || mode != first_mode) {
        dprintf(2, "other inputs ");
    }
    if (calls < 3) {
        errno = EINTR;
        return -1;
    }
    int file = library(path, flags, mode);
    int reason = errno;
    int closes = file >= 0 && fcntl(file, F_GETFD) == FD_CLOEXEC;
    dprintf(2, "%d %x %o %d ", calls, flags, mode, closes);
    calls = 0;
    errno = reason;
    return file;
}
