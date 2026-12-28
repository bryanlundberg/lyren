/* The first call of each function ends as if a signal came first. Only `openat` is
   asked again. The other ones change nothing and tell what they got: how many calls
   there were and the inputs, the mode in base 8 and the flags in base 16. */
#include <errno.h>
#include <fcntl.h>
#include <stdio.h>
#include <sys/stat.h>
#include <unistd.h>

static int is_early(int *calls) {
    if (++*calls > 1) return 0;
    errno = EINTR;
    return 1;
}

int mkdir(const char *path, mode_t mode) {
    static int calls;
    if (is_early(&calls)) return -1;
    dprintf(2, "mkdir %d %s %o ", calls, path, mode);
    return 0;
}

int chmod(const char *path, mode_t mode) {
    static int calls;
    if (is_early(&calls)) return -1;
    dprintf(2, "chmod %d %s %o ", calls, path, mode);
    return 0;
}

int unlink(const char *path) {
    static int calls;
    if (is_early(&calls)) return -1;
    dprintf(2, "unlink %d %s ", calls, path);
    return 0;
}

int rmdir(const char *path) {
    static int calls;
    if (is_early(&calls)) return -1;
    dprintf(2, "rmdir %d %s ", calls, path);
    return 0;
}

int rename(const char *from, const char *to) {
    static int calls;
    if (is_early(&calls)) return -1;
    dprintf(2, "rename %d %s %s ", calls, from, to);
    return 0;
}

int link(const char *from, const char *to) {
    static int calls;
    if (is_early(&calls)) return -1;
    dprintf(2, "link %d %s %s ", calls, from, to);
    return 0;
}

int symlink(const char *text, const char *place) {
    static int calls;
    if (is_early(&calls)) return -1;
    dprintf(2, "symlink %d %s %s ", calls, text, place);
    return 0;
}

int openat(int folder, const char *name, int flags, ...) {
    static int calls;
    if (is_early(&calls)) return -1;
    dprintf(2, "openat %d %d %s %x ", calls, folder, name, flags);
    return 7;
}

/* Each of the two flags has its own first call. */
int unlinkat(int folder, const char *name, int flags) {
    static int calls[2];
    int *count = &calls[flags != 0];
    if (is_early(count)) return -1;
    dprintf(2, "unlinkat %d %d %s %x ", *count, folder, name, flags);
    return 0;
}
