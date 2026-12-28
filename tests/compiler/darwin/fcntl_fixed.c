/* A non-variadic `fcntl` reads its third input from w2 (x2) on arm64 macOS.
   This checks that the bridge keeps x2 while also putting it on the stack. */
#include <dlfcn.h>
#include <stdio.h>

int fcntl(int fd, int cmd, int arg) {
    static int calls;
    static const int expected[] = {1, 0, -1, 0, 0, 0, 0, 17, 0, 0};
    int (*library)(int, int, ...) = dlsym(RTLD_NEXT, "fcntl");
    int step = calls++;
    if (step != 2 && (step >= 10 || arg != expected[step])) {
        dprintf(2, "step %d got %d ", step, arg);
        return -1;
    }
    return library(fd, cmd, arg);
}
