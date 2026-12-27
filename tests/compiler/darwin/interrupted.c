/* The first two reads, the first two writes and every close of a program end as if a
   signal came first. */
#include <errno.h>
#include <sys/uio.h>
#include <unistd.h>

static int is_early(int *calls) {
    if (*calls == 2) return 0;
    ++*calls;
    errno = EINTR;
    return 1;
}

ssize_t read(int file, void *room, size_t count) {
    static int calls;
    struct iovec part = {room, count};
    return is_early(&calls) ? -1 : readv(file, &part, 1);
}

ssize_t write(int file, const void *room, size_t count) {
    static int calls;
    struct iovec part = {(void *)room, count};
    return is_early(&calls) ? -1 : writev(file, &part, 1);
}

int close(int file) {
    static int calls;
    (void)file;
    errno = calls++ ? EIO : EINTR;
    return -1;
}
